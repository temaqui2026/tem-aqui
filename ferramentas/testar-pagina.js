// Teste automatico da pagina no Edge invisivel (PC e celular): node ferramentas/testar-pagina.js [pasta-dos-prints] [--url https://site-publicado/]
// Sobe o servidor-local numa porta livre, abre a pagina pelo protocolo DevTools e confere busca, filtros, "aberto agora",
// "perto de mim" (GPS simulado no centro da cidade) e o balao do mapa. Usa a hora fixa ?agora=2026-12-28T10:00 (segunda-feira).
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os'), net = require('net');
const RAIZ = path.join(__dirname, '..');
const DADOS_CATEGORIAS = JSON.parse(fs.readFileSync(path.join(RAIZ, 'categorias.json'), 'utf8')).length;
const ARGS = process.argv.slice(2), iUrl = ARGS.indexOf('--url');
const URL_SITE = iUrl >= 0 ? ARGS.splice(iUrl, 2)[1].replace(/\/?$/, '/') : null;   // sem --url: testa a pasta local
const PRINTS = ARGS[0] ? path.resolve(ARGS[0]) : null;
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const espera = ms => new Promise(r => setTimeout(r, ms));
// 2a cidade so' da copia de teste (ficticia, ~200 km da cidade padrao)
const CIDADE_TESTE = { nome: 'Cidade Teste', uf: 'XX', centro: [-22.0, -47.0], zoom: 15 };
const LUGARES_TESTE = [
  { id: 'teste-farmacia', nome: 'Farmácia Teste (fictícia)', categoria: 'farmacia', lat: -22.0005, lng: -47.0005, endereco: 'Rua Teste, 1', horario: '24/7', entrega: true, telefone: null, whatsapp: null, palavras: [], fonte: 'exemplo', conferido: null },
  { id: 'teste-padaria', nome: 'Padaria Teste (fictícia)', categoria: 'padaria', lat: -21.9995, lng: -46.9995, endereco: 'Rua Teste, 2', horario: 'Mo-Su 06:00-20:00', entrega: false, telefone: null, whatsapp: null, palavras: [], fonte: 'exemplo', conferido: null },
];
const portaLivre = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

async function main() {
  if (!EDGE) throw new Error('Microsoft Edge não encontrado');
  const porta = await portaLivre(), portaCdp = await portaLivre();
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'tem-aqui-edge-'));
  // teste local: copia do site numa pasta temporaria com uma 2a cidade ficticia (para testar a troca de cidade sem mexer no projeto)
  const copia = URL_SITE ? null : fs.mkdtempSync(path.join(os.tmpdir(), 'tem-aqui-copia-'));
  if (copia) {
    for (const item of ['index.html', 'icone.svg', 'versao.json', 'css', 'js', 'vendor', 'categorias.json', 'cidades.json', 'cidades']) fs.cpSync(path.join(RAIZ, item), path.join(copia, item), { recursive: true });
    // os testes usam os 22 lugares ficticios (1 por categoria), nao os reais
    fs.copyFileSync(path.join(RAIZ, 'ferramentas', 'dados-de-teste', 'lugares-ficticios.json'), path.join(copia, 'cidades', 'arandu-sp', 'lugares.json'));
    const lista = JSON.parse(fs.readFileSync(path.join(copia, 'cidades.json'), 'utf8'));
    lista.cidades.push('cidade-teste');
    fs.writeFileSync(path.join(copia, 'cidades.json'), JSON.stringify(lista));
    fs.mkdirSync(path.join(copia, 'cidades', 'cidade-teste'));
    fs.writeFileSync(path.join(copia, 'cidades', 'cidade-teste', 'cidade.json'), JSON.stringify(CIDADE_TESTE));
    fs.writeFileSync(path.join(copia, 'cidades', 'cidade-teste', 'lugares.json'), JSON.stringify(LUGARES_TESTE));
  }
  const servidor = URL_SITE ? { kill() {} } : spawn(process.execPath, [path.join(__dirname, 'servidor-local.js'), String(porta)], { stdio: 'ignore', env: { ...process.env, TEM_AQUI_RAIZ: copia } });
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
    const conta = () => js('({ lista: document.querySelectorAll(".item").length, pinos: camadaLugares.getLayers().length, resumo: document.getElementById("contagem").textContent })');
    const digita = t => js(`(() => { const c = document.getElementById('campoBusca'); c.value = ${JSON.stringify(t)}; c.dispatchEvent(new Event('input')); return true; })()`);
    const clica = sel => js(`(() => { document.querySelector(${JSON.stringify(sel)}).click(); return true; })()`);
    const print = async nome => { if (!PRINTS) return; fs.mkdirSync(PRINTS, { recursive: true }); await espera(1500); const r = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(PRINTS, nome + '.png'), Buffer.from(r.result.data, 'base64')); };

    for (const [aparelho, largura, altura, celular] of [['pc', 1280, 800, false], ['celular', 390, 800, true]]) {
      erros.length = 0;
      await cdp('Emulation.setDeviceMetricsOverride', { width: largura, height: altura, deviceScaleFactor: 1, mobile: celular });
      await cdp('Emulation.setGeolocationOverride', { latitude: -23.1345, longitude: -49.0546, accuracy: 10 });
      await cdp('Page.navigate', { url: base + '?agora=2026-12-28T10:00' });
      for (let i = 0; i < 50 && !(await js('window.temAquiPronto === true').catch(() => false)); i++) await espera(200);
      const total = await js('DADOS.lugares.filter(l => l.generico !== true).length');   // ao abrir: so' os com nome
      let c = await conta();
      checa(aparelho + ': abre com todos os lugares com nome', c.lista === total && c.pinos === total, c.lista + ' na lista, ' + c.pinos + ' no mapa, ' + total + ' com nome');
      checa(aparelho + ': nome da cidade no topo', (await js('document.getElementById("nomeCidade").textContent')).startsWith('Arandu/SP'));
      if (URL_SITE) {
        // site publicado: tem os lugares reais, entao confere so' o que nao depende deles
        const todos = await (await fetch(base + 'cidades/arandu-sp/lugares.json', { cache: 'no-store' })).json();
        const comNome = todos.filter(l => l.generico !== true).length;
        checa(aparelho + ': ao abrir mostra só os lugares com nome (lista e mapa)', c.lista === comNome && c.pinos === comNome && (await js('document.getElementById("contagem").textContent')).includes('com nome'), c.lista + ' de ' + todos.length + ' (' + comNome + ' com nome)');
        if (comNome < todos.length) {
          await clica('#alternarGenericos');
          c = await conta();
          checa(aparelho + ': "Mostrar também os sem nome" mostra todos', c.lista === todos.length && c.pinos === todos.length, c.lista + ' de ' + todos.length);
          if (todos.length >= 60) checa(aparelho + ': com muitos lugares, os pinos próximos viram um círculo com o número', await js('(() => { const g = [...document.querySelectorAll(".marker-cluster")]; const soma = g.reduce((s, e) => s + Number(e.textContent), 0); return g.length > 0 && soma > 1 && document.querySelectorAll(".leaflet-marker-icon.pino").length < camadaLugares.getLayers().length; })()'), await js('document.querySelectorAll(".marker-cluster").length + " grupos"'));
          await clica('#alternarGenericos');
          c = await conta();
          checa(aparelho + ': "Esconder" volta a mostrar só os com nome', c.lista === comNome, c.lista + '');
        }
        await clica('#abrirCategorias');
        checa(aparelho + ': painel Categorias abre', (await js('document.getElementById("painelCategorias").open')) && (await js('document.querySelectorAll("#categorias [data-cat]").length')) === DADOS_CATEGORIAS);
        await clica('#painelCategorias .botao-ver');
        await clica('#abrirFiltrar');
        checa(aparelho + ': painel Filtrar abre', await js('document.getElementById("painelFiltrar").open'));
        await clica('#painelFiltrar .botao-ver');
        checa(aparelho + ': cada lugar tem "Ver no Google Maps" (só um link de busca) e "Como chegar"', await js('[...document.querySelectorAll(".item")].every(e => [...e.querySelectorAll("a")].some(a => a.textContent.includes("Ver no Google Maps") && a.href.startsWith("https://www.google.com/maps/search/?api=1&query=") && a.href.includes("Arandu")) && [...e.querySelectorAll("a")].some(a => a.textContent.includes("Como chegar") && a.href.startsWith("https://www.google.com/maps/dir/?api=1&destination=")))'));
        checa(aparelho + ': lugares reais mostram a fonte e "a confirmar" (ou a data em que foram conferidos)', (await js('[...document.querySelectorAll(".item")].every(e => /Lugar fictício|a confirmar|Conferido em [0-9]{2}.[0-9]{2}.[0-9]{4}/.test(e.textContent))')));
        checa(aparelho + ': lugares com nome aparecem antes dos genéricos (dentro de abertos e de fechados)', await js('(() => { const r = resultados(); return [true, false].every(ab => { const g = r.filter(i => (i.estado.aberto === true) === ab).map(i => i.lugar.generico === true); return g.indexOf(true) === -1 || g.lastIndexOf(false) < g.indexOf(true); }); })()'));
        await print(aparelho + '-site');
        checa(aparelho + ': sem erro no console', erros.length === 0, erros.join(' | ') || 'nenhum');
        continue;
      }
      await print(aparelho + '-1-inicio');
      if (!URL_SITE) checa(aparelho + ': com poucos lugares cada um tem o seu pino (sem agrupar)', (await js('document.querySelectorAll(".marker-cluster").length')) === 0 && (await js('document.querySelectorAll(".leaflet-marker-icon.pino").length')) === total);
      for (const [busca, esperado] of [['remedio', 'exemplo-farmacia'], ['PÃO', 'exemplo-padaria'], ['carne', 'exemplo-acougue'], ['verdura', 'exemplo-hortifruti'], ['gasolina', 'exemplo-posto']]) {
        await digita(busca);
        const ids = await js('[...document.querySelectorAll(".item")].map(e => e.dataset.id)');
        checa(aparelho + ': busca "' + busca + '"', ids.length === 1 && ids[0] === esperado, ids.join(', '));
      }
      await digita('xyz-nao-existe');
      checa(aparelho + ': busca sem resultado mostra aviso', (await js('document.querySelector(".vazio") !== null')));
      await digita('');
      // filtros: painel (botao Filtros) com chaves explicadas e grade de categorias (varias ao mesmo tempo)
      const abreCategorias = () => clica('#abrirCategorias'), fechaCategorias = () => clica('#painelCategorias .botao-ver');
      const abreFiltrar = () => clica('#abrirFiltrar'), fechaFiltrar = () => clica('#painelFiltrar .botao-ver');
      const ativos = () => js('[...document.querySelectorAll("#ativos .chip")].map(b => b.dataset.tirarCat || b.dataset.tirarOpcao)');
      await abreFiltrar();
      checa(aparelho + ': Filtrar abre o painel com as opções explicadas', (await js('document.getElementById("painelFiltrar").open')) && (await js('document.getElementById("fAberto").textContent')).includes('Só os lugares abertos neste horário'));
      await print(aparelho + '-2-filtrar');
      await fechaFiltrar();
      await abreCategorias();
      checa(aparelho + ': Categorias abre o painel com a grade', (await js('document.getElementById("painelCategorias").open')) && (await js('document.querySelectorAll("#categorias [data-cat]").length')) === DADOS_CATEGORIAS);
      await clica('#categorias [data-cat="farmacia"]');
      checa(aparelho + ': botão do painel mostra quantos lugares vai ver', (await js('document.querySelector("#painelCategorias .botao-ver").textContent')) === 'Ver 1 lugar', await js('document.querySelector("#painelCategorias .botao-ver").textContent'));
      await fechaCategorias();
      c = await conta();
      checa(aparelho + ': categoria Farmácia (e a linha "Filtrando por" aparece)', c.lista === 1 && c.pinos === 1 && !(await js('document.getElementById("painelCategorias").open')) && !(await js('document.getElementById("filtrando").hidden')), c.resumo);
      await abreCategorias(); await clica('#categorias [data-cat="padaria"]'); await fechaCategorias();
      c = await conta();
      checa(aparelho + ': várias categorias ao mesmo tempo (Farmácia + Padaria)', c.lista === 2 && JSON.stringify((await ativos()).sort()) === '["farmacia","padaria"]' && (await js('document.getElementById("qtdCategorias").textContent')) === '2', c.resumo + ' | ligados: ' + (await ativos()).join(', '));
      await clica('#ativos [data-tirar-cat="farmacia"]');
      c = await conta();
      checa(aparelho + ': tocar no ✕ da barra tira o filtro', c.lista === 1 && JSON.stringify(await ativos()) === '["padaria"]', c.resumo);
      await clica('#limparTudo');
      c = await conta();
      checa(aparelho + ': Limpar tudo (some a linha "Filtrando por" e o número)', c.lista === total && (await ativos()).length === 0 && (await js('document.getElementById("filtrando").hidden')) && (await js('getComputedStyle(document.getElementById("qtdCategorias")).display === "none"')), c.resumo);
      // ordem da lista (escolha "Ordenar:" em cima da lista)
      const linhas = () => js('[...document.querySelectorAll(".item")].map(e => ({ nome: e.querySelector(".titulo .nome").textContent, aberto: !!e.querySelector(".estado.aberto") }))');
      const ordenar = v => js(`(() => { const s = document.getElementById('ordenar'); s.value = '${v}'; s.dispatchEvent(new Event('change')); return true; })()`);
      const emOrdemAZ = l => l.every((x, i) => i === 0 || l[i - 1].nome.localeCompare(x.nome, 'pt-BR') <= 0);
      let lst = await linhas();
      const iFechado = lst.findIndex(x => !x.aberto);
      const abertosPrimeiro = iFechado > 0 && lst.slice(iFechado).every(x => !x.aberto) && emOrdemAZ(lst.slice(0, iFechado)) && emOrdemAZ(lst.slice(iFechado));
      checa(aparelho + ': lista mostra como está ordenada ("Abertos primeiro, depois A–Z")', (await js('document.getElementById("ordenar").selectedOptions[0].textContent')) === 'Abertos primeiro, depois A–Z' && abertosPrimeiro, lst.slice(0, 2).map(x => x.nome).join(', ') + ' … ' + iFechado + ' abertos');
      await ordenar('nome');
      lst = await linhas();
      checa(aparelho + ': Ordenar por nome (A–Z)', emOrdemAZ(lst) && lst[0].nome.startsWith('Açougue'), lst.slice(0, 3).map(x => x.nome).join(', '));
      await cdp('Page.reload', {});
      for (let i = 0; i < 50 && !(await js('window.temAquiPronto === true').catch(() => false)); i++) await espera(200);
      checa(aparelho + ': ordem da lista lembrada ao abrir de novo', (await js('document.getElementById("ordenar").value')) === 'nome' && emOrdemAZ(await linhas()));
      await ordenar('perto');
      for (let i = 0; i < 25 && !(await js('FILTRO.perto')); i++) await espera(200);
      checa(aparelho + ': "Mais perto de mim" liga o Perto de mim', (await js('FILTRO.perto')) && JSON.stringify(await ativos()) === '["perto"]' && (await js('document.querySelector(".item .dist") !== null')));
      await ordenar('abertos');
      checa(aparelho + ': voltar para "Abertos primeiro" desliga o Perto de mim', !(await js('FILTRO.perto')) && (await ativos()).length === 0 && (await js('document.getElementById("ordenar").value')) === 'abertos');
      await abreFiltrar(); await clica('#fAberto'); await fechaFiltrar();
      const abertos = await js('[...document.querySelectorAll(".item")].map(e => e.dataset.id).sort()');
      // abertos na segunda 10:00, conferido a' mao pelo horario de cada lugar ficticio (fechados: acougue e salao de unhas fecham segunda, peixaria e salao abrem de terca, restaurante abre 11:00, lanchonete so' a' noite)
      const esperadoAbertos = ['bebidas', 'bicicletaria', 'construcao', 'cosmeticos', 'eletronicos', 'farmacia', 'hortifruti', 'lavarapido', 'mercearia', 'oficina', 'padaria', 'papelaria', 'pet', 'posto', 'roupas', 'supermercado'].map(id => 'exemplo-' + id);
      checa(aparelho + ': aberto agora (segunda 10:00)', JSON.stringify(abertos) === JSON.stringify(esperadoAbertos) && JSON.stringify(await ativos()) === '["aberto"]', abertos.length + ' abertos');
      await clica('#ativos [data-tirar-opcao="aberto"]');
      await abreFiltrar(); await clica('#fEntrega'); await fechaFiltrar();
      c = await conta();
      checa(aparelho + ': faz entrega', c.lista === 11, c.resumo);
      await clica('#ativos [data-tirar-opcao="entrega"]');
      await abreFiltrar(); await clica('#fPerto');
      for (let i = 0; i < 25 && !(await js('FILTRO.perto')); i++) await espera(200);
      await fechaFiltrar();
      const perto = await js('[...document.querySelectorAll(".item")].map(e => ({ id: e.dataset.id, d: e.querySelector(".dist")?.textContent }))');
      const distOk = perto.every(p => p.d) && perto.map(p => parseFloat(p.d.replace(',', '.')) * (p.d.includes('km') ? 1000 : 1)).every((v, i, a) => i === 0 || v >= a[i - 1]);
      checa(aparelho + ': perto de mim (ordenado por distância)', distOk && perto.length === total, perto.slice(0, 3).map(p => p.id.replace('exemplo-', '') + ' ' + p.d).join(', '));
      checa(aparelho + ': com Perto de mim, a lista mostra "Mais perto de mim"', (await js('document.getElementById("ordenar").value')) === 'perto');
      await print(aparelho + '-2-perto');
      await clica('#ativos [data-tirar-opcao="perto"]');
      await clica('.item[data-id="exemplo-acougue"]');
      await espera(600);
      const balao = await js('document.querySelector(".leaflet-popup-content")?.textContent || ""');
      checa(aparelho + ': clicar na lista abre o balão no mapa', balao.includes('Açougue Exemplo') && balao.includes('Fechado'), balao.slice(0, 80));
      await print(aparelho + '-3-balao');
      // escolha da cidade
      await js('document.querySelector(".leaflet-popup-close-button")?.click() || true');
      const nomeCid = () => js('document.getElementById("nomeCidade").textContent');
      await clica('#nomeCidade');
      const cidadesNaJanela = await js('[...document.querySelectorAll("#listaCidades [data-cidade]")].map(b => b.dataset.cidade)');
      checa(aparelho + ': janela de cidades abre com as cidades cadastradas', (await js('document.getElementById("escolhaCidade").open')) && cidadesNaJanela.length === (URL_SITE ? 1 : 2), cidadesNaJanela.join(', '));
      const digitaCidade = t => js(`(() => { const c = document.getElementById('campoCidade'); c.value = ${JSON.stringify(t)}; c.dispatchEvent(new Event('input')); return true; })()`);
      await digitaCidade('cidade que nao existe');
      checa(aparelho + ': cidade sem cadastro avisa', (await js('document.getElementById("msgCidade").textContent')).startsWith('Ainda não há lugares cadastrados'), await js('document.getElementById("msgCidade").textContent'));
      if (!URL_SITE) {
        await digitaCidade('TESTE');
        await js(`document.getElementById('campoCidade').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) || true`);
        await espera(800);
        c = await conta();
        checa(aparelho + ': digitar e Enter troca de cidade', (await nomeCid()).startsWith('Cidade Teste/XX') && c.lista === 2 && c.pinos === 2 && !(await js('document.getElementById("escolhaCidade").open')), (await nomeCid()) + ', ' + c.lista + ' lugares');
        const centro = await js('[mapa.getCenter().lat, mapa.getCenter().lng]');
        checa(aparelho + ': mapa foi para a cidade', Math.abs(centro[0] + 22) < 0.01 && Math.abs(centro[1] + 47) < 0.01, centro.map(v => v.toFixed(4)).join(', '));
        checa(aparelho + ': categorias da cidade nova (com lugares: farmácia e padaria)', JSON.stringify(await js('[...document.querySelectorAll("[data-cat]:not(.vazia)")].map(b => b.dataset.cat).sort()')) === '["farmacia","padaria"]');
        await cdp('Page.reload', {});
        for (let i = 0; i < 50 && !(await js('window.temAquiPronto === true').catch(() => false)); i++) await espera(200);
        checa(aparelho + ': lembra a cidade ao abrir de novo', (await nomeCid()).startsWith('Cidade Teste/XX'), await nomeCid());
        await clica('#nomeCidade');
      }
      await cdp('Emulation.setGeolocationOverride', { latitude: -23.1350, longitude: -49.0540, accuracy: 10 });
      await clica('#usarLocalizacao');
      for (let i = 0; i < 25 && (await js('document.getElementById("escolhaCidade").open')); i++) await espera(200);
      await espera(500);
      checa(aparelho + ': "usar minha localização" abre a cidade mais perto', (await nomeCid()).startsWith('Arandu/SP') && (await conta()).lista === total, await nomeCid());
      await cdp('Emulation.setGeolocationOverride', { latitude: -10.0, longitude: -50.0, accuracy: 10 });
      await clica('#nomeCidade');
      await clica('#usarLocalizacao');
      for (let i = 0; i < 25 && !(await js('document.getElementById("msgCidade").textContent.startsWith("Nenhuma")')); i++) await espera(200);
      const msgLonge = await js('document.getElementById("msgCidade").textContent');
      checa(aparelho + ': longe de tudo avisa e não troca', msgLonge.startsWith('Nenhuma cidade cadastrada perto de você') && (await nomeCid()).startsWith('Arandu/SP'), msgLonge);
      await print(aparelho + '-4-cidades');
      await clica('#fecharCidade');

      // ordem das categorias: no painel, modo Organizar, arrastar na grade (mouse no PC, dedo no celular)
      const ordem = () => js('[...document.querySelectorAll("#categorias [data-cat]")].map(b => b.dataset.cat)');
      const atalhos = () => js('[...document.querySelectorAll("#atalhos [data-atalho]")].map(b => b.dataset.atalho)');
      const caixa = sel => js(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()`);
      const ponteiro = (tipo, x, y) => celular
        ? cdp('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[tipo], touchPoints: tipo === 'up' ? [] : [{ x, y }] })
        : cdp('Input.dispatchMouseEvent', { type: { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }[tipo], x, y, button: 'left', buttons: tipo === 'up' ? 0 : 1, clickCount: 1 });
      // arrasta ate' a borda de cima do painel (ele rola sozinho ate' o comeco da grade) e solta na posicao desejada
      const arrastarPara = async (id, posicao) => {
        await js(`document.querySelector('#categorias [data-cat="${id}"]').scrollIntoView({ block: 'center' }) || true`);
        await espera(300);
        let [l, t, w, h] = await caixa(`#categorias [data-cat="${id}"]`);
        let x = l + w / 2, y = t + h / 2;
        const [, topo] = await caixa('#corpoCategorias');
        await ponteiro('down', x, y);
        while (y > topo + 12) { y = Math.max(topo + 10, y - 30); await ponteiro('move', x, y); await espera(20); }
        for (let i = 0; i < 50; i++) { await ponteiro('move', x, topo + 10 + (i % 2)); await espera(50); }
        // vai para a posicao certa: antes da categoria dessa posicao se veio de depois dela; depois dela se ja' passou
        for (let k = 0; k < 6 && (await ordem())[posicao] !== id; k++) {
          const atual = (await ordem()).indexOf(id);
          const [al, at, aw, ah] = await caixa(`#categorias [data-cat]:nth-child(${posicao + 1})`);
          x = al + aw * (atual < posicao ? 0.75 : 0.25); y = at + ah / 2;
          await ponteiro('move', x, y); await espera(150);
        }
        await ponteiro('up', x, y);
        await espera(200);
      };
      if (celular) await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      // comeca da ordem padrao (o PC e o celular usam o mesmo navegador de teste)
      await js("localStorage.removeItem('temAqui.ordemCategorias'); montarCategorias(); atualizar(); true");
      const antes = await ordem();
      checa(aparelho + ': começa na ordem padrão (Pet shop não é o 1º)', antes[0] !== 'pet', antes.slice(0, 3).join(', '));
      checa(aparelho + ': todas as categorias no painel (' + DADOS_CATEGORIAS + ')', antes.length === DADOS_CATEGORIAS, antes.length + ' categorias');
      checa(aparelho + ': atalhos na barra = 4 primeiras categorias', JSON.stringify(await atalhos()) === JSON.stringify(antes.slice(0, 4)), (await atalhos()).join(', '));
      await abreCategorias();
      await clica('#organizar');
      checa(aparelho + ': modo Organizar mostra a dica', !(await js('document.getElementById("dicaOrganizar").hidden')));
      await arrastarPara('pet', 0);
      await arrastarPara('farmacia', 1);
      await arrastarPara('mercearia', 2);
      await print(aparelho + '-5-organizar');
      await clica('#organizar');
      const depois = await ordem();
      checa(aparelho + ': arrastar deixa Pet shop, Farmácia e Mercearia primeiro', depois.slice(0, 3).join(',') === 'pet,farmacia,mercearia' && depois.length === antes.length, depois.slice(0, 5).join(', '));
      await fechaCategorias();
      checa(aparelho + ': atalhos do topo seguem a ordem nova', (await atalhos()).slice(0, 3).join(',') === 'pet,farmacia,mercearia', (await atalhos()).join(', '));
      await print(aparelho + '-6-barra');
      await cdp('Page.reload', {});
      for (let i = 0; i < 50 && !(await js('window.temAquiPronto === true').catch(() => false)); i++) await espera(200);
      checa(aparelho + ': ordem lembrada ao abrir de novo', (await ordem()).slice(0, 3).join(',') === 'pet,farmacia,mercearia' && (await atalhos()).slice(0, 3).join(',') === 'pet,farmacia,mercearia', (await atalhos()).join(', '));
      await clica('#atalhos [data-atalho="farmacia"]');
      c = await conta();
      checa(aparelho + ': tocar no atalho filtra (atalho marcado e filtro com ✕ em "Filtrando por")', c.lista === 1 && JSON.stringify(await ativos()) === '["farmacia"]' && (await js('document.querySelector("#atalhos [data-atalho=\\"farmacia\\"]").getAttribute("aria-pressed")')) === 'true', c.resumo);
      await clica('#ativos [data-tirar-cat="farmacia"]');
      if (celular) await cdp('Emulation.setTouchEmulationEnabled', { enabled: false });
      checa(aparelho + ': sem erro no console', erros.length === 0, erros.join(' | ') || 'nenhum');
    }
    ws.close();
  } finally {
    edge.kill(); servidor.kill();
    if (copia) fs.rmSync(copia, { recursive: true, force: true });
    for (let i = 0; i < 20; i++) { try { fs.rmSync(perfil, { recursive: true, force: true }); break; } catch { await espera(500); } }
  }
  const falhas = resultados.filter(r => !r.ok).length;
  console.log(falhas ? falhas + ' FALHA(S)' : 'todos os ' + resultados.length + ' testes passaram');
  process.exit(falhas ? 1 : 0);
}
main().catch(e => { console.error('ERRO:', e.message); process.exit(1); });
