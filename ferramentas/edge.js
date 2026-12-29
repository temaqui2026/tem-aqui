// Abre o Microsoft Edge invisivel e conversa com ele pelo protocolo DevTools (usado pelos testes).
//   const e = await abrirEdge(); await e.cdp('Page.navigate', { url }); await e.js('1+1'); await e.fechar();
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os'), net = require('net');
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const espera = ms => new Promise(r => setTimeout(r, ms));
const portaLivre = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

async function abrirEdge() {
  if (!EDGE) throw new Error('Microsoft Edge não encontrado');
  const portaCdp = await portaLivre();
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'tem-aqui-edge-'));
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=' + portaCdp, '--user-data-dir=' + perfil, 'about:blank'], { stdio: 'ignore' });
  let alvo;
  for (let i = 0; i < 50 && !alvo; i++) { await espera(200); try { alvo = (await (await fetch('http://127.0.0.1:' + portaCdp + '/json')).json()).find(t => t.type === 'page'); } catch { } }
  if (!alvo) { proc.kill(); throw new Error('Edge invisível não respondeu'); }
  const ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((ok, erro) => { ws.onopen = ok; ws.onerror = erro; });
  let id = 0; const pend = {}, erros = [], eventos = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; return; }
    eventos.push(m);
    if (m.method === 'Runtime.exceptionThrown') erros.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') erros.push(m.params.args.map(a => a.value || a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/tile\.openstreetmap\.org/.test(m.params.entry.url || '')) erros.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
  };
  const cdp = (method, params = {}) => new Promise(ok => { const n = ++id; pend[n] = ok; ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'erro no teste'); return r.result.result.value; };
  const esperarPronta = async (ms = 10000) => { for (let i = 0; i < ms / 200; i++) { if (await js('window.temAquiPronto === true').catch(() => false)) return true; await espera(200); } return false; };
  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
  const fechar = async () => {
    try { ws.close(); } catch { }
    proc.kill();
    for (let i = 0; i < 20; i++) { try { fs.rmSync(perfil, { recursive: true, force: true }); break; } catch { await espera(500); } }
  };
  return { cdp, js, erros, eventos, esperarPronta, fechar };
}

module.exports = { abrirEdge, espera, portaLivre };
