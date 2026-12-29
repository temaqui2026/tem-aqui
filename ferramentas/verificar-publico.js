// Procura informacao pessoal/sensivel em tudo que vai (ou ja' foi) para o repositorio publico. Para (codigo 1) se achar algo.
//   node ferramentas/verificar-publico.js              -> arquivos da pasta que o Git publicaria (rastreados + novos nao ignorados)
//   node ferramentas/verificar-publico.js --staged     -> o que esta' preparado para o commit (conteudo do indice do Git)   [trava pre-commit]
//   node ferramentas/verificar-publico.js --mensagem <arquivo>  -> a mensagem do commit                                   [trava commit-msg]
//   node ferramentas/verificar-publico.js --push       -> cada commit que vai ser enviado: autor, mensagem e tudo que ele acrescenta [trava pre-push]
// Confere: imagens/binarios fora da lista permitida (prints e fotos nao entram), palavras proibidas (lista guardada FORA do repositorio), e-mails que nao sejam noreply, CPF, tokens/chaves,
// caminhos de pasta do computador, autor dos commits (tem de ser o noreply do GitHub), NOTAS.md fora do Git,
// e versoes do index.html em dia. Nunca mostra a palavra encontrada, so' onde (para a lista nao vazar em print/log).
// Lista de palavras: arquivo indicado em TEM_AQUI_PROIBIDAS ou, por padrao, <pasta do usuario>/.tem-aqui/proibidas.txt
// (uma palavra ou trecho por linha; linhas com # sao comentario). Comparacao sem acento, sem maiusculas e por palavra inteira.
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const args = process.argv.slice(2), modo = args[0] || '--pasta';
const RAIZ = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const git = (...a) => execFileSync('git', a, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 1 << 28 });
const gitBuf = (...a) => execFileSync('git', a, { cwd: RAIZ, maxBuffer: 1 << 28 });
const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const problemas = [];

const arqLista = process.env.TEM_AQUI_PROIBIDAS || path.join(os.homedir(), '.tem-aqui', 'proibidas.txt');
if (!fs.existsSync(arqLista)) { console.error('PAROU: lista de palavras proibidas não encontrada: ' + arqLista); process.exit(2); }
if (path.resolve(arqLista).toLowerCase().startsWith(path.resolve(RAIZ).toLowerCase())) { console.error('PAROU: a lista de palavras proibidas não pode ficar dentro do repositório.'); process.exit(2); }
const proibidas = fs.readFileSync(arqLista, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(semAcento);
if (!proibidas.length) { console.error('PAROU: a lista de palavras proibidas está vazia.'); process.exit(2); }

const PADROES = [
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, 'e-mail', m => /@users\.noreply\.github\.com$/.test(m) || /@(example|exemplo)\./.test(m)],
  [/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, 'CPF'],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, 'token do GitHub'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/g, 'chave privada'],
  [/[A-Za-z]:\\Users\\|\/home\/[a-z]|\/Users\/[A-Za-z]/g, 'caminho de pasta do computador'],
];
// procura num texto; "onde" identifica o lugar (arquivo, commit...) sem mostrar o trecho achado
function conferirTexto(txt, onde) {
  const plano = semAcento(txt), linhaDe = (t, i) => t.slice(0, i).split('\n').length;
  for (const p of proibidas) {
    for (let i = plano.indexOf(p); i >= 0; i = plano.indexOf(p, i + 1)) {
      const antes = plano[i - 1] || ' ', depois = plano[i + p.length] || ' ';     // palavra inteira ("theory" nao conta)
      if (!/[a-z0-9]/.test(antes) && !/[a-z0-9]/.test(depois)) problemas.push(onde + ':' + linhaDe(plano, i) + ' palavra proibida');
    }
  }
  for (const [re, tipo, permitido] of PADROES) for (const m of txt.matchAll(re)) {
    if (permitido && permitido(m[0])) continue;
    problemas.push(onde + ':' + linhaDe(txt, m.index) + ' ' + tipo);
  }
}
const ehBinario = buf => buf.includes(0);
// imagens e outros arquivos binarios (print, foto, PDF...) so' entram se estiverem nesta lista: os do Leaflet e o icone do site
const PERMITIDOS = [/^vendor\/leaflet\/images\/[a-z0-9-]+\.png$/, /^icone\.svg$/];
const EXT_IMAGEM = /\.(png|jpe?g|gif|webp|bmp|heic|heif|tiff?|ico|svg|avif)$/i;
function conferirArquivo(rel, buf, onde) {
  const permitido = PERMITIDOS.some(re => re.test(rel));
  if (!permitido && (EXT_IMAGEM.test(rel) || ehBinario(buf))) problemas.push(onde + ': imagem ou arquivo binário fora da lista permitida (print, foto, PDF... não entram no repositório)');
  if (!ehBinario(buf) && buf.length < 5e6) conferirTexto(buf.toString('utf8'), onde);
}
const conferirAutor = (nome, email, onde) => {
  if (!/@users\.noreply\.github\.com$/.test(email)) problemas.push(onde + ': e-mail do autor não é o "noreply" do GitHub');
  conferirTexto(nome + '\n' + email, onde + ' (autor)');
};

if (modo === '--mensagem') {
  conferirTexto(fs.readFileSync(args[1], 'utf8').split('\n').filter(l => !l.startsWith('#')).join('\n'), 'mensagem do commit');
} else if (modo === '--push') {
  // linhas do Git: <ref local> <sha local> <ref remota> <sha remota>
  const entrada = fs.readFileSync(0, 'utf8').trim();
  const zero = /^0+$/;
  for (const linha of entrada.split('\n').filter(Boolean)) {
    const [, local, , remoto] = linha.split(' ');
    if (zero.test(local)) continue;                                            // apagando um branch: nada a conferir
    const lista = zero.test(remoto) ? git('rev-list', local, '--not', '--remotes') : git('rev-list', remoto + '..' + local);
    for (const sha of lista.split('\n').filter(Boolean)) {
      const curto = sha.slice(0, 7);
      const [an, ae, cn, ce] = git('show', '-s', '--format=%an%n%ae%n%cn%n%ce', sha).split('\n');
      conferirAutor(an, ae, 'commit ' + curto);
      conferirAutor(cn, ce, 'commit ' + curto + ' (quem gravou)');
      conferirTexto(git('show', '-s', '--format=%B', sha), 'commit ' + curto + ' (mensagem)');
      // tudo que o commit acrescenta (o historico guarda mesmo se for apagado depois)
      for (const arq of git('diff-tree', '--no-commit-id', '--name-only', '-r', '--root', '--diff-filter=AM', sha).split('\n').filter(Boolean)) {
        if (arq === 'NOTAS.md') problemas.push('commit ' + curto + ': contém NOTAS.md (documento interno)');
        conferirArquivo(arq, gitBuf('show', sha + ':' + arq), 'commit ' + curto + ' ' + arq);
      }
    }
  }
} else {
  // autor configurado neste repositorio
  let email = '', nome = '';
  try { email = git('config', 'user.email').trim(); nome = git('config', 'user.name').trim(); } catch { }
  conferirAutor(nome, email, 'user.name/user.email do repositório');
  const doIndice = modo === '--staged';
  const arquivos = [...new Set((doIndice ? git('ls-files', '--cached') : git('ls-files', '--cached', '--others', '--exclude-standard')).split('\n').filter(Boolean))];
  for (const rel of arquivos) {
    let buf;
    try { buf = doIndice ? gitBuf('show', ':' + rel) : fs.readFileSync(path.join(RAIZ, rel)); } catch { continue; }   // apagado
    conferirArquivo(rel, buf, rel);
  }
  if (arquivos.includes('NOTAS.md')) problemas.push('NOTAS.md (documento interno) está para ir para o repositório');
  // versoes dos .js/.css no index.html em dia (senao o navegador pode misturar arquivo novo com antigo)
  const carimbar = path.join(RAIZ, 'ferramentas', 'carimbar-versao.js');
  if (fs.existsSync(carimbar)) try { execFileSync(process.execPath, [carimbar, '--conferir'], { stdio: 'pipe', env: { ...process.env, TEM_AQUI_RAIZ: RAIZ } }); } catch { problemas.push('index.html com versão desatualizada (rode: node ferramentas/carimbar-versao.js)'); }
}

if (problemas.length) {
  console.error('PAROU (verificação de privacidade): ' + problemas.length + ' problema(s). Nada foi ' + (modo === '--push' ? 'enviado' : 'gravado') + '. Corrija e tente de novo:');
  for (const p of [...new Set(problemas)]) console.error('  - ' + p);
  process.exit(1);
}
console.log('ok (privacidade, ' + modo.replace('--', '') + '): ' + proibidas.length + ' palavras proibidas conferidas');
