// Carrega a lista de cidades, as categorias e os lugares da cidade escolhida (arquivos JSON do proprio site; caminhos relativos para funcionar no GitHub Pages)
const DADOS = { cidades: [], padrao: null, cidade: null, categorias: [], porCategoria: {}, lugares: [] };
const CHAVE_CIDADE = 'temAqui.cidade';   // ultima cidade escolhida, guardada so' no aparelho

async function lerJson(caminho) {
  const r = await fetch(caminho, { cache: 'no-cache' });
  if (!r.ok) throw new Error('Não consegui abrir ' + caminho + ' (' + r.status + ')');
  return r.json();
}

// cidades.json: { padrao, cidades: [id, ...] }; cada cidade tem cidades/<id>/cidade.json
async function carregarBase() {
  const [lista, categorias] = await Promise.all([lerJson('cidades.json'), lerJson('categorias.json')]);
  DADOS.padrao = lista.padrao;
  DADOS.cidades = await Promise.all(lista.cidades.map(async id => ({ id, ...(await lerJson('cidades/' + id + '/cidade.json')) })));
  DADOS.categorias = categorias;
  DADOS.porCategoria = Object.fromEntries(categorias.map(c => [c.id, c]));
}

// cidade para abrir: a ultima escolhida neste aparelho (se ainda existir) ou a padrao
function cidadeInicial() {
  let salva = null;
  try { salva = localStorage.getItem(CHAVE_CIDADE); } catch { }
  return DADOS.cidades.find(c => c.id === salva) || DADOS.cidades.find(c => c.id === DADOS.padrao) || DADOS.cidades[0];
}

async function carregarCidade(id) {
  const cidade = DADOS.cidades.find(c => c.id === id);
  if (!cidade) throw new Error('Cidade não cadastrada: ' + id);
  const lugares = await lerJson('cidades/' + id + '/lugares.json');
  DADOS.cidade = cidade;
  // texto de busca de cada lugar: nome, categoria, palavras do lugar e da categoria, endereco
  DADOS.lugares = lugares.map(l => {
    const cat = DADOS.porCategoria[l.categoria] || { nome: l.categoria, palavras: [] };
    return { ...l, _busca: normalizar([l.nome, cat.nome, ...(cat.palavras || []), ...(l.palavras || []), l.endereco].join(' ')) };
  });
  try { localStorage.setItem(CHAVE_CIDADE, id); } catch { }
  return cidade;
}
