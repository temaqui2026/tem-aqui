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
  desenharBarraFiltros(itens.length);
  document.getElementById('limparBusca').hidden = !FILTRO.texto;
}

// pede a localizacao ao navegador (so' funciona em HTTPS ou no proprio computador); nunca e' enviada a lugar nenhum
function pedirLocalizacao(idadeMaxima = 60000) {
  return new Promise(ok => {
    if (!navigator.geolocation) { aviso('Este navegador não informa a localização.'); return ok(false); }
    navigator.geolocation.getCurrentPosition(p => {
      FILTRO.eu = { lat: p.coords.latitude, lng: p.coords.longitude };
      mostrarEu(FILTRO.eu.lat, FILTRO.eu.lng);
      ok(true);
    }, () => { aviso('Não deu para saber onde você está (permissão negada ou GPS desligado).'); ok(false); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: idadeMaxima });
  });
}

(async function iniciar() {
  conferirVersao();   // em paralelo: se o servidor tiver versao mais nova, a pagina se atualiza sozinha
  try {
    await carregarBase();
    await carregarCidade(cidadeInicial().id);
  } catch (e) {
    if (await atualizarPagina('erro ao carregar os dados: ' + e.message)) return;   // pagina antiga do cache? tenta a nova uma vez
    document.getElementById('resumo').textContent = 'Erro ao carregar os dados: ' + e.message;
    return;
  }
  mostrarNomeCidade();
  iniciarMapa(DADOS.cidade);
  montarCategorias();
  ligarCategorias();
  ligarFiltros();
  document.getElementById('alternarGenericos').addEventListener('click', () => { FILTRO.mostrarGenericos = !FILTRO.mostrarGenericos; montarCategorias(); atualizar(); });
  ligarEscolhaCidade();

  const campo = document.getElementById('campoBusca');
  // tela estreita (celular): texto de exemplo mais curto para caber inteiro no campo de busca
  if (window.matchMedia('(max-width: 760px)').matches) campo.placeholder = 'Farmácia, pão, carne…';
  campo.addEventListener('input', () => { FILTRO.texto = campo.value; atualizar(); });
  document.getElementById('limparBusca').addEventListener('click', () => { campo.value = ''; FILTRO.texto = ''; atualizar(); campo.focus(); });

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
