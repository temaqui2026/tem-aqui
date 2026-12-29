// Testes do leitor de horario: node ferramentas/testar-horario.js
const { estado, ler, resumo } = require('../js/horario.js');
// 2026-12-28 e' uma segunda-feira
const em = (dia, hora) => { const [h, m] = hora.split(":").map(Number); return new Date(2026, 11, 27 + dia, h, m); }; // dia 0 = domingo 27/12/2026
const casos = [
  ['24/7', em(3, '03:00'), true, 'Aberto 24 horas'],
  ['Mo-Fr 08:00-20:00; Sa 08:00-14:00; Su 08:00-12:00', em(1, '10:00'), true, 'Aberto · fecha às 20:00'],
  ['Mo-Fr 08:00-20:00; Sa 08:00-14:00; Su 08:00-12:00', em(1, '20:00'), false, 'Fechado · abre amanhã às 08:00'],
  ['Mo-Fr 08:00-20:00; Sa 08:00-14:00; Su 08:00-12:00', em(6, '15:00'), false, 'Fechado · abre amanhã às 08:00'],
  ['Mo-Fr 08:00-20:00; Sa 08:00-14:00; Su 08:00-12:00', em(1, '07:59'), false, 'Fechado · abre hoje às 08:00'],
  ['Tu-Sa 07:00-12:00,14:00-18:00; Su 07:00-12:00; Mo off', em(2, '13:00'), false, 'Fechado · abre hoje às 14:00'],
  ['Tu-Sa 07:00-12:00,14:00-18:00; Su 07:00-12:00; Mo off', em(2, '15:30'), true, 'Aberto · fecha às 18:00'],
  ['Tu-Sa 07:00-12:00,14:00-18:00; Su 07:00-12:00; Mo off', em(1, '10:00'), false, 'Fechado · abre amanhã às 07:00'],
  ['Tu-Sa 07:00-12:00,14:00-18:00; Su 07:00-12:00; Mo off', em(0, '13:00'), false, 'Fechado · abre terça às 07:00'],
  ['We-Th 18:00-23:00; Fr-Sa 18:00-02:00; Su 18:00-23:00', em(6, '01:30'), true, 'Aberto · fecha às 02:00'],  // sabado 01:30 = ainda a noite de sexta
  ['We-Th 18:00-23:00; Fr-Sa 18:00-02:00; Su 18:00-23:00', em(0, '01:00'), true, 'Aberto · fecha às 02:00'],  // domingo 01:00 = noite de sabado
  ['We-Th 18:00-23:00; Fr-Sa 18:00-02:00; Su 18:00-23:00', em(1, '01:00'), false, 'Fechado · abre quarta às 18:00'], // domingo fecha 23:00
  ['Fr 22:00-26:00', em(6, '01:00'), true, 'Aberto · fecha às 02:00'],
  ['Mo-Sa 07:30-19:30; Su off', em(0, '10:00'), false, 'Fechado · abre amanhã às 07:30'],
  ['08:00-18:00', em(0, '12:00'), true, 'Aberto · fecha às 18:00'],
  ['Mo-Su 06:00-20:00', em(3, '05:00'), false, 'Fechado · abre hoje às 06:00'],
  ['Sa-Mo 09:00-12:00', em(0, '10:00'), true, 'Aberto · fecha às 12:00'],  // intervalo que da' a volta na semana
  ['Mo-Fr 08:00-18:00; PH off', em(1, '10:00'), true, 'Aberto · fecha às 18:00'], // regra de feriado ignorada
  ['Mo-Fr 08:00-18:00; Sa,PH 08:00-12:00', em(1, '10:00'), null, 'Horário: Mo-Fr 08:00-18:00; Sa,PH 08:00-12:00'], // feriado junto com dia: nao suportado
  ['de segunda a sexta', em(1, '10:00'), null, 'Horário: de segunda a sexta'],
  [null, em(1, '10:00'), null, 'Horário não informado'],
  ['Mo-Fr 25:00-26:00', em(1, '10:00'), null, 'Horário: Mo-Fr 25:00-26:00'],
];
let falhas = 0;
for (const [h, quando, aberto, texto] of casos) {
  const r = estado(h, quando), ok = r.aberto === aberto && r.texto === texto;
  if (!ok) falhas++;
  console.log((ok ? 'ok   ' : 'FALHA') + ' | ' + String(h).padEnd(56) + ' | ' + quando.toString().slice(0, 21) + ' | ' + r.texto + (ok ? '' : '   (esperado: ' + texto + ')'));
}
const r = resumo('Tu-Sa 07:00-12:00,14:00-18:00; Mo off');
const okResumo = r[0].faixas === 'fechado' && r[1].faixas === '07:00–12:00, 14:00–18:00' && r[6].faixas === 'fechado';
if (!okResumo) falhas++;
console.log((okResumo ? 'ok   ' : 'FALHA') + ' | resumo por dia: ' + r.map(d => d.dia + ' ' + d.faixas).join(' | '));
const r24 = resumo('24/7')[0].faixas === '00:00–24:00';
if (!r24) falhas++;
console.log((r24 ? 'ok   ' : 'FALHA') + ' | resumo 24/7: ' + resumo('24/7')[0].faixas);
console.log(falhas ? falhas + ' FALHA(S)' : 'todos os ' + (casos.length + 2) + ' testes passaram');
process.exit(falhas ? 1 : 0);
