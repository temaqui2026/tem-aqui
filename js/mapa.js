// Mapa (Leaflet + OpenStreetMap): um icone por lugar, na cor e com o emoji da categoria
let mapa, camadaLugares, camadaSimples, camadaAgrupada, marcadorEu;
const AGRUPAR_A_PARTIR = 60;   // com poucos lugares, cada um aparece com o seu pino; com muitos, os proximos viram um circulo com o numero
const marcadores = {};   // id do lugar -> marcador

function iniciarMapa(cidade) {
  mapa = L.map('mapa', { zoomControl: true }).setView(cidade.centro, cidade.zoom || 15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(mapa);
  // agrupamento (Leaflet.markercluster): de perto (zoom 18) aparecem todos
  camadaSimples = L.layerGroup();
  camadaAgrupada = L.markerClusterGroup ? L.markerClusterGroup({ maxClusterRadius: 45, disableClusteringAtZoom: 18, showCoverageOnHover: false, spiderfyOnMaxZoom: false }) : camadaSimples;
  camadaLugares = camadaSimples.addTo(mapa);
}

function irParaCidade(cidade) {
  mapa.setView(cidade.centro, cidade.zoom || 15);
  mapa.closePopup();
}

function iconeCategoria(cat, aberto) {
  return L.divIcon({
    className: 'pino' + (aberto === false ? ' fechado' : ''),
    html: '<span style="background:' + esc(cat.cor || '#555') + '"><i>' + esc(cat.icone || '📍') + '</i></span>',
    iconSize: [34, 34], iconAnchor: [17, 34], popupAnchor: [0, -30]
  });
}

// mostra so' os lugares da lista atual
function desenharMarcadores(itens) {
  camadaLugares.clearLayers();
  const usar = itens.length >= AGRUPAR_A_PARTIR ? camadaAgrupada : camadaSimples;
  if (usar !== camadaLugares) { mapa.removeLayer(camadaLugares); camadaLugares = usar.addTo(mapa); camadaLugares.clearLayers(); }
  for (const k in marcadores) delete marcadores[k];
  const novos = [];
  for (const { lugar, estado } of itens) {
    const cat = DADOS.porCategoria[lugar.categoria] || {};
    const m = L.marker([lugar.lat, lugar.lng], { icon: iconeCategoria(cat, estado.aberto), title: lugar.nome, alt: lugar.nome })
      .bindPopup(() => htmlResumo(lugar, estado, true), { maxWidth: 260, autoPanPaddingTopLeft: [10, 10], autoPanPaddingBottomRight: [10, 10] });
    m.on('click', () => destacarNaLista(lugar.id));
    novos.push(m);
    marcadores[lugar.id] = m;
  }
  if (camadaLugares.addLayers) camadaLugares.addLayers(novos); else novos.forEach(m => m.addTo(camadaLugares));
}

function focarLugar(id) {
  const m = marcadores[id];
  if (!m) return;
  mapa.setView(m.getLatLng(), Math.max(mapa.getZoom(), 18), { animate: false });   // zoom 18: sai do agrupamento; sem animacao, o balao calcula o espaco ja na posicao final
  m.openPopup();
}

function mostrarEu(lat, lng) {
  if (!marcadorEu) marcadorEu = L.circleMarker([lat, lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 }).addTo(mapa).bindTooltip('Você está aqui');
  else marcadorEu.setLatLng([lat, lng]);
}
