// Mantem a pagina na versao publicada mais nova, mesmo com o cache de 10 minutos do GitHub Pages.
// - Ao abrir: compara a versao desta pagina (<meta name="versao">) com versao.json do servidor (sem cache); se mudou, atualiza.
// - Se os dados nao carregarem (ex.: pagina antiga pedindo arquivo que mudou de nome), tenta atualizar uma vez.
// Atualizar = buscar o index.html direto no servidor (renova a copia guardada) e recarregar.
// Para nao ficar recarregando sem parar: no maximo 1 tentativa por versao do servidor (marca em sessionStorage).
const VERSAO_PAGINA = (document.querySelector('meta[name="versao"]') || {}).content || '';
const CHAVE_TENTATIVA = 'temAqui.atualizacao';

async function versaoDoServidor() {
  try {
    const r = await fetch('versao.json', { cache: 'no-store' });
    if (!r.ok) return null;
    return (await r.json()).versao || null;
  } catch { return null; }   // sem internet: segue com o que tem
}

// devolve true se vai recarregar (quem chamou nao precisa fazer mais nada)
async function atualizarPagina(motivo, alvo) {
  alvo = alvo || await versaoDoServidor() || 'desconhecida';
  let tentou = null;
  try { tentou = sessionStorage.getItem(CHAVE_TENTATIVA); } catch { }
  if (tentou === alvo) return false;                      // ja' tentou para esta versao: nao repete
  try { sessionStorage.setItem(CHAVE_TENTATIVA, alvo); } catch { }
  try { await fetch(location.pathname, { cache: 'reload' }); } catch { return false; }
  console.info('Tem Aqui?: atualizando a página (' + motivo + ')');
  location.reload();
  return true;
}

async function conferirVersao() {
  const servidor = await versaoDoServidor();
  if (servidor && VERSAO_PAGINA && servidor !== VERSAO_PAGINA) return atualizarPagina('versão nova publicada', servidor);
  return false;
}
