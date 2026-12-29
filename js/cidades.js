// Escolha da cidade: "usar minha localizacao" (cidade cadastrada mais proxima, calculada no proprio aparelho),
// lista das cidades cadastradas e campo para digitar. A localizacao nunca e' enviada a lugar nenhum.
const RAIO_CIDADE_KM = 30;   // ate esta distancia do centro, a cidade conta como "perto"

const nomeCompleto = c => c.nome + '/' + c.uf;

function abrirEscolhaCidade() {
  const dlg = document.getElementById('escolhaCidade');
  const campo = document.getElementById('campoCidade');
  campo.value = '';
  document.getElementById('msgCidade').textContent = '';
  desenharListaCidades('');
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  campo.focus();
}

function fecharEscolhaCidade() {
  const dlg = document.getElementById('escolhaCidade');
  if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open');
}

function desenharListaCidades(texto) {
  const t = normalizar(texto);
  const achadas = DADOS.cidades.filter(c => !t || normalizar(nomeCompleto(c)).includes(t)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const ul = document.getElementById('listaCidades');
  ul.innerHTML = achadas.map(c => '<li><button type="button" data-cidade="' + esc(c.id) + '"' + (DADOS.cidade && c.id === DADOS.cidade.id ? ' aria-current="true"' : '') + '>' + esc(nomeCompleto(c)) + '</button></li>').join('');
  document.getElementById('msgCidade').textContent = texto.trim() && !achadas.length
    ? 'Ainda não há lugares cadastrados em "' + texto.trim() + '". Cidades cadastradas: ' + DADOS.cidades.map(nomeCompleto).join(', ') + '.'
    : '';
}

// cidade cadastrada mais proxima de um ponto
function cidadeMaisProxima(lat, lng) {
  return DADOS.cidades.map(c => ({ c, km: distancia(lat, lng, c.centro[0], c.centro[1]) / 1000 })).sort((a, b) => a.km - b.km)[0];
}

async function usarMinhaLocalizacao() {
  const msg = document.getElementById('msgCidade');
  msg.textContent = 'Procurando sua localização…';
  // posicao nova (nao a guardada pelo navegador), para achar a cidade certa
  if (!(await pedirLocalizacao(0))) { msg.textContent = 'Não deu para saber onde você está. Escolha ou digite a cidade.'; return; }
  const perto = cidadeMaisProxima(FILTRO.eu.lat, FILTRO.eu.lng);
  if (perto && perto.km <= RAIO_CIDADE_KM) { fecharEscolhaCidade(); await trocarCidade(perto.c.id); aviso('Cidade pela sua localização: ' + nomeCompleto(perto.c)); return; }
  msg.textContent = 'Nenhuma cidade cadastrada perto de você' + (perto ? ' (a mais próxima é ' + nomeCompleto(perto.c) + ', a ' + Math.round(perto.km) + ' km)' : '') + '. Escolha ou digite a cidade.';
}

async function trocarCidade(id) {
  const cidade = await carregarCidade(id);
  mostrarNomeCidade();
  FILTRO.categorias.clear();
  irParaCidade(cidade);
  montarCategorias();
  atualizar();
}

function mostrarNomeCidade() {
  document.getElementById('nomeCidade').textContent = nomeCompleto(DADOS.cidade) + ' ▾';
  document.title = 'Tem Aqui? · ' + DADOS.cidade.nome;
}

function ligarEscolhaCidade() {
  document.getElementById('nomeCidade').addEventListener('click', abrirEscolhaCidade);
  document.getElementById('campoCidade').addEventListener('input', e => desenharListaCidades(e.target.value));
  document.getElementById('campoCidade').addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const primeira = document.querySelector('#listaCidades [data-cidade]');
    if (primeira) primeira.click();
  });
  document.getElementById('listaCidades').addEventListener('click', async e => {
    const b = e.target.closest('[data-cidade]');
    if (!b) return;
    fecharEscolhaCidade();
    await trocarCidade(b.dataset.cidade);
  });
  document.getElementById('usarLocalizacao').addEventListener('click', usarMinhaLocalizacao);
  document.getElementById('fecharCidade').addEventListener('click', fecharEscolhaCidade);
}
