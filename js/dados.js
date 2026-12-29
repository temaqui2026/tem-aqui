// Carrega a cidade ativa, as categorias e os lugares (arquivos JSON do proprio site; caminhos relativos para funcionar no GitHub Pages)
const DADOS = { cidade: null, categorias: [], porCategoria: {}, lugares: [] };

async function lerJson(caminho) {
  const r = await fetch(caminho, { cache: 'no-cache' });
  if (!r.ok) throw new Error('Não consegui abrir ' + caminho + ' (' + r.status + ')');
  return r.json();
}

async function carregarDados() {
  const ativa = (await lerJson('cidade-ativa.json')).cidade;
  const pasta = 'cidades/' + ativa + '/';
  const [cidade, categorias, lugares] = await Promise.all([lerJson(pasta + 'cidade.json'), lerJson('categorias.json'), lerJson(pasta + 'lugares.json')]);
  DADOS.cidade = cidade;
  DADOS.categorias = categorias;
  DADOS.porCategoria = Object.fromEntries(categorias.map(c => [c.id, c]));
  // texto de busca de cada lugar: nome, categoria, palavras do lugar e da categoria, endereco
  DADOS.lugares = lugares.map(l => {
    const cat = DADOS.porCategoria[l.categoria] || { nome: l.categoria, palavras: [] };
    return { ...l, _busca: normalizar([l.nome, cat.nome, ...(cat.palavras || []), ...(l.palavras || []), l.endereco].join(' ')) };
  });
  return DADOS;
}
