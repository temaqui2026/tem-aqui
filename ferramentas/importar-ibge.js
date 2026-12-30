// Importa para o site os estabelecimentos comerciais da cidade que estao no cadastro de enderecos do Censo 2022 do IBGE (CNEFE).
//   node ferramentas/importar-ibge.js [id-da-cidade]            -> mostra o que entraria (nao grava)
//   node ferramentas/importar-ibge.js [id-da-cidade] --gravar   -> grava no lugares.json da cidade
// Regras (privacidade):
// - a descricao anotada pelo recenseador NUNCA vai para o site (as vezes tem nome de pessoa): ela so' serve para achar a categoria;
//   o nome publicado e' so' o tipo ("Farmacia", "Barbearia", "Bar"...) e o endereco aparece embaixo;
// - descricao sem palavra de comercio conhecida (pode ser nome de pessoa) fica de fora;
// - sem horario, telefone ou entrega (o IBGE nao tem); marcado como "a confirmar", com o botao "Ver no Google Maps";
// - posicao: a medida na porta pelo IBGE; quem ja' esta' cadastrado no mesmo ponto nao e' duplicado; rodar de novo nao duplica.
const fs = require('fs'), path = require('path');
const { enderecosDaCidade, SUGESTAO, FORA, normal } = require('./cnefe.js');
const RAIZ = path.join(__dirname, '..');
const args = process.argv.slice(2);
const GRAVAR = args.includes('--gravar');
const idCidade = args.find(a => !a.startsWith('--')) || JSON.parse(fs.readFileSync(path.join(RAIZ, 'cidades.json'), 'utf8')).padrao;
const pastaCidade = path.join(RAIZ, 'cidades', idCidade);
const cidade = JSON.parse(fs.readFileSync(path.join(pastaCidade, 'cidade.json'), 'utf8'));
const arqLugares = path.join(pastaCidade, 'lugares.json');
const categorias = JSON.parse(fs.readFileSync(path.join(RAIZ, 'categorias.json'), 'utf8'));
const FONTE_URL = 'https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/';

// nome publicado: o tipo do estabelecimento (a primeira que casar); se nenhuma, o nome da categoria
const TIPO = [
  [/BARBEARIA|BARBEIRO/, 'Barbearia'], [/MANICURE|UNHA/, 'Manicure'], [/ESTETICISTA/, 'Estética'], [/SALAO|CABELEIR|\bHAIR\b/, 'Salão de beleza'],
  [/DROGARIA/, 'Drogaria'], [/FARMACIA/, 'Farmácia'], [/SORVET/, 'Sorveteria'], [/LANCHODROMO/, 'Lanchódromo'], [/BURGER/, 'Hamburgueria'],
  [/PASTEL/, 'Pastelaria'], [/DOCES|SALGADOS/, 'Doces e salgados'], [/LANCH/, 'Lanchonete'], [/\bBAR\b|BOTECO/, 'Bar'], [/PIZZ/, 'Pizzaria'],
  [/CHURRASC/, 'Churrascaria'], [/RESTAURANTE|COMIDA/, 'Restaurante'], [/SUPERMERC/, 'Supermercado'], [/EMPORIO/, 'Empório'], [/MERCADO/, 'Mercado'],
  [/MERCEARIA|ARMAZEM|\bVENDA\b/, 'Mercearia'], [/CASA DO OVO/, 'Ovos'], [/PADARIA|PANIFIC/, 'Padaria'], [/CONFEITARIA/, 'Confeitaria'], [/ACOUGUE|CASA DE CARNE/, 'Açougue'],
  [/PEIX/, 'Peixaria'], [/HORTI|QUITANDA|VERDUR|SACOLAO/, 'Hortifrúti'], [/ADEGA/, 'Adega'], [/BEBIDA|DISTRIBUIDORA/, 'Bebidas'],
  [/AGROPEC|\bAGRO\b/, 'Agropecuária'], [/RACAO/, 'Rações'], [/VETERIN/, 'Veterinário'], [/PET/, 'Pet shop'], [/POSTO|COMBUST/, 'Posto de combustível'],
  [/BORRACHARIA/, 'Borracharia'], [/ELETRICA/, 'Auto elétrica'], [/AUTO PECAS/, 'Auto peças'], [/MOTO/, 'Oficina de motos'], [/FUNILARIA/, 'Funilaria'],
  [/OFICINA|MECANIC|CENTRO AUTOMOTIVO/, 'Oficina mecânica'], [/ESTETICA AUTOMOTIVA|LAVA|LAVAGEM/, 'Lava-rápido'], [/BICICL/, 'Bicicletaria'],
  [/BRECHO/, 'Brechó'], [/CALCAD/, 'Calçados'], [/ROUPA|MODA|CONFEC/, 'Loja de roupas'], [/CELULAR|\bCELL\b/, 'Celulares'], [/ASSISTENCIA TECNICA/, 'Assistência técnica'],
  [/SOM E ACESS/, 'Som e acessórios'], [/INFORMATIC|ELETRONIC/, 'Informática'], [/PERFUM/, 'Perfumaria'], [/COSMET/, 'Cosméticos'], [/XEROX/, 'Xerox'],
  [/PAPELAR|LIVRARIA/, 'Papelaria'], [/VIDRACARIA/, 'Vidraçaria'], [/SERRALHERIA/, 'Serralheria'], [/MARCENARIA/, 'Marcenaria'], [/TINTAS/, 'Tintas'],
  [/TELHAS/, 'Telhas'], [/PARAFUSO/, 'Parafusos e ferragens'], [/MADEIREIRA/, 'Madeireira'], [/CONSTRU|MATERIAIS/, 'Material de construção'],
];
const slug = s => normal(s).toLowerCase().replace(/ /g, '-');

(async () => {
  const lugares = JSON.parse(fs.readFileSync(arqLugares, 'utf8'));
  const ids = new Set(lugares.map(l => l.id));
  const mesmoPonto = e => lugares.some(l => Math.abs(l.lat - e.lat) < 1e-6 && Math.abs(l.lng - e.lng) < 1e-6);
  const novos = [], fora = { semCategoria: 0, jaCadastrado: 0, naoComercio: 0 };
  for (const e of (await enderecosDaCidade(cidade)).filter(x => x.estab && x.descricao)) {
    if (FORA.test(e.descricao) || /^(Fazenda|Sitio|Estancia|Chacara|Rancho)\b/i.test(e.logradouro)) { fora.naoComercio++; continue; }   // zona rural: oficina/deposito de fazenda nao e' comercio aberto
    const cat = (SUGESTAO.find(([, re]) => re.test(e.descricao)) || [])[0];
    if (!cat || cat.startsWith('(')) { fora.semCategoria++; continue; }
    if (mesmoPonto(e)) { fora.jaCadastrado++; continue; }
    const tipo = (TIPO.find(([re]) => re.test(e.descricao)) || [, categorias.find(c => c.id === cat).nome])[1];
    const base = 'ibge-' + slug(e.logradouro) + '-' + (e.numero || 'sn') + '-' + slug(tipo);
    let id = base;
    for (let n = 2; ids.has(id); n++) id = base + '-' + n;   // mesmo tipo no mesmo endereco
    ids.add(id);
    novos.push({ id, nome: tipo, generico: true, categoria: cat, lat: e.lat, lng: e.lng, endereco: e.logradouro + ', ' + (e.numero || 'S/N') + (e.localidade ? ' - ' + e.localidade : ''), horario: null, entrega: null, telefone: null, whatsapp: null, palavras: [], fonte: 'ibge-cnefe', fonteUrl: FONTE_URL, conferido: null });
  }
  const porCat = {};
  for (const n of novos) porCat[n.categoria] = (porCat[n.categoria] || 0) + 1;
  console.log(novos.length + ' lugares novos: ' + Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', '));
  console.log('de fora: ' + fora.semCategoria + ' sem tipo de comércio reconhecido (podem ser nome de pessoa), ' + fora.jaCadastrado + ' já cadastrados, ' + fora.naoComercio + ' que não são comércio');
  if (!GRAVAR) { console.log('exemplos: ' + novos.slice(0, 6).map(n => n.nome + ' (' + n.endereco + ')').join('; ') + '\n(nada gravado; use --gravar)'); return; }
  const linha = l => '  ' + JSON.stringify(l).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/^\{/, '{ ').replace(/\}$/, ' }');
  fs.writeFileSync(arqLugares, '[\n' + lugares.concat(novos).map(linha).join(',\n') + '\n]\n');
  console.log('gravado em ' + path.relative(RAIZ, arqLugares) + ': ' + (lugares.length + novos.length) + ' lugares');
})().catch(e => { console.error('ERRO: ' + e.message); process.exitCode = 1; });
