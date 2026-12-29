// Testa ferramentas/nova-cidade.js numa copia temporaria do projeto (o projeto de verdade nao e' alterado) e abre a pagina
// da copia no Edge invisivel para ver a cidade nova funcionando.   node ferramentas/testar-nova-cidade.js
const { spawnSync, spawn } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const { abrirEdge, espera, portaLivre } = require('./edge.js');
const RAIZ = path.join(__dirname, '..');
const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'tem-aqui-cidade-'));
const resultados = [];
const checa = (nome, ok, detalhe) => { resultados.push(ok); console.log((ok ? 'ok   ' : 'FALHA') + ' | ' + nome + (detalhe ? ' | ' + detalhe : '')); };
const antes = fs.readFileSync(path.join(RAIZ, 'cidades.json'), 'utf8');
const nova = (...a) => spawnSync(process.execPath, [path.join(__dirname, 'nova-cidade.js'), ...a], { encoding: 'utf8', env: { ...process.env, TEM_AQUI_RAIZ: copia } });
const saida = r => (r.stdout + r.stderr).trim().split('\n')[0];

(async () => {
  let servidor, edge;
  try {
    for (const item of ['index.html', 'icone.svg', 'versao.json', 'css', 'js', 'vendor', 'categorias.json', 'cidades.json', 'cidades']) fs.cpSync(path.join(RAIZ, item), path.join(copia, item), { recursive: true });

    let r = nova('avare', 'sp');
    const cid = JSON.parse(fs.readFileSync(path.join(copia, 'cidades', 'avare-sp', 'cidade.json'), 'utf8'));
    checa('cria a cidade (nome sem acento e UF minúscula viram o nome oficial)', r.status === 0 && cid.nome === 'Avaré' && cid.uf === 'SP' && cid.ibge === '3504503', saida(r));
    checa('lugares.json da cidade nova começa vazio', fs.readFileSync(path.join(copia, 'cidades', 'avare-sp', 'lugares.json'), 'utf8').trim() === '[]');
    const lista = JSON.parse(fs.readFileSync(path.join(copia, 'cidades.json'), 'utf8'));
    checa('entra na lista de cidades sem mudar a padrão', lista.cidades.join(',') === 'arandu-sp,avare-sp' && lista.padrao === 'arandu-sp', lista.cidades.join(', '));
    r = nova('Avaré', 'SP');
    checa('cidade repetida: não cria de novo', r.status !== 0 && /já existe/.test(r.stderr), saida(r));
    r = nova('Cidade Que Nao Existe', 'SP');
    checa('cidade que não existe no IBGE: avisa', r.status !== 0 && /não existe/.test(r.stderr), saida(r));
    await espera(1200);   // o OpenStreetMap pede no maximo 1 consulta por segundo
    r = nova('Bom Jesus', 'PI'); await espera(1200);
    const r2 = nova('Bom Jesus', 'RS');
    checa('cidades de mesmo nome em estados diferentes não se confundem', r.status === 0 && r2.status === 0 && fs.existsSync(path.join(copia, 'cidades', 'bom-jesus-pi')) && fs.existsSync(path.join(copia, 'cidades', 'bom-jesus-rs')), saida(r) + ' / ' + saida(r2));
    r = spawnSync(process.execPath, [path.join(__dirname, 'nova-cidade.js'), 'Avaré', 'SP'], { encoding: 'utf8', env: { ...process.env, TEM_AQUI_RAIZ: '' } });
    checa('pasta do projeto vazia (erro de teste): para sem mexer em nada', r.status !== 0 && /vazia/.test(r.stderr), saida(r));
    checa('o projeto de verdade não foi alterado', fs.readFileSync(path.join(RAIZ, 'cidades.json'), 'utf8') === antes && !fs.existsSync(path.join(RAIZ, 'cidades', 'avare-sp')));

    // a pagina da copia com a cidade nova
    const porta = await portaLivre();
    servidor = spawn(process.execPath, [path.join(__dirname, 'servidor-local.js'), String(porta)], { stdio: 'ignore', env: { ...process.env, TEM_AQUI_RAIZ: copia } });
    edge = await abrirEdge();
    await edge.cdp('Page.navigate', { url: 'http://localhost:' + porta + '/' });
    await edge.esperarPronta();
    await edge.js("document.getElementById('nomeCidade').click(); true");
    const naJanela = await edge.js('[...document.querySelectorAll("#listaCidades [data-cidade]")].map(b => b.dataset.cidade)');
    checa('a cidade nova aparece na escolha de cidade do site', naJanela.includes('avare-sp'), naJanela.join(', '));
    await edge.js("document.querySelector('#listaCidades [data-cidade=\"avare-sp\"]').click(); true");
    await espera(800);
    const nome = await edge.js('document.getElementById("nomeCidade").textContent');
    const qtd = await edge.js('document.getElementById("contagem").textContent');
    const centro = await edge.js('[mapa.getCenter().lat, mapa.getCenter().lng]');
    checa('abrir a cidade nova: nome, mapa no centro dela e lista vazia', nome.startsWith('Avaré/SP') && qtd.startsWith('0') && Math.abs(centro[0] - cid.centro[0]) < 0.01 && Math.abs(centro[1] - cid.centro[1]) < 0.01, nome + ' | ' + qtd + ' | ' + centro.map(n => n.toFixed(4)).join(', '));
    checa('sem erro no console', edge.erros.length === 0, edge.erros.join(' | ') || 'nenhum');
  } finally {
    if (edge) await edge.fechar();
    if (servidor) servidor.kill();
    fs.rmSync(copia, { recursive: true, force: true });
  }
  const falhas = resultados.filter(x => !x).length;
  console.log(falhas ? falhas + ' FALHA(S)' : 'todos os ' + resultados.length + ' testes passaram');
  process.exitCode = falhas ? 1 : 0;
})();
