// Filtros: botao "Filtros" na barra (abre o painel), filtros ligados com X (toque tira) e atalhos das primeiras categorias.
// No painel: "Aberto agora", "Faz entrega", "Perto de mim" com explicacao, e a grade de categorias (js/categorias.js).
const ATALHOS = 4;   // quantas das suas primeiras categorias aparecem como atalho na barra
const OPCOES = [
  { id: 'fAberto', chave: 'aberto', rotulo: '🟢 Aberto agora' },
  { id: 'fEntrega', chave: 'entrega', rotulo: '🛵 Faz entrega' },
  { id: 'fPerto', chave: 'perto', rotulo: '📍 Perto de mim' },
];

function abrirFiltros() {
  const dlg = document.getElementById('painelFiltros');
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
}
function fecharFiltros() {
  if (organizando) alternarOrganizar(false);
  const dlg = document.getElementById('painelFiltros');
  if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open');
}

async function ligarOpcao(chave, ligar) {
  if (chave === 'perto' && ligar && !(await pedirLocalizacao())) return;
  FILTRO[chave] = ligar;
  atualizar();
}

function alternarCategoria(id) {
  if (FILTRO.categorias.has(id)) FILTRO.categorias.delete(id); else FILTRO.categorias.add(id);
  atualizar();
}

function limparFiltros() {
  FILTRO.categorias.clear();
  for (const o of OPCOES) FILTRO[o.chave] = false;
  atualizar();
}

// barra da tela principal + estado dos botoes do painel (chamada a cada atualizar)
function desenharBarraFiltros(qtdResultados) {
  const ligados = OPCOES.filter(o => FILTRO[o.chave]);
  const cats = ordemCategorias();
  const escolhidas = cats.filter(c => FILTRO.categorias.has(c.id));
  const n = ligados.length + escolhidas.length;
  const qtd = document.getElementById('qtdFiltros');
  qtd.hidden = !n; qtd.textContent = n;
  document.getElementById('ativos').innerHTML =
    escolhidas.map(c => '<button type="button" class="chip ativo" data-tirar-cat="' + esc(c.id) + '" aria-label="Tirar filtro ' + esc(c.nome) + '">' + esc(c.icone) + ' ' + esc(c.nome) + ' <span class="x">✕</span></button>').join('') +
    ligados.map(o => '<button type="button" class="chip ativo" data-tirar-opcao="' + o.chave + '" aria-label="Tirar filtro ' + esc(o.rotulo.slice(3)) + '">' + esc(o.rotulo) + ' <span class="x">✕</span></button>').join('');
  document.getElementById('atalhos').innerHTML = cats.filter(c => !FILTRO.categorias.has(c.id)).slice(0, Math.max(0, ATALHOS - escolhidas.length)).map(c =>
    '<button type="button" class="chip atalho" data-atalho="' + esc(c.id) + '">' + esc(c.icone) + ' ' + esc(c.nome) + '</button>').join('');
  // painel
  for (const o of OPCOES) document.getElementById(o.id).setAttribute('aria-checked', String(!!FILTRO[o.chave]));
  document.querySelectorAll('#categorias [data-cat]').forEach(b => b.setAttribute('aria-pressed', String(FILTRO.categorias.has(b.dataset.cat))));
  document.getElementById('verLugares').textContent = 'Ver ' + qtdResultados + (qtdResultados === 1 ? ' lugar' : ' lugares');
  document.getElementById('limparFiltros').disabled = !n;
}

function ligarFiltros() {
  document.getElementById('abrirFiltros').addEventListener('click', abrirFiltros);
  document.getElementById('fecharFiltros').addEventListener('click', fecharFiltros);
  document.getElementById('verLugares').addEventListener('click', fecharFiltros);
  document.getElementById('limparFiltros').addEventListener('click', limparFiltros);
  for (const o of OPCOES) document.getElementById(o.id).addEventListener('click', () => ligarOpcao(o.chave, !FILTRO[o.chave]));
  document.querySelector('.filtros').addEventListener('click', e => {
    const tirarCat = e.target.closest('[data-tirar-cat]'), tirarOpcao = e.target.closest('[data-tirar-opcao]'), atalho = e.target.closest('[data-atalho]');
    if (tirarCat) alternarCategoria(tirarCat.dataset.tirarCat);
    else if (tirarOpcao) ligarOpcao(tirarOpcao.dataset.tirarOpcao, false);
    else if (atalho) alternarCategoria(atalho.dataset.atalho);
  });
}
