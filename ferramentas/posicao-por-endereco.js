// Acha a posicao de cada lugar pelo endereco, usando o cadastro de enderecos do Censo 2022 do IBGE (CNEFE, dados abertos):
// cada endereco da cidade tem a posicao medida na porta pelo recenseador.
//   node ferramentas/posicao-por-endereco.js [id-da-cidade]            -> mostra o que acharia (nao grava)
//   node ferramentas/posicao-por-endereco.js [id-da-cidade] --gravar   -> grava lat/lng no lugares.json
// So' a POSICAO entra no projeto. O arquivo do IBGE fica na pasta temporaria do computador (fora do repositorio) e a
// descricao anotada pelo recenseador nao e' copiada (as vezes tem nome de pessoa).
// Numero exato encontrado -> posicao exata (tira "posicaoAproximada"). Sem o numero -> melhora a posicao, mas continua aproximada.
// Fonte: https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib');
const RAIZ = path.join(__dirname, '..');
const args = process.argv.slice(2);
const GRAVAR = args.includes('--gravar');
const idCidade = args.find(a => !a.startsWith('--')) || JSON.parse(fs.readFileSync(path.join(RAIZ, 'cidades.json'), 'utf8')).padrao;
const pastaCidade = path.join(RAIZ, 'cidades', idCidade);
const cidade = JSON.parse(fs.readFileSync(path.join(pastaCidade, 'cidade.json'), 'utf8'));
const arqLugares = path.join(pastaCidade, 'lugares.json');
const UF_CODIGO = { RO: 11, AC: 12, AM: 13, RR: 14, PA: 15, AP: 16, TO: 17, MA: 21, PI: 22, CE: 23, RN: 24, PB: 25, PE: 26, AL: 27, SE: 28, BA: 29, MG: 31, ES: 32, RJ: 33, SP: 35, PR: 41, SC: 42, RS: 43, MS: 50, MT: 51, GO: 52, DF: 53 };
const normal = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const TIPOS = /^(RUA|R|AVENIDA|AV|PRACA|PCA|PC|TRAVESSA|TV|ALAMEDA|AL|ESTRADA|RODOVIA|LARGO)\s+/;
const TITULOS = /\b(DOUTOR|DR|PADRE|PE|PROFESSOR|PROF|MONSENHOR|MONS|CORONEL|CEL|PRESIDENTE|PAPA|SAO|SANTA|DONA|VEREADOR|PREFEITO)\b/g;
const nomeRua = s => normal(s).replace(TIPOS, '').replace(TITULOS, ' ').replace(/\s+/g, ' ').trim();

// le um .zip de um arquivo so' (o do IBGE) sem programas extras
function abrirZip(buf) {
  const fim = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const inicioCentral = buf.readUInt32LE(fim + 16);
  const metodo = buf.readUInt16LE(inicioCentral + 10), tamanho = buf.readUInt32LE(inicioCentral + 20), local = buf.readUInt32LE(inicioCentral + 42);
  const dados = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
  const bruto = buf.subarray(dados, dados + tamanho);
  return metodo === 8 ? zlib.inflateRawSync(bruto) : bruto;
}

async function enderecosDaCidade() {
  const uf = UF_CODIGO[cidade.uf];
  const pasta = path.join(os.tmpdir(), 'tem-aqui-cnefe');
  fs.mkdirSync(pasta, { recursive: true });
  const arq = path.join(pasta, cidade.ibge + '.zip');
  if (!fs.existsSync(arq)) {
    const base = 'https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/' + uf + '_' + cidade.uf + '/';
    const indice = await (await fetch(base)).text();
    const nome = (indice.match(new RegExp('href="(' + cidade.ibge + '_[^"]+\\.zip)"')) || [])[1];
    if (!nome) throw new Error('arquivo do IBGE da cidade ' + cidade.ibge + ' não encontrado em ' + base);
    fs.writeFileSync(arq, Buffer.from(await (await fetch(base + nome)).arrayBuffer()));
  }
  const linhas = abrirZip(fs.readFileSync(arq)).toString('latin1').split(/\r?\n/);
  const cab = linhas[0].split(';'), col = n => cab.indexOf(n);
  return linhas.slice(1).filter(Boolean).map(l => l.split(';')).map(c => ({
    rua: nomeRua(c[col('NOM_TITULO_SEGLOGR')] + ' ' + c[col('NOM_SEGLOGR')]),
    numero: /^\d+$/.test(c[col('NUM_ENDERECO')]) ? +c[col('NUM_ENDERECO')] : null,
    lat: +c[col('LATITUDE')], lng: +c[col('LONGITUDE')],
    estab: c[col('COD_ESPECIE')] === '6', descricao: normal(c[col('DSC_ESTABELECIMENTO')]),
  }));
}

function acharPosicao(lugar, enderecos) {
  const m = String(lugar.endereco || '').match(/^(.*?),\s*(\d+)/);
  if (!m) return { como: 'endereço sem número' };
  const rua = nomeRua(m[1]), numero = +m[2];
  const naRua = enderecos.filter(e => e.rua === rua);
  if (!naRua.length) return { como: 'rua não encontrada no IBGE (' + rua + ')' };
  const exatos = naRua.filter(e => e.numero === numero);
  if (exatos.length) {
    const e = exatos.find(x => x.estab) || exatos[0];
    return { lat: e.lat, lng: e.lng, exata: true, como: 'número exato' };
  }
  // sem o numero: estabelecimento da mesma rua com o nome do lugar ou da categoria na descricao
  const palavras = normal(lugar.nome).split(' ').filter(p => p.length >= 4);
  const pelaDescricao = naRua.filter(e => e.estab && e.descricao && (palavras.some(p => e.descricao.includes(p)) || normal(lugar.categoria).length >= 5 && e.descricao.includes(normal(lugar.categoria))));
  if (pelaDescricao.length === 1) return { lat: pelaDescricao[0].lat, lng: pelaDescricao[0].lng, exata: false, como: 'estabelecimento da mesma rua com a descrição parecida (sem número)' };
  // senao: o endereco de numero mais proximo na mesma rua
  const perto = naRua.filter(e => e.numero != null).sort((a, b) => Math.abs(a.numero - numero) - Math.abs(b.numero - numero))[0];
  return perto ? { lat: perto.lat, lng: perto.lng, exata: false, como: 'número mais próximo na mesma rua (' + perto.numero + ')' } : { como: 'sem números na rua' };
}

(async () => {
  const enderecos = await enderecosDaCidade();
  const lugares = JSON.parse(fs.readFileSync(arqLugares, 'utf8'));
  const metros = (a, b, c, d) => Math.round(Math.hypot((a - c) * 111320, (b - d) * 111320 * Math.cos(a * Math.PI / 180)));
  let mudou = 0;
  for (const l of lugares) {
    if (l.fonte === 'exemplo') continue;
    const p = acharPosicao(l, enderecos);
    if (p.lat == null) { console.log('- ' + l.nome + ': ' + p.como + ' (mantida)'); continue; }
    console.log('- ' + l.nome + ': ' + p.como + ' -> ' + p.lat + ', ' + p.lng + ' (' + metros(l.lat, l.lng, p.lat, p.lng) + ' m da posição atual)' + (p.exata ? ' [exata]' : ' [continua aproximada]'));
    l.lat = p.lat; l.lng = p.lng;
    if (p.exata) delete l.posicaoAproximada; else l.posicaoAproximada = true;
    mudou++;
  }
  if (!GRAVAR) { console.log('(nada gravado; use --gravar)'); return; }
  const linha = l => '  ' + JSON.stringify(l).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/^\{/, '{ ').replace(/\}$/, ' }');
  fs.writeFileSync(arqLugares, '[\n' + lugares.map(linha).join(',\n') + '\n]\n');
  console.log('gravado: ' + mudou + ' posição(ões) em ' + path.relative(RAIZ, arqLugares));
})().catch(e => { console.error('ERRO: ' + e.message); process.exit(1); });
