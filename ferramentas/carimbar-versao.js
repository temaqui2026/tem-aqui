// Poe no index.html uma "versao" em cada arquivo .js/.css (?v=<8 primeiros caracteres do sha1 do conteudo>).
// Assim o navegador nunca usa um arquivo antigo guardado em cache junto com outro novo (o GitHub Pages manda guardar por 10 min).
//   node ferramentas/carimbar-versao.js             -> atualiza o index.html
//   node ferramentas/carimbar-versao.js --conferir  -> so' confere (codigo 1 se alguma versao estiver desatualizada)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const RAIZ = path.join(__dirname, '..'), INDEX = path.join(RAIZ, 'index.html');
const conferir = process.argv.includes('--conferir');
const html = fs.readFileSync(INDEX, 'utf8');
const desatualizados = [];
const novo = html.replace(/(src|href)="((?:js|css|vendor)\/[^"?]+\.(?:js|css))(?:\?v=([0-9a-f]+))?"/g, (todo, attr, arq, atual) => {
  const v = crypto.createHash('sha1').update(fs.readFileSync(path.join(RAIZ, arq))).digest('hex').slice(0, 8);
  if (v !== atual) desatualizados.push(arq);
  return attr + '="' + arq + '?v=' + v + '"';
});
if (conferir) {
  if (desatualizados.length) { console.error('Versão desatualizada no index.html: ' + desatualizados.join(', ') + ' (rode: node ferramentas/carimbar-versao.js)'); process.exit(1); }
  console.log('ok: versões do index.html em dia');
} else {
  fs.writeFileSync(INDEX, novo);
  console.log(desatualizados.length ? 'atualizado: ' + desatualizados.join(', ') : 'nada a atualizar');
}
