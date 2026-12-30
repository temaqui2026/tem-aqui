// Estado da busca e dos filtros, e o calculo da lista de resultados
// categorias: varias ao mesmo tempo (vazio = todas)
// ordem da lista: 'abertos' (abertos primeiro, depois A-Z), 'nome' (A-Z) ou 'perto' (= filtro Perto de mim ligado)
const CHAVE_ORDEM_LISTA = 'temAqui.ordemLista';
// mostrarGenericos: por padrao so' aparecem os lugares com nome de verdade; os genericos do IBGE ("Bar", "Oficina mecanica"...) so' se o usuario pedir
const FILTRO = { mostrarGenericos: false, texto: '', categorias: new Set(), aberto: false, entrega: false, perto: false, eu: null, ordem: (() => { try { return localStorage.getItem(CHAVE_ORDEM_LISTA) === 'nome' ? 'nome' : 'abertos'; } catch { return 'abertos'; } })() };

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
    .filter(l => FILTRO.mostrarGenericos || l.generico !== true)
    .filter(l => !FILTRO.categorias.size || FILTRO.categorias.has(l.categoria))
    .filter(l => palavras.every(p => l._busca.includes(p)))
    .filter(l => !FILTRO.entrega || l.entrega === true)
    .map(l => ({ lugar: l, estado: Horario.estado(l.horario, quando), dist: FILTRO.eu ? distancia(FILTRO.eu.lat, FILTRO.eu.lng, l.lat, l.lng) : null }))
    .filter(i => !FILTRO.aberto || i.estado.aberto === true);
  // ordem: perto de mim = por distancia; 'nome' = A-Z; 'abertos' = abertos primeiro e depois A-Z
  // lugares com nome de verdade antes dos genericos ("Bar", "Oficina mecanica"... vindos do IBGE, ainda sem nome)
  const porNome = (a, b) => (a.lugar.generico === true) - (b.lugar.generico === true) || a.lugar.nome.localeCompare(b.lugar.nome, 'pt-BR');
  itens.sort(FILTRO.perto && FILTRO.eu ? (a, b) => a.dist - b.dist
    : FILTRO.ordem === 'nome' ? porNome
    : (a, b) => (b.estado.aberto === true) - (a.estado.aberto === true) || porNome(a, b));
  return itens;
}
