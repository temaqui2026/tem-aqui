// Lista de resultados e o resumo de cada lugar (usado na lista e, mais curto, no balao do mapa)
// de onde vieram os dados de um lugar que nao foi conferido pessoalmente
const FONTE_TEXTO = { 'site-oficial': 'site oficial do lugar', 'rede-social-oficial': 'página oficial do lugar na rede social', cnes: 'cadastro oficial de saúde CNES', 'ibge-cnefe': 'cadastro de endereços do Censo 2022 do IBGE', osm: 'OpenStreetMap' };

// https://developers.google.com/maps/documentation/urls/get-started (busca recomendada: nome + endereco)
function textoBusca(lugar) {
  const c = DADOS.cidade || {};
  return [lugar.nome, lugar.endereco, [c.nome, c.uf].filter(Boolean).join(' - ')].filter(Boolean).join(', ');
}
function linkGoogleMaps(lugar) {
  return 'https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(textoBusca(lugar));
}
// rota: pela posicao; se a posicao e' aproximada, pelo nome e endereco (para nao levar ao ponto errado)
function linkComoChegar(lugar) {
  return 'https://www.google.com/maps/dir/?api=1&amp;destination=' + (lugar.posicaoAproximada ? encodeURIComponent(textoBusca(lugar)) : lugar.lat + ',' + lugar.lng);
}

function htmlResumo(lugar, estado, noMapa) {
  const cat = DADOS.porCategoria[lugar.categoria] || { nome: lugar.categoria, icone: '📍' };
  const tel = soNumeros(lugar.telefone), zap = soNumeros(lugar.whatsapp);
  const botoes = [
    tel && '<a class="botao" href="tel:' + tel + '">📞 Ligar</a>',
    zap && '<a class="botao zap" href="https://wa.me/55' + zap + '" target="_blank" rel="noopener">💬 WhatsApp</a>',
    /^https:\/\/(www\.)?instagram\.com\//.test(lugar.fonteUrl || '') && '<a class="botao" href="' + esc(lugar.fonteUrl) + '" target="_blank" rel="noopener">📷 Instagram</a>',
    '<a class="botao" href="' + linkComoChegar(lugar) + '" target="_blank" rel="noopener">🧭 Como chegar</a>',
    // so' um link de busca (Maps URLs oficial do Google): nada do Google e' copiado nem guardado aqui; horario, fotos e avaliacoes ficam la'
    '<a class="botao" href="' + linkGoogleMaps(lugar) + '" target="_blank" rel="noopener">🔎 Ver no Google Maps</a>'
  ].filter(Boolean).join('');
  const dias = Horario.resumo(lugar.horario);
  return '<div class="resumo-lugar">' +
    (noMapa ? '<strong class="nome">' + esc(lugar.nome) + '</strong>' : '') +
    '<div class="linha cat">' + esc(cat.icone) + ' ' + esc(cat.nome) + '</div>' +
    '<div class="linha estado ' + (estado.aberto === true ? 'aberto' : estado.aberto === false ? 'fechado' : 'sem') + '">' + esc(estado.texto) + '</div>' +
    (lugar.entrega === true ? '<div class="linha">🛵 Faz entrega</div>' : lugar.entrega === false ? '<div class="linha sutil">Não faz entrega</div>' : '') +
    (lugar.endereco ? '<div class="linha sutil">' + esc(lugar.endereco) + '</div>' : '') +
    (dias && !noMapa ? '<details class="dias"><summary>Horários da semana</summary><table>' + dias.map(d => '<tr><td>' + esc(d.dia) + '</td><td>' + esc(d.faixas) + '</td></tr>').join('') + '</table></details>' : '') +
    '<div class="botoes">' + botoes + '</div>' +
    (lugar.posicaoAproximada ? '<div class="linha sutil">📍 Posição no mapa aproximada</div>' : '') +
    (noMapa ? '' : lugar.fonte === 'exemplo' ? '<div class="linha exemplo">Lugar fictício de exemplo</div>'
      : lugar.fonte === 'cadastro' && lugar.conferido ? '<div class="linha exemplo">Conferido em ' + lugar.conferido.split('-').reverse().join('/') + '</div>'
      : FONTE_TEXTO[lugar.fonte] ? '<div class="linha exemplo">Dados de fonte pública (' + FONTE_TEXTO[lugar.fonte] + (lugar.fonteUrl ? ', <a href="' + esc(lugar.fonteUrl) + '" target="_blank" rel="noopener">ver fonte</a>' : '') + '), a confirmar</div>' : '') +
    '</div>';
}

function desenharLista(itens) {
  const ul = document.getElementById('lista');
  const genericos = DADOS.lugares.filter(l => l.generico === true).length;
  const total = DADOS.lugares.length - (FILTRO.mostrarGenericos ? 0 : genericos);
  const plural = n => n + (n === 1 ? ' lugar' : ' lugares');
  document.getElementById('contagem').textContent = (itens.length === total ? plural(total) : itens.length + ' de ' + plural(total)) + (genericos && !FILTRO.mostrarGenericos ? ' com nome' : '');
  const botaoGen = document.getElementById('alternarGenericos');
  botaoGen.hidden = !genericos;
  botaoGen.textContent = FILTRO.mostrarGenericos ? 'Esconder os ' + genericos + ' sem nome' : 'Mostrar também ' + genericos + ' sem nome';
  if (!itens.length) {
    ul.innerHTML = '<li class="vazio">Nada encontrado com essa busca e esses filtros.</li>';
    return;
  }
  ul.innerHTML = itens.map(({ lugar, estado, dist }) =>
    '<li class="item" data-id="' + esc(lugar.id) + '" tabindex="0">' +
      '<div class="titulo"><span class="nome">' + esc(lugar.nome) + '</span>' + (dist !== null && FILTRO.perto ? '<span class="dist">' + textoDistancia(dist) + '</span>' : '') + '</div>' +
      htmlResumo(lugar, estado, false) +
    '</li>').join('');
}

function destacarNaLista(id) {
  document.querySelectorAll('.item.destaque').forEach(e => e.classList.remove('destaque'));
  const li = document.querySelector('.item[data-id="' + CSS.escape(id) + '"]');
  if (li) { li.classList.add('destaque'); li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}
