// Leitor da parte simples do formato de horario do OpenStreetMap (opening_hours) e calculo de "aberto agora".
// Aceita: "24/7"; regras separadas por ";" no formato "DIAS HORAS", "DIAS off" ou so' "HORAS" (todos os dias).
//   DIAS: Mo Tu We Th Fr Sa Su, intervalos (Mo-Fr) e listas (Mo,We,Fr). HORAS: 08:00-12:00,14:00-18:00;
//   fim menor que o inicio ou acima de 24:00 = passa da meia-noite (18:00-02:00 ou 18:00-26:00).
// Regra posterior substitui as anteriores nos dias que ela cita (como no OSM). Regras de feriado (PH ...) sao ignoradas. O resto do formato: nao suportado -> null.
(function (raiz) {
  const DIAS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];           // indice = Date.getDay()
  const NOMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const min = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t); return m ? +m[1] * 60 + +m[2] : NaN; };
  const hhmm = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

  function dias(txt) {
    const out = new Set();
    for (const parte of txt.split(',')) {
      const [a, b] = parte.split('-'), ia = DIAS.indexOf(a), ib = b === undefined ? ia : DIAS.indexOf(b);
      if (ia < 0 || ib < 0) return null;
      for (let i = ia; ; i = (i + 1) % 7) { out.add(i); if (i === ib) break; }
    }
    return out;
  }
  function faixas(txt) {
    const out = [];
    for (const f of txt.split(',')) {
      const [a, b] = f.split('-'), ini = min(a), fim0 = min(b);
      if (isNaN(ini) || isNaN(fim0) || ini >= 1440 || fim0 > 2880) return null;
      out.push([ini, fim0 <= ini ? fim0 + 1440 : fim0]);
    }
    return out;
  }
  // -> semana: 7 listas de [inicio, fim] em minutos (fim pode passar de 1440), ou null se nao entender
  function ler(txt) {
    if (!txt || typeof txt !== 'string') return null;
    txt = txt.trim();
    if (txt === '24/7') return Array.from({ length: 7 }, () => [[0, 1440]]);
    const semana = Array.from({ length: 7 }, () => []);
    for (const regra of txt.split(';').map(r => r.trim()).filter(Boolean)) {
      if (/^PH\b/.test(regra)) continue;                              // feriados: ignorados (sem calendario de feriados)
      const m = /^(?:([A-Za-z,\-]+)\s+)?(off|closed|[\d:,\-]+)$/.exec(regra);
      if (!m) return null;
      const ds = m[1] ? dias(m[1]) : new Set([0, 1, 2, 3, 4, 5, 6]);
      if (!ds) return null;
      const fs = /^(off|closed)$/.test(m[2]) ? [] : faixas(m[2]);
      if (!fs) return null;
      for (const d of ds) semana[d] = fs.map(f => f.slice());
    }
    return semana;
  }
  // -> { aberto: true|false|null, texto }
  function estado(txt, agora = new Date()) {
    const semana = ler(txt);
    if (!semana) return { aberto: null, texto: txt ? 'Horário: ' + txt : 'Horário não informado' };
    if (semana.every(d => d.length === 1 && d[0][0] === 0 && d[0][1] >= 1440)) return { aberto: true, texto: 'Aberto 24 horas' };
    const hoje = agora.getDay(), m = agora.getHours() * 60 + agora.getMinutes();
    // aberto agora: faixa de hoje, ou faixa de ontem que passou da meia-noite
    const candidatas = [...semana[hoje].map(f => [f[0], f[1]]), ...semana[(hoje + 6) % 7].map(f => [f[0] - 1440, f[1] - 1440])];
    const atual = candidatas.filter(f => m >= f[0] && m < f[1]).sort((a, b) => b[1] - a[1])[0];
    if (atual) return { aberto: true, texto: 'Aberto · fecha às ' + hhmm(atual[1]) };
    // proxima abertura nos proximos 7 dias
    for (let k = 0; k <= 7; k++) {
      const d = (hoje + k) % 7, prox = semana[d].map(f => f[0]).filter(i => k > 0 || i > m).sort((a, b) => a - b)[0];
      if (prox !== undefined) return { aberto: false, texto: 'Fechado · abre ' + (k === 0 ? 'hoje' : k === 1 ? 'amanhã' : NOMES[d]) + ' às ' + hhmm(prox) };
    }
    return { aberto: false, texto: 'Fechado' };
  }
  // texto curto por dia para o detalhe do lugar
  function resumo(txt) {
    const semana = ler(txt);
    if (!semana) return null;
    return [1, 2, 3, 4, 5, 6, 0].map(d => ({ dia: NOMES[d], faixas: semana[d].length ? semana[d].map(f => hhmm(f[0]) + '–' + (f[1] === 1440 ? '24:00' : hhmm(f[1]))).join(', ') : 'fechado' }));
  }
  const api = { ler, estado, resumo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Horario = api;
})(this);
