// Teste da atualizacao automatica com o cache de 10 minutos do GitHub Pages simulado (servidor-local com TEM_AQUI_CACHE=600).
//   node ferramentas/testar-atualizacao.js
// Cada caso: abre a versao 1 num Edge invisivel novo, troca os arquivos do "servidor" pela versao 2 e abre o link de novo
// (como aconteceu no navegador do dono). Tudo em pastas temporarias; o projeto nao e' alterado.
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const { abrirEdge, espera, portaLivre } = require('./edge');
const RAIZ = path.join(__dirname, '..');
const ITENS = ['index.html', 'icone.svg', 'versao.json', 'css', 'js', 'vendor', 'categorias.json', 'cidades.json', 'cidades', 'ferramentas'];

// copia do site: 'atual' = pasta do projeto (com a melhoria); 'anterior' = ultimo commit publicado antes dela (sem a melhoria)
function montar(origem, destino) {
  fs.mkdirSync(destino, { recursive: true });
  if (origem === 'atual') for (const i of ITENS) { if (fs.existsSync(path.join(RAIZ, i))) fs.cpSync(path.join(RAIZ, i), path.join(destino, i), { recursive: true }); }
  else execFileSync('sh', ['-c', 'git archive ' + origem + ' | tar -x -C "' + destino.replace(/\\/g, '/') + '"'], { cwd: RAIZ });
}
const carimbar = dir => execFileSync(process.execPath, [path.join(dir, 'ferramentas', 'carimbar-versao.js')], { cwd: dir, env: { ...process.env, TEM_AQUI_RAIZ: dir }, stdio: 'pipe' });
// mudancas que viram a "versao 2" publicada
const MUDANCAS = {
  renomeado(dir) {   // arquivo de dados muda de nome (o caso que quebrou no navegador do dono)
    fs.renameSync(path.join(dir, 'cidades.json'), path.join(dir, 'lista-cidades.json'));
    const f = path.join(dir, 'js', 'dados.js');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').split("'cidades.json'").join("'lista-cidades.json'"));
    carimbar(dir);
  },
  texto(dir) {       // so' muda um texto da pagina, sem erro nenhum
    const f = path.join(dir, 'index.html');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('<h1 class="marca">Tem Aqui<span>', '<h1 class="marca">Tem Aqui versão 2<span>'));
    carimbar(dir);
  },
  quebrado(dir) {    // arquivo de dados some de verdade (nao e' cache): nao pode ficar recarregando sem parar
    fs.rmSync(path.join(dir, 'cidades.json'));
  },
};

async function caso(nome, origem, mudanca, conferir) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tem-aqui-atualiza-'));
  const porta = await portaLivre();
  montar(origem, dir);
  const servidor = spawn(process.execPath, [path.join(__dirname, 'servidor-local.js'), String(porta)], { stdio: 'ignore', env: { ...process.env, TEM_AQUI_RAIZ: dir, TEM_AQUI_CACHE: '600' } });
  const e = await abrirEdge();
  try {
    await espera(400);
    await e.cdp('Page.navigate', { url: 'http://localhost:' + porta + '/' });
    const v1ok = await e.esperarPronta();
    MUDANCAS[mudanca](dir);
    e.eventos.length = 0; e.erros.length = 0;
    // abrir o link de novo (como pelo favorito ou pelo atalho): o navegador usa a pagina guardada sem perguntar ao servidor
    // (o botao recarregar nao serve para o teste: ele sempre confere a pagina com o servidor)
    await e.cdp('Page.navigate', { url: 'http://localhost:' + porta + '/' });
    await espera(5000);
    const nav = e.eventos.filter(m => m.method === 'Page.frameNavigated' && !m.params.frame.parentId).length;
    const estado = await e.js(`({ pronta: window.temAquiPronto === true, resumo: document.getElementById('resumo').textContent, versao: document.querySelector('meta[name="versao"]')?.content || '(sem)', marca: document.querySelector('.marca').textContent, lugares: document.querySelectorAll('.item').length })`);
    let versaoServidor = null; try { versaoServidor = JSON.parse(fs.readFileSync(path.join(dir, 'versao.json'), 'utf8')).versao; } catch { }
    const r = conferir({ ...estado, nav, versaoServidor, v1ok });
    console.log((r.ok ? 'ok   ' : 'FALHA') + ' | ' + nome + ' | ' + r.detalhe);
    return r.ok;
  } finally {
    await e.fechar(); servidor.kill();
    await espera(300);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

(async () => {
  const anterior = process.env.TEM_AQUI_ANTERIOR || '3292377';   // commit publicado antes da atualizacao automatica
  const res = [];
  res.push(await caso('SEM a melhoria, arquivo renomeado: reproduz o erro do navegador', anterior, 'renomeado',
    s => ({ ok: s.v1ok && s.resumo.includes('Não consegui abrir cidades.json (404)'), detalhe: s.resumo + ' | recargas: ' + s.nav })));
  res.push(await caso('COM a melhoria, arquivo renomeado: se atualiza sozinha', 'atual', 'renomeado',
    s => ({ ok: s.v1ok && s.pronta && s.versao === s.versaoServidor && s.lugares > 0 && s.nav === 2, detalhe: 'pronta=' + s.pronta + ', versão da página ' + s.versao + ' = servidor ' + s.versaoServidor + ', ' + s.lugares + ' lugares, recargas: ' + s.nav })));
  res.push(await caso('COM a melhoria, só texto novo: mostra a versão nova já na 1ª abertura', 'atual', 'texto',
    s => ({ ok: s.v1ok && s.pronta && s.marca.includes('versão 2') && s.versao === s.versaoServidor, detalhe: 'título: "' + s.marca + '", recargas: ' + s.nav })));
  res.push(await caso('COM a melhoria, arquivo sumiu de verdade: tenta 1 vez e mostra o erro (sem laço)', 'atual', 'quebrado',
    s => ({ ok: s.v1ok && s.resumo.includes('Não consegui abrir cidades.json (404)') && s.nav <= 2, detalhe: s.resumo + ' | recargas: ' + s.nav })));
  const falhas = res.filter(x => !x).length;
  console.log(falhas ? falhas + ' FALHA(S)' : 'todos os ' + res.length + ' casos passaram');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error('ERRO:', e.message); process.exit(1); });
