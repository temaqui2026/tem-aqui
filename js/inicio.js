// Inicio da pagina: carrega os dados, liga busca, filtros, categorias e "perto de mim"
function aviso(texto, ms = 4000) {
  const el = document.getElementById('aviso');
  el.textContent = texto; el.hidden = false;
  clearTimeout(aviso.t); aviso.t = setTimeout(() => { el.hidden = true; }, ms);
}

function atualizar() {
  const itens = resultados();
  desenharLista(itens);
  desenharMarcadores(itens);
  document.getElementById('limparBusca').hidden = !FILTRO.texto;
}

function alternar(id, chave, depois) {
  const b = document.getElementById(id);
  b.addEventListener('click', async () => {
    const ligar = !FILTRO[chave];
    if (depois && ligar && !(await depois())) return;
    FILTRO[chave] = ligar;
    b.setAttribute('aria-pressed', String(ligar));
    atualizar();
  });
}

// pede a localizacao ao navegador (so' funciona em HTTPS ou no proprio computador); nunca e' enviada a lugar nenhum
function pedirLocalizacao() {
  return new Promise(ok => {
    if (!navigator.geolocation) { aviso('Este navegador não informa a localização.'); return ok(false); }
    navigator.geolocation.getCurrentPosition(p => {
      FILTRO.eu = { lat: p.coords.latitude, lng: p.coords.longitude };
      mostrarEu(FILTRO.eu.lat, FILTRO.eu.lng);
      ok(true);
    }, () => { aviso('Não deu para saber onde você está (permissão negada ou GPS desligado).'); ok(false); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  });
}

function montarCategorias() {
  const usadas = new Set(DADOS.lugares.map(l => l.categoria));
  const div = document.getElementById('categorias');
  div.innerHTML = DADOS.categorias.filter(c => usadas.has(c.id)).map(c =>
    '<button type="button" class="chip cat" data-cat="' + esc(c.id) + '" aria-pressed="false">' + esc(c.icone) + ' ' + esc(c.nome) + '</button>').join('');
  div.addEventListener('click', e => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    FILTRO.categoria = FILTRO.categoria === b.dataset.cat ? null : b.dataset.cat;
    div.querySelectorAll('[data-cat]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.cat === FILTRO.categoria)));
    atualizar();
  });
}

(async function iniciar() {
  try {
    await carregarDados();
  } catch (e) {
    document.getElementById('resumo').textContent = 'Erro ao carregar os dados: ' + e.message;
    return;
  }
  document.getElementById('nomeCidade').textContent = DADOS.cidade.nome + '/' + DADOS.cidade.uf;
  document.title = 'Tem Aqui? · ' + DADOS.cidade.nome;
  iniciarMapa(DADOS.cidade);
  montarCategorias();

  const campo = document.getElementById('campoBusca');
  campo.addEventListener('input', () => { FILTRO.texto = campo.value; atualizar(); });
  document.getElementById('limparBusca').addEventListener('click', () => { campo.value = ''; FILTRO.texto = ''; atualizar(); campo.focus(); });

  alternar('fAberto', 'aberto');
  alternar('fEntrega', 'entrega');
  alternar('fPerto', 'perto', pedirLocalizacao);

  document.getElementById('lista').addEventListener('click', e => {
    if (e.target.closest('a, summary, details')) return;
    const li = e.target.closest('.item');
    if (li) { destacarNaLista(li.dataset.id); focarLugar(li.dataset.id); }
  });
  document.getElementById('lista').addEventListener('keydown', e => {
    const li = e.target.closest('.item');
    if (li && e.key === 'Enter') { destacarNaLista(li.dataset.id); focarLugar(li.dataset.id); }
  });

  // a hora muda: recalcula "aberto agora" a cada minuto
  setInterval(atualizar, 60000);
  atualizar();
  window.temAquiPronto = true;   // usado pelo teste automatico
})();
