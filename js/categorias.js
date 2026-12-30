// Grade de categorias do painel de filtros (varias ao mesmo tempo) e a ordem delas, que o usuario arruma arrastando no modo "Organizar".
// A ordem fica guardada so' no aparelho; as primeiras aparecem como atalho na barra. Categorias novas entram no fim.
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

// todas as categorias aparecem, com a quantidade de lugares de cada uma
function montarCategorias() {
  const qtd = {};
  for (const l of DADOS.lugares) if (FILTRO.mostrarGenericos || l.generico !== true) qtd[l.categoria] = (qtd[l.categoria] || 0) + 1;
  document.getElementById('categorias').innerHTML = ordemCategorias().map(c =>
    '<button type="button" class="cat' + (qtd[c.id] ? '' : ' vazia') + '" data-cat="' + esc(c.id) + '" aria-pressed="' + FILTRO.categorias.has(c.id) + '">' +
    '<span class="ic">' + esc(c.icone) + '</span><span class="nome">' + esc(c.nome) + '</span><span class="qtd">' + (qtd[c.id] || 0) + '</span></button>').join('');
}

function alternarOrganizar(ligar) {
  organizando = ligar;
  document.getElementById('categorias').classList.toggle('organizando', ligar);
  const b = document.getElementById('organizar');
  b.textContent = ligar ? '✔ Pronto' : '↔ Organizar';
  b.setAttribute('aria-pressed', String(ligar));
  document.getElementById('dicaOrganizar').hidden = !ligar;
  if (!ligar) { salvarOrdem(); atualizar(); }   // atalhos da barra seguem a ordem nova
}

// arrastar com mouse ou dedo (Pointer Events) na grade; so' no modo Organizar, para nao atrapalhar a rolagem do painel
function ligarArrastar(grade) {
  const caixaRolagem = document.getElementById('corpoCategorias');
  let arrastando = null, rolagem = null;
  const parar = () => { if (!arrastando) return; arrastando.classList.remove('arrastando'); arrastando = null; clearInterval(rolagem); rolagem = null; };
  grade.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-cat]');
    if (!organizando || !b) return;
    e.preventDefault();
    arrastando = b;
    b.classList.add('arrastando');
    try { b.setPointerCapture(e.pointerId); } catch { }
  });
  grade.addEventListener('pointermove', e => {
    if (!arrastando) return;
    e.preventDefault();
    // rola o painel quando o dedo chega perto da borda de cima ou de baixo
    const caixa = caixaRolagem.getBoundingClientRect();
    clearInterval(rolagem); rolagem = null;
    const passo = e.clientY < caixa.top + 40 ? -12 : e.clientY > caixa.bottom - 40 ? 12 : 0;
    if (passo) rolagem = setInterval(() => { caixaRolagem.scrollTop += passo; }, 30);
    // coloca a categoria arrastada antes ou depois da que esta' embaixo do dedo (a grade e' lida da esquerda para a direita)
    const alvo = [...grade.querySelectorAll('[data-cat]')].find(x => { const r = x.getBoundingClientRect(); return x !== arrastando && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
    if (!alvo) return;
    const r = alvo.getBoundingClientRect();
    const antesDe = e.clientX < r.left + r.width / 2 ? alvo : alvo.nextSibling;
    if (antesDe === arrastando || antesDe === arrastando.nextSibling) return;   // ja' esta' nesse lugar
    grade.insertBefore(arrastando, antesDe);
    // mover o botao no HTML solta a "captura" do dedo/mouse; pega de novo para continuar recebendo o movimento
    try { arrastando.setPointerCapture(e.pointerId); } catch { }
  });
  grade.addEventListener('pointerup', parar);
  grade.addEventListener('pointercancel', parar);
}

function ligarCategorias() {
  const grade = document.getElementById('categorias');
  grade.addEventListener('click', e => {
    const b = e.target.closest('[data-cat]');
    if (!b || organizando) return;
    alternarCategoria(b.dataset.cat);
  });
  ligarArrastar(grade);
  document.getElementById('organizar').addEventListener('click', () => alternarOrganizar(!organizando));
  document.getElementById('ordemPadrao').addEventListener('click', () => {
    try { localStorage.removeItem(CHAVE_ORDEM); } catch { }
    montarCategorias();
    atualizar();
  });
}
