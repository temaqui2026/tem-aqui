// Teste automatico da pagina no Edge invisivel (PC e celular): node ferramentas/testar-pagina.js [pasta-dos-prints] [--url https://site-publicado/]
// Sobe o servidor-local numa porta livre, abre a pagina pelo protocolo DevTools e confere busca, filtros, "aberto agora",
// "perto de mim" (GPS simulado no centro da cidade) e o balao do mapa. Usa a hora fixa ?agora=2026-12-28T10:00 (segunda-feira).
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os'), net = require('net');
const RAIZ = path.join(__dirname, '..');
const ARGS = process.argv.slice(2), iUrl = ARGS.indexOf('--url');
const URL_SITE = iUrl >= 0 ? ARGS.splice(iUrl, 2)[1].replace(/\/?$/, '/') : null;   // sem --url: testa a pasta local
const PRINTS = ARGS[0] ? path.resolve(ARGS[0]) : null;
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const espera = ms => new Promise(r => setTimeout(r, ms));
const portaLivre = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

async function main() {
  if (!EDGE) throw new Error('Microsoft Edge não encontrado');
  const porta = await portaLivre(), portaCdp = await portaLivre();
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'tem-aqui-edge-'));
  const servidor = URL_SITE ? { kill() {} } : spawn(process.execPath, [path.join(__dirname, 'servidor-local.js'), String(porta)], { stdio: 'ignore' });
  const base = URL_SITE || 'http://localhost:' + porta + '/';
  const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=' + portaCdp, '--user-data-dir=' + perfil, 'about:blank'], { stdio: 'ignore' });
  const resultados = [];
  try {
    let alvo;
    for (let i = 0; i < 50 && !alvo; i++) { await espera(200); try { alvo = (await (await fetch('http://127.0.0.1:' + portaCdp + '/json')).json()).find(t => t.type === 'page'); } catch { } }
    if (!alvo) throw new Error('Edge invisível não respondeu');
    const ws = new WebSocket(alvo.webSocketDebuggerUrl);
    await new Promise((ok, erro) => { ws.onopen = ok; ws.onerror = erro; });
    let id = 0; const pend = {}, erros = [];
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
      if (m.method === 'Runtime.exceptionThrown') erros.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') erros.push(m.params.args.map(a => a.value || a.description).join(' '));
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/tile\.openstreetmap\.org/.test(m.params.entry.url || '')) erros.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
    };
    const cdp = (method, params = {}) => new Promise(ok => { const n = ++id; pend[n] = ok; ws.send(JSON.stringify({ id: n, method, params })); });
    const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'erro no teste'); return r.result.result.value; };
    await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
    await cdp('Browser.grantPermissions', { permissions: ['geolocation'], origin: new URL(base).origin });

    const checa = (nome, ok, detalhe) => { resultados.push({ nome, ok, detalhe }); console.log((ok ? 'ok   ' : 'FALHA') + ' | ' + nome + (detalhe !== undefined ? ' | ' + detalhe : '')); };
    const conta = () => js('({ lista: document.querySelectorAll(".item").length, pinos: document.querySelectorAll(".leaflet-marker-icon").length, resumo: document.getElementById("resumo").textContent })');
    const digita = t => js(`(() => { const c = document.getElementById('campoBusca'); c.value = ${JSON.stringify(t)}; c.dispatchEvent(new Event('input')); return true; })()`);
    const clica = sel => js(`(() => { document.querySelector(${JSON.stringify(sel)}).click(); return true; })()`);
    const print = async nome => { if (!PRINTS) return; fs.mkdirSync(PRINTS, { recursive: true }); await espera(1500); const r = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(PRINTS, nome + '.png'), Buffer.from(r.result.data, 'base64')); };

    for (const [aparelho, largura, altura, celular] of [['pc', 1280, 800, false], ['celular', 390, 800, true]]) {
      erros.length = 0;
      await cdp('Emulation.setDeviceMetricsOverride', { width: largura, height: altura, deviceScaleFactor: 1, mobile: celular });
      await cdp('Emulation.setGeolocationOverride', { latitude: -23.1345, longitude: -49.0546, accuracy: 10 });
      await cdp('Page.navigate', { url: base + '?agora=2026-12-28T10:00' });
      for (let i = 0; i < 50 && !(await js('window.temAquiPronto === true').catch(() => false)); i++) await espera(200);
      const total = await js('DADOS.lugares.length');
      let c = await conta();
      checa(aparelho + ': abre com todos os lugares', c.lista === total && c.pinos === total, c.lista + ' na lista, ' + c.pinos + ' no mapa, ' + total + ' cadastrados');
      checa(aparelho + ': nome da cidade no topo', (await js('document.getElementById("nomeCidade").textContent')) === 'Arandu/SP');
      await print(aparelho + '-1-inicio');
      for (const [busca, esperado] of [['remedio', 'exemplo-farmacia'], ['PÃO', 'exemplo-padaria'], ['carne', 'exemplo-acougue'], ['verdura', 'exemplo-hortifruti'], ['gasolina', 'exemplo-posto']]) {
        await digita(busca);
        const ids = await js('[...document.querySelectorAll(".item")].map(e => e.dataset.id)');
        checa(aparelho + ': busca "' + busca + '"', ids.length === 1 && ids[0] === esperado, ids.join(', '));
      }
      await digita('xyz-nao-existe');
      checa(aparelho + ': busca sem resultado mostra aviso', (await js('document.querySelector(".vazio") !== null')));
      await digita('');
      await clica('[data-cat="farmacia"]');
      c = await conta();
      checa(aparelho + ': categoria Farmácia', c.lista === 1 && c.pinos === 1, c.resumo);
      await clica('[data-cat="farmacia"]');
      await clica('#fAberto');
      const abertos = await js('[...document.querySelectorAll(".item")].map(e => e.dataset.id).sort()');
      const esperadoAbertos = ['exemplo-construcao', 'exemplo-farmacia', 'exemplo-hortifruti', 'exemplo-mercearia', 'exemplo-padaria', 'exemplo-pet', 'exemplo-posto', 'exemplo-supermercado'];
      checa(aparelho + ': aberto agora (segunda 10:00)', JSON.stringify(abertos) === JSON.stringify(esperadoAbertos), abertos.length + ' abertos');
      await clica('#fAberto');
      await clica('#fEntrega');
      c = await conta();
      checa(aparelho + ': faz entrega', c.lista === 7, c.resumo);
      await clica('#fEntrega');
      await clica('#fPerto');
      for (let i = 0; i < 25 && !(await js('FILTRO.perto')); i++) await espera(200);
      const perto = await js('[...document.querySelectorAll(".item")].map(e => ({ id: e.dataset.id, d: e.querySelector(".dist")?.textContent }))');
      const distOk = perto.every(p => p.d) && perto.map(p => parseFloat(p.d.replace(',', '.')) * (p.d.includes('km') ? 1000 : 1)).every((v, i, a) => i === 0 || v >= a[i - 1]);
      checa(aparelho + ': perto de mim (ordenado por distância)', distOk && perto.length === total, perto.slice(0, 3).map(p => p.id.replace('exemplo-', '') + ' ' + p.d).join(', '));
      await print(aparelho + '-2-perto');
      await clica('#fPerto');
      await clica('.item[data-id="exemplo-acougue"]');
      await espera(600);
      const balao = await js('document.querySelector(".leaflet-popup-content")?.textContent || ""');
      checa(aparelho + ': clicar na lista abre o balão no mapa', balao.includes('Açougue Exemplo') && balao.includes('Fechado'), balao.slice(0, 80));
      await print(aparelho + '-3-balao');
      checa(aparelho + ': sem erro no console', erros.length === 0, erros.join(' | ') || 'nenhum');
    }
    ws.close();
  } finally {
    edge.kill(); servidor.kill();
    for (let i = 0; i < 20; i++) { try { fs.rmSync(perfil, { recursive: true, force: true }); break; } catch { await espera(500); } }
  }
  const falhas = resultados.filter(r => !r.ok).length;
  console.log(falhas ? falhas + ' FALHA(S)' : 'todos os ' + resultados.length + ' testes passaram');
  process.exit(falhas ? 1 : 0);
}
main().catch(e => { console.error('ERRO:', e.message); process.exit(1); });
