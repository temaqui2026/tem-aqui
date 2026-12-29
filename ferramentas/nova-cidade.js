// Cria uma cidade nova no Tem Aqui?: pasta cidades/<codigo>/ com cidade.json e lugares.json (vazio) e inclui na lista cidades.json.
//   node ferramentas/nova-cidade.js "Avaré" SP            -> cria cidades/avare-sp/
//   node ferramentas/nova-cidade.js "Avaré" SP --padrao   -> e ainda vira a cidade que abre na primeira visita
// Codigo do IBGE: consulta publica de municipios do IBGE (servicodados.ibge.gov.br). Centro do mapa: OpenStreetMap (Nominatim).
// Pasta do projeto: a desta ferramenta ou a indicada em TEM_AQUI_RAIZ (usado nos testes, numa copia).
const fs = require('fs'), path = require('path');
// TEM_AQUI_RAIZ definida mas vazia = erro (senao um teste com caminho vazio mexeria no projeto de verdade)
if ('TEM_AQUI_RAIZ' in process.env && !process.env.TEM_AQUI_RAIZ.trim()) { console.error('PAROU: TEM_AQUI_RAIZ está vazia'); process.exit(1); }
const RAIZ = process.env.TEM_AQUI_RAIZ || path.join(__dirname, '..');
const args = process.argv.slice(2);
const [nomeDigitado, ufDigitada] = args.filter(a => !a.startsWith('--'));
const PADRAO = args.includes('--padrao');
const normal = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// erro: para sem gravar nada (sem process.exit no meio de uma consulta, que derruba o Node no Windows)
const sair = msg => { throw new Error(msg); };
const uf = String(ufDigitada || '').toUpperCase();

(async () => {
  if (!nomeDigitado || !/^[A-Z]{2}$/.test(uf)) sair('use: node ferramentas/nova-cidade.js "Nome da cidade" UF   (ex.: "Avaré" SP)');
  // 1. codigo e nome oficial no IBGE
  const r = await fetch('https://servicodados.ibge.gov.br/api/v1/localidades/estados/' + uf + '/municipios');
  if (!r.ok) sair('não consegui consultar o IBGE (' + r.status + ')');
  const municipios = await r.json();
  if (!Array.isArray(municipios) || !municipios.length) sair('UF ' + uf + ' não encontrada no IBGE');
  const achado = municipios.find(m => normal(m.nome) === normal(nomeDigitado));
  if (!achado) {
    const parecidos = municipios.filter(m => normal(m.nome).includes(normal(nomeDigitado))).slice(0, 5).map(m => m.nome);
    sair('"' + nomeDigitado + '" não existe em ' + uf + ' no IBGE' + (parecidos.length ? '. Parecidos: ' + parecidos.join(', ') : ''));
  }
  const codigo = normal(achado.nome).replace(/ /g, '-') + '-' + uf.toLowerCase();
  const pasta = path.join(RAIZ, 'cidades', codigo);
  const arqLista = path.join(RAIZ, 'cidades.json');
  const lista = JSON.parse(fs.readFileSync(arqLista, 'utf8'));
  if (lista.cidades.includes(codigo) || fs.existsSync(pasta)) sair('a cidade ' + codigo + ' já existe');

  // 2. centro do mapa (o ponto da cidade no OpenStreetMap)
  const q = new URLSearchParams({ format: 'jsonv2', limit: '5', countrycodes: 'br', city: achado.nome, state: uf, 'accept-language': 'pt-BR' });
  const lugares = await (await fetch('https://nominatim.openstreetmap.org/search?' + q, { headers: { 'User-Agent': 'tem-aqui-buscador/0.1 (ferramenta nova-cidade)' } })).json();
  const ponto = lugares.find(p => p.category === 'place' || p.category === 'boundary') || lugares[0];
  if (!ponto) sair('não achei o centro de ' + achado.nome + '/' + uf + ' no OpenStreetMap');
  const tipo = ponto.addresstype || ponto.type;
  const zoom = { city: 13, town: 14, municipality: 14 }[tipo] || 15;   // cidade maior mostra mais area

  // 3. arquivos
  fs.mkdirSync(pasta, { recursive: true });
  const cidade = { nome: achado.nome, uf, ibge: String(achado.id), centro: [+(+ponto.lat).toFixed(4), +(+ponto.lon).toFixed(4)], zoom, fonteCentro: 'OpenStreetMap (' + tipo + ')' };
  fs.writeFileSync(path.join(pasta, 'cidade.json'), JSON.stringify(cidade, null, 2).replace(/\[\n\s+(-?[\d.]+),\n\s+(-?[\d.]+)\n\s+\]/, '[$1, $2]') + '\n');
  fs.writeFileSync(path.join(pasta, 'lugares.json'), '[]\n');
  lista.cidades.push(codigo);
  if (PADRAO) lista.padrao = codigo;
  fs.writeFileSync(arqLista, '{\n  "padrao": ' + JSON.stringify(lista.padrao) + ',\n  "cidades": [' + lista.cidades.map(c => JSON.stringify(c)).join(', ') + ']\n}\n');
  console.log('criada: cidades/' + codigo + '/ (' + achado.nome + '/' + uf + ', IBGE ' + achado.id + ', centro ' + cidade.centro.join(', ') + ' ' + tipo + ', zoom ' + zoom + ')' + (PADRAO ? ' e virou a cidade padrão' : ''));
})().catch(e => { console.error('PAROU: ' + e.message); process.exitCode = 1; });
