// Gera a planilha de revisao com os estabelecimentos comerciais da cidade no cadastro de enderecos do Censo 2022 do IBGE (CNEFE),
// para o dono marcar o que existe e escrever o nome de verdade. A planilha fica FORA do repositorio (<pasta do usuario>/.tem-aqui/),
// porque a descricao anotada pelo recenseador as vezes tem nome de pessoa.
//   node ferramentas/revisao-ibge.js [id-da-cidade]
// Colunas para preencher: MARCAR (S = publicar, N = nao), NOME DE VERDADE, CATEGORIA (se a sugerida estiver errada).
const fs = require('fs'), path = require('path'), os = require('os');
const { enderecosDaCidade, SUGESTAO, FORA } = require('./cnefe.js');
const RAIZ = path.join(__dirname, '..');
const idCidade = process.argv[2] || JSON.parse(fs.readFileSync(path.join(RAIZ, 'cidades.json'), 'utf8')).padrao;
const cidade = JSON.parse(fs.readFileSync(path.join(RAIZ, 'cidades', idCidade, 'cidade.json'), 'utf8'));
const lugares = JSON.parse(fs.readFileSync(path.join(RAIZ, 'cidades', idCidade, 'lugares.json'), 'utf8'));


(async () => {
  const todos = await enderecosDaCidade(cidade);
  const jaTem = new Set(lugares.map(l => (String(l.endereco || '').match(/^(.*?),\s*(\d+)/) || []).slice(1, 3).join('|')));
  const linhas = [];
  for (const e of todos.filter(x => x.estab && x.descricao)) {
    if (FORA.test(e.descricao)) continue;
    const sug = (SUGESTAO.find(([, re]) => re.test(e.descricao)) || ['(sem categoria)'])[0];
    const semPalavraDeComercio = !SUGESTAO.some(([, re]) => re.test(e.descricao));
    const endereco = e.logradouro + ', ' + (e.numero ? e.numero : 'S/N');
    const cadastrado = lugares.some(l => Math.abs(l.lat - e.lat) < 1e-6 && Math.abs(l.lng - e.lng) < 1e-6);
    linhas.push({ sug, desc: e.descricao, endereco, aviso: cadastrado ? 'JÁ CADASTRADO' : semPalavraDeComercio ? 'só nome, sem tipo: pode ser nome de pessoa (decida)' : '', lat: e.lat, lng: e.lng });
  }
  linhas.sort((a, b) => a.sug.localeCompare(b.sug) || a.endereco.localeCompare(b.endereco));
  const cel = v => '"' + String(v).replace(/"/g, '""') + '"';
  const cab = ['MARCAR (S/N)', 'NOME DE VERDADE', 'CATEGORIA SUGERIDA', 'CATEGORIA (se mudar)', 'DESCRIÇÃO DO IBGE (2022)', 'ENDEREÇO', 'AVISO', 'LAT', 'LNG'];
  const csv = '\ufeff' + [cab, ...linhas.map(l => ['', '', l.sug, '', l.desc, l.endereco, l.aviso, l.lat, l.lng])].map(r => r.map(cel).join(';')).join('\r\n') + '\r\n';
  const pasta = path.join(os.homedir(), '.tem-aqui');
  fs.mkdirSync(pasta, { recursive: true });
  const arq = path.join(pasta, 'revisar-' + idCidade + '.csv');
  fs.writeFileSync(arq, csv);
  const porCat = {};
  for (const l of linhas) porCat[l.sug] = (porCat[l.sug] || 0) + 1;
  console.log('planilha: ' + arq + ' (' + linhas.length + ' estabelecimentos; ' + Object.entries(porCat).map(([k, v]) => k + ' ' + v).join(', ') + ')');
})().catch(e => { console.error('ERRO: ' + e.message); process.exitCode = 1; });
