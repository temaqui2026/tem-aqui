// Testa as travas de privacidade do Git numa copia temporaria do repositorio, com um "GitHub" falso (repositorio local).
//   node ferramentas/testar-travas.js
// Nada vai para o GitHub de verdade e o projeto nao e' alterado.
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const RAIZ = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tem-aqui-travas-'));
const remoto = path.join(tmp, 'github-falso.git'), copia = path.join(tmp, 'copia');
// lista proibida do teste: a do usuario + um telefone 'pessoal' de mentira (em formato diferente do que vai no arquivo)
const listaOriginal = process.env.TEM_AQUI_PROIBIDAS || path.join(os.homedir(), '.tem-aqui', 'proibidas.txt');
const listaTeste = path.join(tmp, 'proibidas-teste.txt');
// numero "pessoal" de mentira, montado em pedacos (se estivesse escrito inteiro, a propria trava bloquearia este arquivo)
const NUMERO_FALSO = '00' + '9' + '7'.repeat(4) + '66' + '55';
fs.writeFileSync(listaTeste, fs.readFileSync(listaOriginal, 'utf8') + String.fromCharCode(10) + '(' + NUMERO_FALSO.slice(0, 2) + ') ' + NUMERO_FALSO.slice(2, 7) + '-' + NUMERO_FALSO.slice(7) + String.fromCharCode(10));
const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '', TEM_AQUI_PROIBIDAS: listaTeste };
const git = (...a) => spawnSync('git', a, { cwd: copia, encoding: 'utf8', env });
const ok = (r) => r.status === 0;
const resultados = [];
const checa = (nome, passou, detalhe) => { resultados.push(passou); console.log((passou ? 'ok   ' : 'FALHA') + ' | ' + nome + (detalhe ? ' | ' + detalhe : '')); };
const saida = r => (r.stdout + r.stderr).split('\n').filter(l => /PAROU|ok \(privacidade|  - /.test(l)).slice(0, 3).join(' / ');
// uma palavra da lista proibida (sem mostrar qual) para simular um vazamento
const lista = fs.readFileSync(process.env.TEM_AQUI_PROIBIDAS || path.join(os.homedir(), '.tem-aqui', 'proibidas.txt'), 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
const proibida = lista.find(p => /^[a-z]{4,}$/.test(p));
// e-mail pessoal de mentira, montado em partes para o proprio arquivo de teste nao ter um e-mail (a trava bloquearia este arquivo)
const EMAIL_FALSO = ['fulano.teste', 'gm' + 'ail.com'].join(String.fromCharCode(64));
try {
  execFileSync('git', ['init', '-q', '--bare', remoto]);
  execFileSync('git', ['clone', '-q', RAIZ, copia], { env });
  git('config', 'user.name', 'temaqui2026');
  git('config', 'user.email', '2830108+temaqui2026@users.noreply.github.com');
  git('remote', 'set-url', 'origin', remoto);
  // a copia precisa do verificador e das ferramentas da pasta atual (podem ser mais novos que o ultimo commit)
  for (const f of fs.readdirSync(path.join(RAIZ, 'ferramentas')).filter(x => x.endsWith('.js'))) fs.copyFileSync(path.join(RAIZ, 'ferramentas', f), path.join(copia, 'ferramentas', f));
  execFileSync(process.execPath, [path.join(copia, 'ferramentas', 'instalar-travas.js')], { cwd: copia });
  git('add', '-A');
  const rAtuais = git('commit', '-q', '-m', 'ferramentas atuais');
  checa('a cópia com as ferramentas atuais passa pela trava', ok(rAtuais), saida(rAtuais));

  // envio de todo o historico, com a lista proibida de verdade: sem as referencias do clone, a trava confere todos os commits
  git('update-ref', '-d', 'refs/remotes/origin/HEAD'); git('update-ref', '-d', 'refs/remotes/origin/main');
  let r = spawnSync('git', ['push', '-q', 'origin', 'HEAD:main'], { cwd: copia, encoding: 'utf8', env: { ...env, TEM_AQUI_PROIBIDAS: listaOriginal } });
  const conferidos = git('rev-list', '--count', 'HEAD').stdout.trim();
  checa('enviar todo o histórico atual (' + conferidos + ' commits conferidos com a lista de verdade)', ok(r), saida(r));

  fs.writeFileSync(path.join(copia, 'vazamento.txt'), 'texto com ' + proibida + ' no meio\n');
  git('add', 'vazamento.txt');
  r = git('commit', '-q', '-m', 'teste');
  checa('commit com palavra proibida num arquivo: bloqueado', !ok(r), saida(r));
  git('rm', '-q', '--cached', 'vazamento.txt'); fs.rmSync(path.join(copia, 'vazamento.txt'));

  fs.writeFileSync(path.join(copia, 'contato.txt'), 'fale com ' + EMAIL_FALSO + '\n');
  git('add', 'contato.txt');
  r = git('commit', '-q', '-m', 'teste');
  checa('commit com e-mail pessoal num arquivo: bloqueado', !ok(r), saida(r));
  git('rm', '-q', '--cached', 'contato.txt'); fs.rmSync(path.join(copia, 'contato.txt'));

  fs.writeFileSync(path.join(copia, 'ok.txt'), 'arquivo limpo\n');
  git('add', 'ok.txt');
  r = git('commit', '-q', '-m', 'mensagem citando ' + proibida);
  checa('mensagem de commit com palavra proibida: bloqueada', !ok(r), saida(r));

  r = git('-c', 'user.email=' + EMAIL_FALSO, 'commit', '-q', '-m', 'teste autor');
  checa('commit com e-mail pessoal como autor: bloqueado', !ok(r), saida(r));

  fs.writeFileSync(path.join(copia, 'NOTAS.md'), 'interno\n');
  git('add', '-f', 'NOTAS.md');
  r = git('commit', '-q', '-m', 'teste notas');
  checa('commit com NOTAS.md (forçado): bloqueado', !ok(r), saida(r));
  git('rm', '-q', '--cached', 'NOTAS.md'); fs.rmSync(path.join(copia, 'NOTAS.md'));

  // prints, fotos e outros binarios: so' os do Leaflet e o icone do site podem entrar
  const PNG_FALSO = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
  fs.writeFileSync(path.join(copia, 'print-da-tela.png'), PNG_FALSO);
  git('add', 'print-da-tela.png');
  r = git('commit', '-q', '-m', 'teste imagem');
  checa('commit com um print (imagem): bloqueado', !ok(r), saida(r));
  git('rm', '-q', '--cached', 'print-da-tela.png'); fs.rmSync(path.join(copia, 'print-da-tela.png'));

  fs.mkdirSync(path.join(copia, 'fotos'), { recursive: true });
  fs.writeFileSync(path.join(copia, 'fotos', 'marker-icon.png'), PNG_FALSO);
  git('add', 'fotos/marker-icon.png');
  r = git('commit', '-q', '-m', 'teste imagem com nome do leaflet');
  checa('imagem com nome igual ao do Leaflet, mas em outra pasta: bloqueada', !ok(r), saida(r));
  git('rm', '-q', '--cached', 'fotos/marker-icon.png'); fs.rmSync(path.join(copia, 'fotos'), { recursive: true });

  fs.writeFileSync(path.join(copia, 'documento.pdf'), Buffer.from('%PDF-1.4\n\0\0binario'));
  git('add', 'documento.pdf');
  r = git('commit', '-q', '-m', 'teste pdf');
  checa('commit com arquivo binário (PDF): bloqueado', !ok(r), saida(r));
  git('rm', '-q', '--cached', 'documento.pdf'); fs.rmSync(path.join(copia, 'documento.pdf'));

  fs.writeFileSync(path.join(copia, 'foto.jpg'), PNG_FALSO);
  git('add', 'foto.jpg'); git('commit', '-q', '--no-verify', '-m', 'imagem que pulou a trava');
  r = git('push', '-q', 'origin', 'HEAD:main');
  checa('envio com imagem que pulou a trava do commit: bloqueado', !ok(r), saida(r));
  git('reset', '-q', '--hard', 'HEAD~1');

  // pasta pessoal privado/ (senhas, codigos): bloqueada mesmo se forcada
  fs.mkdirSync(path.join(copia, 'privado'), { recursive: true });
  fs.writeFileSync(path.join(copia, 'privado', 'senha.txt'), 'texto qualquer\n');
  git('add', '-f', 'privado/senha.txt');
  r = git('commit', '-q', '-m', 'teste privado');
  checa('arquivo da pasta privado/ (forçado com git add -f): bloqueado', !ok(r), saida(r));
  git('rm', '-q', '--cached', 'privado/senha.txt'); fs.rmSync(path.join(copia, 'privado'), { recursive: true });

  // regras dos lugares (lugares.json): so' dados comerciais, de fonte permitida
  const arqLugares = path.join(copia, 'cidades', 'arandu-sp', 'lugares.json');
  const lugaresOk = fs.readFileSync(arqLugares, 'utf8');
  const base = { id: 'teste-regra', nome: 'Loja Teste', categoria: 'farmacia', lat: -22.5, lng: -47.5, endereco: 'Rua Teste, 1', horario: null, entrega: null, telefone: '1400000000', whatsapp: null, palavras: [], fonte: 'site-oficial', fonteUrl: 'https://exemplo.com.br/', conferido: null };
  const casoLugar = (nome, extra) => {
    fs.writeFileSync(arqLugares, JSON.stringify(JSON.parse(lugaresOk).concat([{ ...base, ...extra }]), null, 1));
    git('add', arqLugares);
    const rr = git('commit', '-q', '-m', 'teste lugar');
    checa(nome, !ok(rr), saida(rr));
    fs.writeFileSync(arqLugares, lugaresOk); git('add', arqLugares);
  };
  casoLugar('lugar com campo CNPJ: bloqueado', { cnpj: '12345678000199' });
  casoLugar('lugar com campo que não é permitido (ex.: contato): bloqueado', { contato: 'loja' });
  casoLugar('lugar copiado do Google Maps: bloqueado', { fonteUrl: 'https://www.google.com/maps/place/qualquer' });
  casoLugar('lugar de fonte pública sem o link: bloqueado', { fonteUrl: undefined });
  casoLugar('lugar com nome de razão social (LTDA): bloqueado', { nome: 'Comercio Teste LTDA' });
  casoLugar('lugar com telefone estranho: bloqueado', { telefone: '123' });
  casoLugar('lugar com telefone pessoal da lista proibida (outro formato): bloqueado', { whatsapp: NUMERO_FALSO });
  casoLugar('cadastro pessoal sem a data da conferência: bloqueado', { fonte: 'cadastro', fonteUrl: undefined, conferido: null });
  fs.writeFileSync(path.join(copia, 'empresa.txt'), 'cnpj ' + ['12.345.678', '0001-99'].join(String.fromCharCode(47)) + '\n'   /* montado em partes: a trava bloquearia este arquivo */);
  git('add', 'empresa.txt');
  r = git('commit', '-q', '-m', 'teste cnpj');
  checa('CNPJ escrito em qualquer arquivo: bloqueado', !ok(r), saida(r));
  git('rm', '-q', '--cached', 'empresa.txt'); fs.rmSync(path.join(copia, 'empresa.txt'));

  // se alguem pular a trava do commit (--no-verify), a trava do envio ainda segura
  fs.writeFileSync(path.join(copia, 'escondido.txt'), 'oi ' + proibida + '\n');
  git('add', 'escondido.txt'); git('commit', '-q', '--no-verify', '-m', 'pulou a trava');
  git('rm', '-q', 'escondido.txt'); git('commit', '-q', '--no-verify', '-m', 'apagou depois');
  r = git('push', '-q', 'origin', 'HEAD:main');
  checa('envio com commit que pulou a trava (mesmo já apagado depois): bloqueado', !ok(r), saida(r));
  git('reset', '-q', '--hard', 'HEAD~2');

  fs.writeFileSync(path.join(copia, 'limpo.txt'), 'arquivo limpo\n');
  git('add', 'limpo.txt');
  r = git('commit', '-q', '-m', 'arquivo limpo');
  checa('commit limpo: passa', ok(r), saida(r));
  r = git('push', '-q', 'origin', 'HEAD:main');
  checa('envio limpo: passa', ok(r), saida(r));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
const falhas = resultados.filter(x => !x).length;
console.log(falhas ? falhas + ' FALHA(S)' : 'todos os ' + resultados.length + ' testes passaram');
process.exit(falhas ? 1 : 0);
