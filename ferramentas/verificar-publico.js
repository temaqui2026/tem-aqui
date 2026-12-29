// Procura informacao pessoal/sensivel em tudo que vai (ou ja' foi) para o repositorio publico. Para (codigo 1) se achar algo.
//   node ferramentas/verificar-publico.js
// Confere: arquivos que o Git vai publicar (rastreados + novos nao ignorados), autor configurado no repositorio,
// palavras proibidas de uma lista guardada FORA do repositorio, e-mails, CPF, tokens/chaves.
// Lista de palavras: arquivo indicado em TEM_AQUI_PROIBIDAS ou, por padrao, <pasta do usuario>/.tem-aqui/proibidas.txt
// (uma palavra ou trecho por linha; linhas com # sao comentario). Comparacao sem acento e sem maiusculas.
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const RAIZ = path.join(__dirname, '..');
const git = (...a) => execFileSync('git', a, { cwd: RAIZ, encoding: 'utf8' });
const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const problemas = [];

const arqLista = process.env.TEM_AQUI_PROIBIDAS || path.join(os.homedir(), '.tem-aqui', 'proibidas.txt');
if (!fs.existsSync(arqLista)) { console.error('Lista de palavras proibidas não encontrada: ' + arqLista); process.exit(2); }
if (path.resolve(arqLista).startsWith(path.resolve(RAIZ))) { console.error('A lista de palavras proibidas não pode ficar dentro do repositório.'); process.exit(2); }
const proibidas = fs.readFileSync(arqLista, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(semAcento);

// autor dos commits deste repositorio
const email = git('config', 'user.email').trim(), nome = git('config', 'user.name').trim();
if (!/@users\.noreply\.github\.com$/.test(email)) problemas.push('user.email do repositório não é o "noreply" do GitHub: ' + email);
for (const p of proibidas) if (semAcento(nome).includes(p) || semAcento(email).includes(p)) problemas.push('autor dos commits contém palavra proibida');

// arquivos que vao para o GitHub
const arquivos = [...new Set(git('ls-files', '--cached', '--others', '--exclude-standard').split('\n').filter(Boolean))];
const PADROES = [
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, 'e-mail', m => /@users\.noreply\.github\.com$/.test(m) || /@(example|exemplo)\./.test(m)],
  [/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, 'CPF'],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, 'token do GitHub'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/g, 'chave privada'],
  [/[A-Za-z]:\\Users\\|\/home\/[a-z]|\/Users\/[A-Za-z]/g, 'caminho de pasta do computador'],
];
for (const rel of arquivos) {
  const arq = path.join(RAIZ, rel);
  if (!fs.existsSync(arq) || fs.statSync(arq).size > 5e6) continue;
  const buf = fs.readFileSync(arq);
  if (buf.includes(0)) continue;                                   // binario (imagens)
  const txt = buf.toString('utf8'), plano = semAcento(txt);
  if (rel === path.relative(RAIZ, arqLista)) continue;
  for (const p of proibidas) {
    let i = plano.indexOf(p);
    while (i >= 0) {
      // palavra inteira: sem letra/numero colado antes ou depois (evita "theory" contar como outra palavra)
      const antes = plano[i - 1] || ' ', depois = plano[i + p.length] || ' ';
      if (!/[a-z0-9]/.test(antes) && !/[a-z0-9]/.test(depois)) problemas.push(rel + ':' + (plano.slice(0, i).split('\n').length) + ' palavra proibida');
      i = plano.indexOf(p, i + 1);
    }
  }
  for (const [re, tipo, permitido] of PADROES) for (const m of txt.matchAll(re)) {
    if (permitido && permitido(m[0])) continue;
    problemas.push(rel + ':' + (txt.slice(0, m.index).split('\n').length) + ' ' + tipo);
  }
}
// versoes dos .js/.css no index.html em dia (senao o navegador pode misturar arquivo novo com antigo)
try { execFileSync(process.execPath, [path.join(__dirname, 'carimbar-versao.js'), '--conferir'], { stdio: 'pipe' }); } catch { problemas.push('index.html com versão desatualizada de .js/.css (rode: node ferramentas/carimbar-versao.js)'); }
// NOTAS.md e' interno: nao pode estar no Git
if (arquivos.includes('NOTAS.md')) problemas.push('NOTAS.md (documento interno) está para ir para o repositório');

if (problemas.length) {
  console.error('PAROU: ' + problemas.length + ' problema(s). Não publique antes de corrigir:');
  for (const p of problemas) console.error('  - ' + p);   // nao mostra a palavra encontrada, so' onde
  process.exit(1);
}
console.log('ok: ' + arquivos.length + ' arquivos conferidos, ' + proibidas.length + ' palavras proibidas, autor ' + nome + ' <' + email + '>');
