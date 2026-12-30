// Le o cadastro de enderecos do Censo 2022 do IBGE (CNEFE, dados abertos) de uma cidade. Usado por posicao-por-endereco.js e revisao-ibge.js.
// O arquivo e' baixado uma vez para a pasta temporaria do computador (fora do repositorio).
// Fonte: https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib');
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

async function enderecosDaCidade(cidade) {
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
    logradouro: [c[col('NOM_TIPO_SEGLOGR')], c[col('NOM_TITULO_SEGLOGR')], c[col('NOM_SEGLOGR')]].filter(x => x && x.trim()).join(' ').replace(/\s+/g, ' ').toLowerCase().replace(/(^|\s)(\S)/g, (m, e, l) => e + l.toUpperCase()).replace(/ (De|Da|Do|Das|Dos|E) /g, x => x.toLowerCase()),
    numero: /^\d+$/.test(c[col('NUM_ENDERECO')]) ? +c[col('NUM_ENDERECO')] : null,
    lat: +c[col('LATITUDE')], lng: +c[col('LONGITUDE')],
    localidade: c[col('DSC_LOCALIDADE')].trim().toLowerCase().replace(/(^|\s)(\S)/g, (m, e, l) => e + l.toUpperCase()),
    estab: c[col('COD_ESPECIE')] === '6', descricao: normal(c[col('DSC_ESTABELECIMENTO')]),
  }));
}

// descricao do IBGE -> categoria do Tem Aqui (a primeira que casar)
const SUGESTAO = [
  ['pizzaria', /PIZZ/], ['supermercado', /SUPERMERC|MERCADO|EMPORIO/], ['padaria', /PADARIA|CONFEITARIA|PANIFIC/], ['mercearia', /MERCEARIA|ARMAZEM|CASA DO OVO|\bVENDA\b/],
  ['acougue', /ACOUGUE|CASA DE CARNE/], ['peixaria', /PEIX/], ['hortifruti', /HORTI|QUITANDA|VERDUR|SACOLAO/], ['bebidas', /BEBIDA|ADEGA|DISTRIBUIDORA/],
  ['farmacia', /FARMACIA|DROGARIA/], ['pet', /PET|\bRACAO|AGROPEC|\bAGRO\b|VETERIN/], ['posto', /POSTO DE GASOLINA|POSTO DE COMBUST|COMERCIO DE COMBUST/],
  ['restaurante', /RESTAURANTE|CHURRASC|COMIDA|PEIXE FRITO/], ['lanchonete', /LANCH|BURGER|PASTEL|\bBAR\b|BOTECO|SORVET|ACAI|DOCES|SALGADOS/],
  ['construcao', /CONSTRU|MATERIAIS|PARAFUSO|MADEIREIRA|TINTAS|TELHAS|VIDRACARIA|SERRALHERIA|MARCENARIA/],
  ['unhas', /MANICURE|UNHA/], ['salao', /SALAO|CABELEIR|BARBE|\bHAIR\b|ESTETICISTA/], ['lavarapido', /LAVA RAPIDO|LAVA JATO|LAVAGEM|ESTETICA AUTOMOTIVA/],
  ['oficina', /OFICINA|ELETRICA|BORRACHARIA|MECANIC|FUNILARIA|AUTO PECAS|CENTRO AUTOMOTIVO/],
  ['bicicletaria', /BICICL/], ['roupas', /ROUPA|BRECHO|CALCAD|MODA|CONFEC/], ['eletronicos', /CELULAR|\bCELL\b|INFORMATIC|ELETRONIC|SOM E ACESS|ASSISTENCIA TECNICA/],
  ['cosmeticos', /COSMET|PERFUM/], ['papelaria', /PAPELAR|XEROX|LIVRARIA/],
  ['(sem categoria)', /OTICA|\bGAS\b|LOJA|VARIEDADE|LIMPEZA|TABACARIA|CHAVEIRO|MOVEIS|ILUMINACAO/],
];
// o que nao e' comercio de rua (nao entra na planilha): orgaos publicos, igrejas, saude, servicos de escritorio, rural, vagos...
const FORA = /SEM DENOMINACAO|BARACAO|VAZIO|DESATIVAD|PAROQUIAL|SALAO DE FESTAS|ANTES DO|VAGO|VAGA|ESCRITORIO|ESCTITORIO|BARRACAO|GARAGEM\b(?! ESTETICA)|IGREJA|TEMPLO|ASSEMB|ESCOLA|CAMARA|PREFEITURA|SECRETARIA|CONSELHO|SINDICATO|FUNDO SOCIAL|JUNTA|GINASIO|SUBESTACAO|FAZENDA|^FAZ |ESTANCIA|SITIO|CHACARA|HARAS|RANCHO|ADMINISTRA|SETOR|CENTRO COMUNITARI|CASA DA AGRICULTURA|AGRICOLA|SAUDE|UBS|^ESF$|CAPS|CRECHE|CEMITERIO|VELORIO|FUNERARIA|DEPOSITO$|BALCAO DE ARMAZENA|RECICLAGEM|APIARIO|IATE|CLUB|FABRICA|DELEGACIA|CABINE|AREA DE|LAZER|PORTARIA|AEROPORTO|MUSEU|GALINHEIRO|INSEMINACAO|GALPAO|BANC|LOTERICA|CORREIO|CARTORIO|ADVOCACIA|IMOVE|IMOBILIARIA|DESPACHANTE|LABORATORIO|FISIOTERAPIA|CONSULTORIO|ASILO|CONVIVENCIA|CRAS|VIGILANCIA|BIBLIOTECA|ESTADIO|TERMINAL|SABESP|TELEFONICA|INSTITUTO|PROCESSAMENTO|ABATEDOURO|CRIACAO|TRATORES|COZINHA PILOTO|MANUTENCAO|NANUTENCAO|SALA COMERCIAL|SALA DE JOGOS|ACADEMIA|STUDIO|ESTUDIO|PILATES|JARDIM$|VILA TOSCANA|FUNDOS|FERRO VELHO|FERRAMENTARIA|AUDIO E EVENTOS/;

module.exports = { enderecosDaCidade, normal, nomeRua, SUGESTAO, FORA };
