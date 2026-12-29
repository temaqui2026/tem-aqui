// Topo no estilo de loja online: "☰ Categorias ▾" e "⚙ Filtrar ▾" abrem paineis; atalhos (links de texto) das primeiras categorias;
// linha "Filtrando por:" so' aparece quando ha' filtro ligado, cada um com ✕ para tirar.
const ATALHOS = 4;   // quantas das suas primeiras categorias aparecem como atalho no topo
const OPCOES = [
  { id: 'fAberto', chave: 'aberto', rotulo: '🟢 Aberto agora' },
  { id: 'fEntrega', chave: 'entrega', rotulo: '🛵 Faz entrega' },
  { id: 'fPerto', chave: 'perto', rotulo: '📍 Perto de mim' },
];

function abrirPainel(id) {
  const dlg = document.getElementById(id);
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
}
function fecharPainel(id) {
  if (id === 'painelCategorias' && organizando) alternarOrganizar(false);
  const dlg = document.getElementById(id);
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

function limparCategorias() { FILTRO.categorias.clear(); atualizar(); }
function limparOpcoes() { for (const o of OPCOES) FILTRO[o.chave] = false; atualizar(); }

// topo + linha "Filtrando por" + estado dos paineis (chamada a cada atualizar)
function desenharBarraFiltros(qtdResultados) {
  const ligados = OPCOES.filter(o => FILTRO[o.chave]);
  const cats = ordemCategorias();
  const escolhidas = cats.filter(c => FILTRO.categorias.has(c.id));
  const contador = (id, n) => { const el = document.getElementById(id); el.hidden = !n; el.textContent = n; };
  contador('qtdCategorias', escolhidas.length);
  contador('qtdFiltrar', ligados.length);
  document.getElementById('atalhos').innerHTML = cats.slice(0, ATALHOS).map(c =>
    '<button type="button" class="atalho" data-atalho="' + esc(c.id) + '" aria-pressed="' + FILTRO.categorias.has(c.id) + '">' + esc(c.nome) + '</button>').join('');
  document.getElementById('filtrando').hidden = !(escolhidas.length + ligados.length);
  document.getElementById('ativos').innerHTML =
    escolhidas.map(c => '<button type="button" class="chip ativo" data-tirar-cat="' + esc(c.id) + '" aria-label="Tirar ' + esc(c.nome) + '">' + esc(c.icone) + ' ' + esc(c.nome) + ' <span class="x">✕</span></button>').join('') +
    ligados.map(o => '<button type="button" class="chip ativo" data-tirar-opcao="' + o.chave + '" aria-label="Tirar ' + esc(o.rotulo.slice(3)) + '">' + esc(o.rotulo) + ' <span class="x">✕</span></button>').join('');
  // paineis
  for (const o of OPCOES) document.getElementById(o.id).setAttribute('aria-checked', String(!!FILTRO[o.chave]));
  document.getElementById('ordenar').value = FILTRO.perto ? 'perto' : FILTRO.ordem;
  document.querySelectorAll('#categorias [data-cat]').forEach(b => b.setAttribute('aria-pressed', String(FILTRO.categorias.has(b.dataset.cat))));
  const ver = 'Ver ' + qtdResultados + (qtdResultados === 1 ? ' lugar' : ' lugares');
  document.querySelectorAll('.botao-ver').forEach(b => { b.textContent = ver; });
  document.getElementById('limparCategorias').disabled = !escolhidas.length;
  document.getElementById('limparFiltrar').disabled = !ligados.length;
}

function ligarFiltros() {
  document.getElementById('abrirCategorias').addEventListener('click', () => abrirPainel('painelCategorias'));
  document.getElementById('abrirFiltrar').addEventListener('click', () => abrirPainel('painelFiltrar'));
  document.querySelectorAll('[data-fechar]').forEach(b => b.addEventListener('click', () => fecharPainel(b.dataset.fechar)));
  document.getElementById('limparCategorias').addEventListener('click', limparCategorias);
  document.getElementById('limparFiltrar').addEventListener('click', limparOpcoes);
  document.getElementById('limparTudo').addEventListener('click', () => { FILTRO.categorias.clear(); limparOpcoes(); });
  for (const o of OPCOES) document.getElementById(o.id).addEventListener('click', () => ligarOpcao(o.chave, !FILTRO[o.chave]));
  document.getElementById('atalhos').addEventListener('click', e => { const a = e.target.closest('[data-atalho]'); if (a) alternarCategoria(a.dataset.atalho); });
  // ordem da lista: 'Mais perto de mim' e' o mesmo que ligar o Perto de mim; as outras ficam guardadas no aparelho
  document.getElementById('ordenar').addEventListener('change', async e => {
    const v = e.target.value;
    if (v === 'perto') { await ligarOpcao('perto', true); atualizar(); return; }   // se a localizacao falhar, volta a ordem anterior
    FILTRO.ordem = v;
    try { localStorage.setItem(CHAVE_ORDEM_LISTA, v); } catch { }
    if (FILTRO.perto) ligarOpcao('perto', false); else atualizar();
  });
  document.getElementById('ativos').addEventListener('click', e => {
    const cat = e.target.closest('[data-tirar-cat]'), opcao = e.target.closest('[data-tirar-opcao]');
    if (cat) alternarCategoria(cat.dataset.tirarCat);
    else if (opcao) ligarOpcao(opcao.dataset.tirarOpcao, false);
  });
}
