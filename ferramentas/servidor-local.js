// Servidor so' para testar no computador (o site publicado e' o GitHub Pages): node ferramentas/servidor-local.js [porta]
// Em http://localhost o navegador libera o GPS, como no HTTPS.
const http = require('http'), fs = require('fs'), path = require('path');
// pasta servida: a do projeto ou, para testes, a indicada em TEM_AQUI_RAIZ
const RAIZ = path.resolve(process.env.TEM_AQUI_RAIZ || path.join(__dirname, '..')), PORTA = Number(process.argv[2] || process.env.PORT || 8080);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const BLOQUEADOS = /^(\.git|NOTAS\.md|ferramentas|privado)(\/|$)/;   // o que nao e' do site (privado/ = senhas e codigos do dono)
http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
  if (rel.endsWith('/')) rel += 'index.html';
  const arq = path.join(RAIZ, rel);
  if (!arq.startsWith(RAIZ) || BLOQUEADOS.test(rel)) { res.writeHead(404); return res.end('não encontrado'); }
  fs.readFile(arq, (erro, dados) => {
    if (erro) { res.writeHead(404); return res.end('não encontrado'); }
    // TEM_AQUI_CACHE=600 imita o GitHub Pages (guardar por 10 min); sem ela, sempre pergunta ao servidor
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq).toLowerCase()] || 'application/octet-stream', 'Cache-Control': process.env.TEM_AQUI_CACHE ? 'max-age=' + Number(process.env.TEM_AQUI_CACHE) : 'no-cache' });
    res.end(dados);
  });
}).listen(PORTA, '127.0.0.1', () => console.log('Tem Aqui? em http://localhost:' + PORTA + '/  (Ctrl+C para parar)'));
