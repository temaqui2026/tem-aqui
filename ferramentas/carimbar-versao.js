// Versoes para o navegador nunca usar arquivo antigo do cache (o GitHub Pages manda guardar por 10 min):
// 1. em cada .js/.css do index.html: ?v=<8 primeiros caracteres do sha1 do conteudo do arquivo>
// 2. versao do site (sha1 do index.html ja' com as versoes acima) em <meta name="versao"> e em versao.json;
//    a pagina compara as duas ao abrir (js/atualizar.js) e se atualiza sozinha se estiver velha.
//   node ferramentas/carimbar-versao.js             -> atualiza index.html e versao.json
//   node ferramentas/carimbar-versao.js --conferir  -> so' confere (codigo 1 se algo estiver desatualizado)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const RAIZ = path.resolve(process.env.TEM_AQUI_RAIZ || path.join(__dirname, '..'));
const INDEX = path.join(RAIZ, 'index.html'), VERSAO = path.join(RAIZ, 'versao.json');
const conferir = process.argv.includes('--conferir');
const sha = b => crypto.createHash('sha1').update(b).digest('hex');
const html = fs.readFileSync(INDEX, 'utf8');
const desatualizados = [];
let novo = html.replace(/(src|href)="((?:js|css|vendor)\/[^"?]+\.(?:js|css))(?:\?v=([0-9a-f]+))?"/g, (todo, attr, arq, atual) => {
  const v = sha(fs.readFileSync(path.join(RAIZ, arq), 'utf8').replace(/\r\n/g, '\n')).slice(0, 8);   // sem diferenca de fim de linha (Windows x GitHub)
  if (v !== atual) desatualizados.push(arq);
  return attr + '="' + arq + '?v=' + v + '"';
});
// versao do site: index.html com as versoes dos arquivos, sem o proprio valor da meta (e sem diferenca de fim de linha)
const META = /<meta name="versao" content="[0-9a-f]*">/;
if (!META.test(novo)) throw new Error('index.html sem <meta name="versao" content="">');
const versao = sha(novo.replace(META, '<meta name="versao" content="">').replace(/\r\n/g, '\n')).slice(0, 12);
const atualMeta = (html.match(/<meta name="versao" content="([0-9a-f]*)">/) || [])[1];
novo = novo.replace(META, '<meta name="versao" content="' + versao + '">');
let atualJson = null;
try { atualJson = JSON.parse(fs.readFileSync(VERSAO, 'utf8')).versao; } catch { }
if (atualMeta !== versao) desatualizados.push('meta versao');
if (atualJson !== versao) desatualizados.push('versao.json');
if (conferir) {
  if (desatualizados.length) { console.error('Versão desatualizada: ' + desatualizados.join(', ') + ' (rode: node ferramentas/carimbar-versao.js)'); process.exit(1); }
  console.log('ok: versões em dia (site ' + versao + ')');
} else {
  fs.writeFileSync(INDEX, novo);
  fs.writeFileSync(VERSAO, JSON.stringify({ versao }) + '\n');
  console.log((desatualizados.length ? 'atualizado: ' + desatualizados.join(', ') : 'nada a atualizar') + ' | versão do site ' + versao);
}
