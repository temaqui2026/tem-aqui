// Botoes das categorias (filtro) e a ordem deles, que o usuario arruma arrastando no modo "Organizar".
// A ordem fica guardada so' no aparelho. Categorias novas (que nao estavam na ordem salva) entram no fim.
const CHAVE_ORDEM = 'temAqui.ordemCategorias';
let organizando = false;

function ordemCategorias() {
  let salva = [];
  try { salva = JSON.parse(localStorage.getItem(CHAVE_ORDEM) || '[]'); } catch { }
  const porId = DADOS.porCategoria, vistas = new Set();
  const lista = salva.filter(id => porId[id] && !vistas.has(id) && vistas.add(id)).map(id => porId[id]);
  return lista.concat(DADOS.categorias.filter(c => !vistas.has(c.id)));
}

function salvarOrdem() {
  const ids = [...document.querySelectorAll('#categorias [data-cat]')].map(b => b.dataset.cat);
  try { localStorage.setItem(CHAVE_ORDEM, JSON.stringify(ids)); } catch { }
}

// todas as categorias aparecem; a quantidade de lugares de cada uma vai no final do botao
function montarCategorias() {
  const qtd = {};
  for (const l of DADOS.lugares) qtd[l.categoria] = (qtd[l.categoria] || 0) + 1;
  document.getElementById('categorias').innerHTML = ordemCategorias().map(c =>
    '<button type="button" class="chip cat' + (qtd[c.id] ? '' : ' vazia') + '" data-cat="' + esc(c.id) + '" aria-pressed="' + (FILTRO.categoria === c.id) + '">' +
    esc(c.icone) + ' ' + esc(c.nome) + ' <span class="qtd">' + (qtd[c.id] || 0) + '</span></button>').join('');
}

function alternarOrganizar(ligar) {
  organizando = ligar;
  // no modo Organizar a barra mostra so' as categorias (os outros filtros somem), para sobrar espaco para arrastar
  document.getElementById('categorias').classList.toggle('organizando', ligar);
  document.querySelector('.filtros').classList.toggle('organizando', ligar);
  document.getElementById('dicaOrganizar').hidden = !ligar;
  if (!ligar) salvarOrdem();
}

// arrastar com mouse ou dedo (Pointer Events); so' no modo Organizar, para nao atrapalhar a rolagem da barra
function ligarArrastar(div) {
  let arrastando = null, rolagem = null;
  const parar = () => { if (!arrastando) return; arrastando.classList.remove('arrastando'); arrastando = null; clearInterval(rolagem); rolagem = null; };
  div.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-cat]');
    if (!organizando || !b) return;
    e.preventDefault();
    arrastando = b;
    b.classList.add('arrastando');
    try { b.setPointerCapture(e.pointerId); } catch { }
  });
  div.addEventListener('pointermove', e => {
    if (!arrastando) return;
    e.preventDefault();
    // rola a barra quando o dedo chega perto da borda
    const caixa = div.parentElement.getBoundingClientRect();
    clearInterval(rolagem); rolagem = null;
    const passo = e.clientX < caixa.left + 40 ? -12 : e.clientX > caixa.right - 40 ? 12 : 0;
    if (passo) rolagem = setInterval(() => { div.parentElement.scrollLeft += passo; }, 30);
    // coloca o botao arrastado antes ou depois do botao que esta' embaixo do dedo
    const alvo = [...div.querySelectorAll('[data-cat]')].find(x => { const r = x.getBoundingClientRect(); return x !== arrastando && e.clientX >= r.left && e.clientX <= r.right; });
    if (!alvo) return;
    const r = alvo.getBoundingClientRect();
    const antesDe = e.clientX < r.left + r.width / 2 ? alvo : alvo.nextSibling;
    if (antesDe === arrastando || antesDe === arrastando.nextSibling) return;   // ja' esta' nesse lugar
    div.insertBefore(arrastando, antesDe);
    // mover o botao no HTML solta a "captura" do dedo/mouse; pega de novo para continuar recebendo o movimento
    try { arrastando.setPointerCapture(e.pointerId); } catch { }
  });
  div.addEventListener('pointerup', parar);
  div.addEventListener('pointercancel', parar);
}

function ligarCategorias() {
  const div = document.getElementById('categorias');
  div.addEventListener('click', e => {
    const b = e.target.closest('[data-cat]');
    if (!b || organizando) return;
    FILTRO.categoria = FILTRO.categoria === b.dataset.cat ? null : b.dataset.cat;
    div.querySelectorAll('[data-cat]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.cat === FILTRO.categoria)));
    atualizar();
  });
  ligarArrastar(div);
  document.getElementById('organizar').addEventListener('click', () => { alternarOrganizar(true); document.querySelector('.filtros').scrollLeft = 0; });
  document.getElementById('prontoOrganizar').addEventListener('click', () => alternarOrganizar(false));
  document.getElementById('ordemPadrao').addEventListener('click', () => {
    try { localStorage.removeItem(CHAVE_ORDEM); } catch { }
    montarCategorias();
  });
}
