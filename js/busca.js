// Estado da busca e dos filtros, e o calculo da lista de resultados
// categorias: varias ao mesmo tempo (vazio = todas)
const FILTRO = { texto: '', categorias: new Set(), aberto: false, entrega: false, perto: false, eu: null };

// hora "agora": pode ser trocada para teste com ?agora=2026-12-28T10:00 no endereco
function agora() {
  const p = new URLSearchParams(location.search).get('agora');
  const d = p ? new Date(p) : new Date();
  return isNaN(d) ? new Date() : d;
}

function resultados() {
  const palavras = normalizar(FILTRO.texto).split(' ').filter(Boolean);
  const quando = agora();
  let itens = DADOS.lugares
    .filter(l => !FILTRO.categorias.size || FILTRO.categorias.has(l.categoria))
    .filter(l => palavras.every(p => l._busca.includes(p)))
    .filter(l => !FILTRO.entrega || l.entrega === true)
    .map(l => ({ lugar: l, estado: Horario.estado(l.horario, quando), dist: FILTRO.eu ? distancia(FILTRO.eu.lat, FILTRO.eu.lng, l.lat, l.lng) : null }))
    .filter(i => !FILTRO.aberto || i.estado.aberto === true);
  // ordem: perto de mim = por distancia; senao abertos primeiro e depois por nome
  itens.sort(FILTRO.perto && FILTRO.eu
    ? (a, b) => a.dist - b.dist
    : (a, b) => (b.estado.aberto === true) - (a.estado.aberto === true) || a.lugar.nome.localeCompare(b.lugar.nome, 'pt-BR'));
  return itens;
}
