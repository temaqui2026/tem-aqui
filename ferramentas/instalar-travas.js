// Instala as travas de privacidade no Git deste repositorio (rodar 1 vez em cada computador): node ferramentas/instalar-travas.js
// As travas ficam em .git/hooks (pasta do Git que NUNCA vai para o GitHub) e chamam ferramentas/verificar-publico.js:
//   pre-commit  -> confere o que esta' preparado para o commit
//   commit-msg  -> confere a mensagem do commit
//   pre-push    -> confere cada commit que vai ser enviado (autor, mensagem e tudo que ele acrescenta)
// Se achar algo, o commit/envio e' cancelado. (O Git deixa pular as travas com --no-verify: nao usar.)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const RAIZ = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: path.join(__dirname, '..'), encoding: 'utf8' }).trim();
const HOOKS = path.join(execFileSync('git', ['rev-parse', '--git-path', 'hooks'], { cwd: RAIZ, encoding: 'utf8' }).trim().replace(/^(?![A-Za-z]:|\/)/, RAIZ + '/'));
const TRAVAS = {
  'pre-commit': 'node ferramentas/verificar-publico.js --staged',
  'commit-msg': 'node ferramentas/verificar-publico.js --mensagem "$1"',
  'pre-push': 'node ferramentas/verificar-publico.js --push',
};
fs.mkdirSync(HOOKS, { recursive: true });
for (const [nome, cmd] of Object.entries(TRAVAS)) {
  const arq = path.join(HOOKS, nome);
  fs.writeFileSync(arq, '#!/bin/sh\n# Trava de privacidade do Tem Aqui? (instalada por ferramentas/instalar-travas.js)\ncd "$(git rev-parse --show-toplevel)" || exit 1\nexec ' + cmd + '\n');
  fs.chmodSync(arq, 0o755);
  console.log('instalada: ' + path.relative(RAIZ, arq).replace(/\\/g, '/'));
}
