# Tem Aqui?

Buscador de estabelecimentos de uma cidade: a tela inicial é o mapa da cidade com os lugares já cadastrados; a barra de busca e os filtros (farmácia, açougue, supermercado, hortifrúti…) trazem a lista com o básico de cada lugar: horário, se está aberto agora, se faz entrega, telefone/WhatsApp e endereço.

- **Genérico**: a cidade não está no código. Cada cidade é uma pasta em `cidades/` (começando por Arandu/SP), listada em `cidades.json`. No topo, o nome da cidade abre a escolha: usar a localização, lista ou digitar.
- **Grátis**: publicado no GitHub Pages; abre no celular como app ("Adicionar à Tela de Início"), com GPS.
- **Cadastro pelo celular**: dá para cadastrar e corrigir lugares direto do celular, sem servidor e sem banco de dados.

> Situação (29/12/2026): **etapa 1 pronta** (mapa, busca, filtros, lista, "aberto agora", "perto de mim"), com **lugares fictícios de exemplo**. Próximo: cadastro pelo celular (etapa 2).

## Índice

1. [Levantamento (medido)](#levantamento-medido)
2. [Decisões](#decisões)
3. [Como vai funcionar](#como-vai-funcionar)
4. [Estrutura de pastas](#estrutura-de-pastas)
5. [Rodar e testar no computador](#rodar-e-testar-no-computador)
6. [Dados de um lugar](#dados-de-um-lugar)
7. [Categorias](#categorias)
8. [Cadastro pelo celular](#cadastro-pelo-celular)
9. [Publicação (GitHub Pages)](#publicação-github-pages)
10. [Privacidade: o que nunca entra no repositório](#privacidade-o-que-nunca-entra-no-repositório)
11. [Tecnologias e fontes](#tecnologias-e-fontes)
12. [Regras de uso dos serviços gratuitos](#regras-de-uso-dos-serviços-gratuitos)
13. [Etapas](#etapas)

## Levantamento (medido)

### OpenStreetMap (mapa livre)

Consulta pela Overpass API em 28 e 29/12/2026 (município pelo limite administrativo; Arandu = IBGE 3503109). A capital entra como exemplo de cidade grande:

| | Arandu/SP | São Paulo/SP (capital) |
|---|---|---|
| Ruas e caminhos no mapa | 967 trechos (o mapa da cidade existe) | completo |
| Farmácias cadastradas | 0 | 971 |
| … com horário (`opening_hours`) | 0 | 282 |
| … com telefone | 0 | 153 |
| … com "faz entrega" (`delivery`) | 0 | 2 |
| Lugares com nome (comércio, serviços, saúde, turismo) | 2 | 26.915 (4.139 com horário) |

**Conclusão**: em cidade pequena o mapa serve de fundo, mas os estabelecimentos precisam ser cadastrados. Em cidade grande o OpenStreetMap já dá uma boa base para importar.

### Dados abertos do CNPJ (Receita Federal)

Foi feito um levantamento (arquivos de dezembro/2026) da quantidade de estabelecimentos por categoria na cidade. **Os números e os dados não ficam registrados aqui**: o cadastro da Receita tem dados de terceiros (inclusive de MEIs que trabalham em casa).

O que se aprendeu: o CNPJ só diria o que existe, com endereço e telefone. Não tem horário, nem se faz entrega, nem posição no mapa, e quase nenhum tem nome fantasia. **Decisão (29/12/2026): o projeto não usa o CNPJ**; o recorte baixado no levantamento foi apagado.

### Google (Places API)

Descartado. As regras do Google Maps Platform proíbem guardar nomes e endereços de empresas ("No Scraping", item 3.2.3) e proíbem usar os dados de lugares do Google com um mapa que não seja do Google. Além disso, exige conta de cobrança com cartão.

### Onde publicar

- Servidor no notebook: só funciona no Wi-Fi de casa, com o notebook ligado, e sem HTTPS. Sem HTTPS **o celular não libera o GPS** (o navegador só entrega a localização para sites seguros).
- GitHub Pages: grátis, com HTTPS, mas no plano gratuito **só para repositório público**.
- Cloudflare Pages: grátis e aceita repositório privado, mas precisa de outra conta.

## Decisões

| Assunto | Decisão |
|---|---|
| Nome | **Tem Aqui?** (pasta `tem-aqui`) |
| Publicação | **GitHub Pages**, repositório **público**, numa **conta própria do projeto** (sem nome ou e-mail pessoal) |
| Regra principal | **Nada pessoal no repositório** (ver "Privacidade") |
| Dados | Cadastro próprio + importação do OpenStreetMap (quando a cidade tiver). Sem CNPJ |
| Cidade | Abre a última escolhida no aparelho (ou a padrão). Troca pelo topo: "usar minha localização" (cidade cadastrada mais perto, até 30 km, calculada no próprio aparelho), lista ou digitar |
| Tipos de lugar | Todos os tipos de estabelecimento (categorias abaixo), não só farmácia |
| Cadastro | Pelo celular desde a primeira versão (GitHub API com token restrito ao repositório) |
| Página | HTML + CSS + JavaScript puros, sem framework e sem etapa de build |

## Como vai funcionar

- **Tela inicial**: mapa da cidade escolhida (Leaflet + OpenStreetMap) com um ícone por lugar, por categoria. Botão "onde estou" (GPS).
- **Busca**: por nome, categoria ou produto/palavra-chave ("remédio", "carne", "pão"), sem acento e sem diferença de maiúsculas.
- **Topo** (no estilo das lojas online): linha 1 = nome + busca larga; linha 2 = **📍 cidade ▾**, **☰ Categorias ▾**, **⚙ Filtrar ▾** e **atalhos** (links de texto com as 4 primeiras categorias da sua ordem; um toque liga/desliga). Categorias e Filtrar mostram quantos estão ligados.
- **☰ Categorias** (painel; no celular sobe de baixo): grade com todas as categorias e a quantidade de lugares; dá para escolher **várias ao mesmo tempo**; **↔ Organizar** para arrastar e mudar a ordem (mouse ou dedo; guardada só no aparelho; "Voltar à ordem padrão" desfaz). Embaixo: **Limpar categorias** e **Ver N lugares**.
- **⚙ Filtrar** (painel): **🟢 Aberto agora** (só os lugares abertos neste horário), **🛵 Faz entrega** (só os que entregam em casa), **📍 Perto de mim** (do mais perto para o mais longe, com a distância; usa a localização só no aparelho), cada um com a explicação na tela. Embaixo: **Limpar filtros** e **Ver N lugares**.
- **Filtrando por:** linha que só aparece quando há filtro ligado, com cada filtro e um ✕ para tirar, e **Limpar tudo**.
- **Ao abrir, só os lugares com nome de verdade** (nome + endereço + pino). Os **sem nome ainda** (`generico: true`, vindos do IBGE só com o tipo, como "Bar") ficam escondidos; o link **"Mostrar também N sem nome"**, em cima da lista, mostra todos (e eles aparecem depois dos que têm nome). Com menos de 60 pinos na tela cada lugar tem o seu pino; com mais, os próximos viram um círculo com o número.
- **Ordem da lista** (em cima da lista: "22 lugares · Ordenar: …"): **Abertos primeiro, depois A–Z** (padrão: abertos agora no topo, fechados no fim, cada grupo em ordem alfabética), **Nome (A–Z)** ou **Mais perto de mim** (o mesmo que ligar o Perto de mim). A escolha fica guardada só no aparelho; a lista é recalculada a cada minuto (um lugar sobe ou desce quando abre ou fecha).
- **Cidade nova**: `node ferramentas/nova-cidade.js "Avaré" SP` (acrescente `--padrao` para ela abrir na primeira visita). Busca o código da cidade na [consulta pública de municípios do IBGE](https://servicodados.ibge.gov.br/api/docs/localidades) e o centro no OpenStreetMap, cria `cidades/avare-sp/` (nome + UF, sem acento; a UF evita confundir cidades de mesmo nome em estados diferentes) com `cidade.json` e `lugares.json` vazio, e inclui na lista `cidades.json`. Depois é só cadastrar os lugares e rodar `posicao-por-endereco.js avare-sp --gravar`.
- **Importar os comércios do IBGE (rápido)**: `node ferramentas/importar-ibge.js [cidade] --gravar` acrescenta os estabelecimentos comerciais do CNEFE com a **posição exata** e um **nome genérico só com o tipo** ("Farmácia", "Barbearia", "Bar"…; o endereço aparece embaixo). A descrição do recenseador **nunca** vai para o site (às vezes tem nome de pessoa): ela só serve para achar a categoria; descrições sem tipo de comércio reconhecido ficam de fora. Sem horário, telefone ou entrega; marcados "a confirmar", com o "Ver no Google Maps". Rodar de novo não duplica. Os nomes de verdade entram aos poucos (é só dizer "a farmácia da rua X é a Y").
- **Aumentar a lista de lugares (com revisão)**: `node ferramentas/revisao-ibge.js [cidade]` gera `<pasta do usuário>/.tem-aqui/revisar-<cidade>.csv` (abre no Excel) com os estabelecimentos comerciais que o recenseador do IBGE anotou em 2022, com a categoria sugerida, a descrição, o endereço e a posição. A planilha **não entra no repositório** (a descrição às vezes tem nome de pessoa). Quem conhece a cidade marca **S** no que existe, escreve o **nome de verdade** e corrige a categoria se precisar; só esses entram, como conferidos por ele, com a posição exata do IBGE e o botão "Ver no Google Maps".
- **Corrigir um lugar** (nome, horário, telefone…): hoje, alterar o `lugares.json` da cidade e publicar (commit + envio, passando pelas travas); o site mostra a mudança em cerca de 1 minuto. Na etapa 2, pelo próprio site no celular.
- **Posição no mapa pelo endereço**: `node ferramentas/posicao-por-endereco.js [cidade] --gravar` usa o **CNEFE do Censo 2022 do IBGE** ([dados abertos](https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/)), que tem a posição de cada endereço medida na porta pelo recenseador. Número exato encontrado: posição exata. Sem o número: melhora a posição, mas o lugar continua marcado como "posição aproximada". Só a posição entra no projeto; o arquivo do IBGE fica na pasta temporária do computador e a descrição anotada pelo recenseador não é copiada. O OpenStreetMap de Arandu não tem os números das casas, e a posição calculada pelo Google não pode ser usada fora do mapa do Google.
- **🔎 Ver no Google Maps** (em cada lugar): só um **link de busca** pelo nome, endereço e cidade, no formato oficial do Google para sites ([Maps URLs](https://developers.google.com/maps/documentation/urls/get-started), sem chave nem custo). Nada do Google é copiado nem guardado aqui; horário, fotos e avaliações ficam no próprio Google. O **Como chegar** usa a posição do lugar; se ela é aproximada, usa o nome e o endereço, para não levar ao ponto errado.
- **Lista**: nome, categoria, aberto agora / fecha às…, faz entrega, telefone e WhatsApp (toque para ligar ou abrir conversa), endereço, distância e "como chegar" (abre o app de mapas do celular).
- **Funciona sem internet**: a lista e o mapa já vistos ficam guardados no celular.
- **Cidade genérica**: `cidades.json` diz quais cidades existem e qual é a padrão; cada uma tem `cidades/<cidade>/cidade.json` (nome, centro e zoom do mapa) + `lugares.json`.
- **Escolher a cidade** (botão com o nome da cidade no topo):
  - **Usar minha localização**: compara a posição com o centro das cidades cadastradas **no próprio aparelho** e abre a mais perto (até 30 km). A localização não é enviada a nenhum serviço.
  - **Lista / digitar**: filtra as cidades cadastradas; Enter abre a primeira. Cidade sem cadastro: avisa "Ainda não há lugares cadastrados" (na etapa 2, o primeiro cadastro cria a cidade).
  - A escolha fica guardada **só no aparelho** e é usada ao abrir de novo.

## Estrutura de pastas

```
tem-aqui/
  index.html                  página (busca, filtros, lista e mapa)
  icone.svg                   ícone da aba
  css/pagina.css              visual (computador)
  css/celular.css             ajustes para tela estreita (mapa em cima, lista embaixo)
  js/atualizar.js             mantém a página na versão publicada mais nova (confere versao.json ao abrir; conserta se der erro)
  js/horario.js               leitor do horário (opening_hours) e "aberto agora"
  js/texto.js                 busca sem acento, distância, escapar HTML
  js/dados.js                 carrega a lista de cidades, as categorias e os lugares da cidade escolhida
  js/cidades.js               escolha da cidade (localização, lista, digitar) e troca de cidade
  js/mapa.js                  mapa, ícones por categoria, "você está aqui"
  js/busca.js                 filtros e ordem da lista
  js/lista.js                 lista e balão de cada lugar
  js/filtros.js               topo (Categorias, Filtrar, atalhos), painel Filtrar e a linha "Filtrando por"
  js/categorias.js            painel Categorias (grade, várias ao mesmo tempo) e a ordem arrastável (modo Organizar)
  js/inicio.js                liga tudo (botões, busca, GPS)
  vendor/leaflet/             Leaflet 1.9.4 (igual ao oficial) + LICENSE
  vendor/leaflet.markercluster/  Leaflet.markercluster 1.5.3 (agrupar pinos) + LICENSE
  cidades.json                cidades cadastradas e a padrão
  versao.json                 versão do site (gerada por carimbar-versao.js)
  categorias.json             categorias: nome, ícone, cor, palavras de busca, OpenStreetMap e CNAE
  cidades/
    arandu-sp/
      cidade.json             nome, centro do mapa (do OpenStreetMap), zoom, código IBGE
      lugares.json            lugares reais (começando por 3, de fontes oficiais, a confirmar)
  ferramentas/
    servidor-local.js         servidor só para testar no computador
    testar-horario.js         testes do leitor de horário
    testar-pagina.js          teste da página no Edge invisível (PC e celular)
    verificar-publico.js      procura informação pessoal/sensível (pasta, commit, mensagem, envio)
    instalar-travas.js        instala as travas de privacidade no Git (pre-commit, commit-msg, pre-push)
    testar-travas.js          testa as travas num repositório temporário
    nova-cidade.js            cria uma cidade nova (código do IBGE, centro do mapa, pasta e lista)
    testar-nova-cidade.js     testa a criação de cidade numa cópia e abre a cidade nova no site da cópia
    cnefe.js                  lê o cadastro de endereços do Censo 2022 do IBGE (usado pelas duas ferramentas abaixo)
    importar-ibge.js          importa os estabelecimentos comerciais do IBGE para a cidade (nome = só o tipo, a confirmar)
    revisao-ibge.js           gera a planilha de revisão com os estabelecimentos da cidade no IBGE (fica fora do repositório)
    posicao-por-endereco.js   acha a posição de cada lugar pelo endereço (cadastro de endereços do Censo 2022 do IBGE)
    dados-de-teste/lugares-ficticios.json   23 lugares fictícios (1 por categoria) usados só nos testes
    carimbar-versao.js        põe a versão de cada .js/.css no index.html e gera versao.json (versão do site)
    testar-atualizacao.js     testa a atualização automática com o cache de 10 min do GitHub Pages simulado
    edge.js                   abre o Edge invisível para os testes
```

Planejado: `manifest.json` e `sw.js` (etapa 4) e `ferramentas/importar-osm.js` (etapa 3).

## Rodar e testar no computador

- Abrir: `node ferramentas/servidor-local.js` e entrar em http://localhost:8080/ (em `localhost` o navegador libera o GPS, como no HTTPS).
- Ver a página em outra hora: acrescentar `?agora=2026-12-28T10:00` no endereço (muda só o cálculo de "aberto agora").
- Testes do horário: `node ferramentas/testar-horario.js` (24 casos: dias, intervalos, meia-noite, 24/7, feriado, formatos não suportados).
- Teste da página: `node ferramentas/testar-pagina.js [pasta-dos-prints]` (Microsoft Edge invisível; 42 verificações no computador e 42 no celular: lugares no mapa e na lista, busca sem acento, painéis Categorias e Filtrar, várias categorias, linha "Filtrando por" com ✕ e Limpar tudo, ordem da lista (abertos primeiro, A–Z, mais perto, lembrada), aberto agora, faz entrega, perto de mim com GPS simulado, balão do mapa, escolha da cidade, arrastar categorias com mouse e com toque, atalhos e a ordem lembrada, erros no console). O teste local roda numa **cópia temporária** com os 23 lugares fictícios e uma 2ª cidade fictícia ("Cidade Teste") para testar a troca de cidade; o projeto não é alterado. Com `--url https://temaqui2026.github.io/tem-aqui/` testa o site publicado (com os lugares reais: confere quantidade, painéis, a marcação "a confirmar" e erros no console).
- Depois de mudar qualquer `.js`/`.css`/`index.html`: `node ferramentas/carimbar-versao.js`. O GitHub Pages manda o navegador guardar os arquivos por 10 minutos (`Cache-Control: max-age=600`, medido). Com a versão no endereço de cada arquivo, o navegador nunca junta arquivo novo com antigo; e a página compara a sua versão com `versao.json` ao abrir e, se estiver velha, se atualiza sozinha (busca o `index.html` direto no servidor e recarrega, no máximo 1 vez por versão).
- Teste da atualização: `node ferramentas/testar-atualizacao.js` (servidor local com o mesmo cache de 10 min; 4 casos: sem a melhoria o erro de arquivo renomeado aparece; com ela a página se atualiza sozinha; texto novo aparece já na 1ª abertura; arquivo que sumiu de verdade mostra o erro sem ficar recarregando).
- Antes de publicar: `node ferramentas/verificar-publico.js` (também confere se as versões do index.html estão em dia) (para se achar e-mail, CPF, token, caminho de pasta ou palavra da lista proibida, que fica fora do repositório).

## Dados de um lugar

Um item de `lugares.json` (exemplo fictício; os lugares de exemplo têm `"fonte": "exemplo"` e aparecem marcados como fictícios):

```json
{
  "id": "farmacia-exemplo-centro",
  "nome": "Farmácia Exemplo",
  "categoria": "farmacia",
  "lat": -23.1345, "lng": -49.0546,
  "endereco": "Rua Exemplo, 100 - Centro",
  "horario": "Mo-Fr 08:00-19:00; Sa 08:00-13:00",
  "entrega": true,
  "telefone": "0000000000",
  "whatsapp": "00000000000",
  "palavras": ["remédio", "drogaria"],
  "fonte": "cadastro",
  "conferido": "2026-12-28"
}
```

- **Horário** no formato do OpenStreetMap (`opening_hours`): permite calcular "aberto agora" e importar direto de cidades que já têm o dado.
- **fonte**: `cadastro` ou `osm` (de onde veio); **conferido**: data em que alguém confirmou que o lugar existe e os dados estão certos.
- Só dados **comerciais** do estabelecimento. Nada de CPF, nome de sócio, e-mail pessoal ou endereço de casa (ver "Privacidade").

## Categorias

Cada categoria tem um ícone, o equivalente no OpenStreetMap e o código de atividade (CNAE) correspondente, para as importações saberem onde encaixar cada lugar. Lista atual (23; códigos conferidos na wiki do OpenStreetMap e na busca de CNAE do IBGE):

| Categoria | OpenStreetMap | CNAE |
|---|---|---|
| Supermercado | `shop=supermarket` | 4711-3/01, 4711-3/02 |
| Mercearia / minimercado | `shop=convenience` | 4712-1/00, 4729-6/99 |
| Padaria | `shop=bakery` | 4721-1/01, 4721-1/02, 1091-1/02 |
| Açougue | `shop=butcher` | 4722-9/01 |
| Peixaria | `shop=seafood` | 4722-9/02 |
| Hortifrúti | `shop=greengrocer` | 4724-5/00 |
| Bebidas | `shop=beverages` | 4723-7/00 |
| Farmácia | `amenity=pharmacy` | 4771-7/01, 4771-7/02, 4771-7/03 |
| Pet shop / veterinário | `shop=pet`, `amenity=veterinary` | 4789-0/04, 7500-1/00 |
| Posto de combustível | `amenity=fuel` | 4731-8/00 |
| Restaurante | `amenity=restaurant` | 5611-2/01 |
| Lanchonete / bar | `amenity=fast_food`, `amenity=bar` | 5611-2/03, 5611-2/04, 5611-2/05 |
| Pizzaria | `amenity=restaurant` ou `amenity=fast_food` + `cuisine=pizza` | 5611-2/01 ("pizzaria com serviço completo") |
| Material de construção | `shop=hardware`, `shop=doityourself` | 4744-0/01, 4744-0/03, 4744-0/05, 4744-0/99, 4742-3/00 |
| Salão / barbearia | `shop=hairdresser` | 9602-5/01, 9602-5/02 |
| Salão de unhas | `shop=beauty` + `beauty=nails` | 9602-5/01 (desde a CNAE 2.2, "Cabeleireiros, manicure e pedicure"; o mesmo código do salão) |
| Oficina mecânica | `shop=car_repair` | 4520-0/01, 4520-0/02, 4520-0/03, 4520-0/04, 4520-0/06 |
| Lava-rápido | `amenity=car_wash` | 4520-0/05 |
| Bicicletaria | `shop=bicycle` | 4763-6/03 (venda), 9529-1/04 (conserto) |
| Roupas / calçados | `shop=clothes`, `shop=shoes` | 4781-4/00, 4782-2/01 |
| Eletrônicos | `shop=electronics`, `shop=mobile_phone`, `shop=computer` | 4753-9/00, 4752-1/00, 4751-2/01 |
| Cosméticos / perfumaria | `shop=cosmetics` | 4772-5/00 |
| Papelaria | `shop=stationery` | 4761-0/03 |

## Cadastro pelo celular

Sem servidor e sem banco de dados: a própria página grava no repositório pela API do GitHub.

1. No GitHub, criar um **token de acesso "fine-grained"** que só tem acesso a **este repositório** e só com a permissão **Contents: write** (com data de validade).
2. No celular, abrir o Tem Aqui?, entrar no modo cadastro e colar o token **uma vez**. Ele fica guardado **só naquele aparelho** (no navegador) e **nunca** vai para o código nem para o repositório.
3. Cadastrar ou corrigir um lugar (dá para usar o GPS para marcar a posição na porta do lugar). Ao salvar, a página atualiza o `lugares.json` da cidade pelo endpoint "Create or update file contents" (cada cadastro vira um commit).
4. O GitHub Pages publica sozinho em cerca de 1 minuto.

- Quem só abre o site (sem token) vê tudo, mas não consegue alterar nada.
- Perdeu o celular: apagar o token no GitHub (Settings > Developer settings > Personal access tokens). Os cadastros continuam no repositório.
- Dois cadastros ao mesmo tempo: a API recusa a gravação com versão antiga do arquivo; a página relê e tenta de novo.

## Publicação (GitHub Pages)

- Repositório **público** (exigência do GitHub Pages no plano gratuito), publicado a partir do branch principal.
- Endereço: **https://temaqui2026.github.io/tem-aqui/** (HTTPS, necessário para o GPS e para instalar como app). Publica sozinho a cada envio para o branch `main`.
- No celular: abrir o endereço → **Adicionar à Tela de Início** (iPhone: compartilhar; Android: menu ⋮ ou "Instalar app").
- Limites do GitHub Pages: site de até 1 GB, 100 GB de tráfego por mês (limite flexível), cerca de 10 publicações por hora. Não pode ser usado como serviço comercial.

## Privacidade: o que nunca entra no repositório

O repositório é público: **tudo** que for commitado (inclusive o histórico) fica visível para qualquer pessoa. Regras:

- **Nenhum dado pessoal do dono do projeto**: nome, e-mail, telefone, endereço de casa, empresa onde trabalha, nomes de familiares, caminhos de pastas do computador. O repositório fica numa conta própria do projeto e os commits saem com o e-mail "noreply" dessa conta.
- **Nenhuma informação de trabalho ou de empresa** (projetos, clientes, ferramentas internas).
- **Nenhum segredo**: o token do cadastro fica só no celular; nada de senha ou chave em arquivo.
- **Regra dos lugares:** só o que o **próprio estabelecimento mostra ao público**, o mesmo tipo de informação de um mapa: nome, endereço, telefone comercial, horário, se faz entrega. **Nunca** CNPJ, razão social, nem telefone ou e-mail pessoal do dono. A fonte nunca é o Google Maps (nem sites que copiam dele): é a página do próprio lugar, um cadastro público oficial do estabelecimento ou a conferência pessoal. Telefone que pode ser do dono (celular sem divulgação pelo próprio lugar) não entra.
- **Lugares cadastrados** (conferido pela trava em cada `cidades/*/lugares.json`):
  - só os campos `id, nome, categoria, lat, lng, posicaoAproximada, endereco, horario, entrega, telefone, whatsapp, palavras, fonte, fonteUrl, conferido` (nada de CNPJ, razão social, e-mail, dono, avaliação ou comentário);
  - `fonte`: `cadastro` (conferido pessoalmente), `osm`, ou fonte pública oficial **com o link** (`site-oficial`, `rede-social-oficial` do próprio lugar, `cnes`); `exemplo` só nos dados de teste;
  - **nada copiado do Google Maps** nem de sites que copiam dele (as regras do Google proíbem);
  - nome sem cara de razão social (LTDA, EIRELI, ME, EPP, S/A); telefone e WhatsApp comerciais com 10 ou 11 números; CNPJ escrito em qualquer arquivo também é bloqueado;
  - **números pessoais** (o seu telefone, por exemplo) colocados na lista proibida são bloqueados em qualquer formato (com ou sem DDD, espaço, traço ou parêntese);
  - lugar de **conferência pessoal** (`fonte: cadastro`) precisa da data em que foi conferido no local (`conferido: AAAA-MM-DD`).
  - O que a trava não consegue saber (nome que é o nome de uma pessoa, lugar que funciona em casa) fica na **revisão antes de publicar**: esses lugares não entram.
  - Lugar que veio da internet aparece como "Dados da internet (fonte), a confirmar" e com "Posição no mapa aproximada" até ser conferido.
- **Dados de terceiros**: só dados comerciais de estabelecimentos abertos ao público. Nada de cadastros oficiais com dados de pessoas (CNPJ/MEI com nome, endereço de casa ou e-mail), nem contagens tiradas deles.
- **Localização do usuário**: o GPS é usado só no navegador para mostrar "perto de mim"; nunca é enviado ou gravado.
- **Travas automáticas no Git** (não dependem de ninguém lembrar): `node ferramentas/instalar-travas.js` (uma vez por computador) instala três travas em `.git/hooks`, pasta do Git que **nunca vai para o GitHub**:
  - **pre-commit**: confere tudo que está preparado para o commit;
  - **commit-msg**: confere a mensagem do commit;
  - **pre-push**: confere **cada commit** que vai ser enviado (autor, mensagem e tudo que ele acrescenta, mesmo que tenha sido apagado num commit seguinte).
  Qualquer achado cancela o commit/envio. O que é procurado: **imagens e outros arquivos binários** (prints, fotos, PDF…) fora da lista permitida (só as imagens do Leaflet e o `icone.svg` do site), palavras da lista proibida, e-mail que não seja o "noreply", CPF, token/chave, caminho de pasta do computador, autor diferente do noreply, `NOTAS.md` e versão desatualizada do index.html.
- **Pasta `privado/`** (para senhas e códigos de recuperação da conta do projeto): está no `.gitignore`, a trava bloqueia qualquer arquivo dela mesmo se incluído à força (`git add -f`) e o servidor local de testes não a mostra.
- **A lista proibida não vai para o repositório**: fica em `<pasta do usuário>/.tem-aqui/proibidas.txt`; as mensagens de erro dizem só **onde** está o problema, nunca **qual** palavra (para a lista não vazar em print).
- O Git deixa pular as travas com `--no-verify`: não usar. Mesmo assim, se um commit passar sem a trava do commit, a trava do envio segura (testado).
- Teste das travas: `node ferramentas/testar-travas.js` (cópia temporária com um "GitHub" falso local; 23 casos: a cópia com as ferramentas atuais passa, palavra proibida, e-mail pessoal, mensagem, autor, NOTAS.md, print/imagem, imagem com nome do Leaflet em outra pasta, PDF, regras dos lugares (campo CNPJ, campo não permitido, Google Maps, fonte sem link, razão social, telefone estranho, telefone pessoal da lista em outro formato, cadastro pessoal sem data), CNPJ em qualquer arquivo, imagem e texto que pularam a trava do commit, e os casos limpos passando), CNPJ em qualquer arquivo, imagem e texto que pularam a trava do commit, e os casos limpos passando).

## Tecnologias e fontes

Links conferidos em 28/12/2026.

### Para a página funcionar

| O quê | Para quê | Links |
|---|---|---|
| **HTML, CSS e JavaScript** (sem framework) | Página inteira | MDN: https://developer.mozilla.org/ |
| **Leaflet** 1.9.4 (licença BSD 2-Clause) | Mapa, ícones, zoom | https://leafletjs.com/ · licença: https://github.com/Leaflet/Leaflet/blob/v1.9.4/LICENSE |
| **Leaflet.markercluster** 1.5.3 (licença MIT) | Agrupar pinos próximos num círculo com o número (abre ao dar zoom; a partir do zoom 18 mostra todos). Copiado do pacote oficial (integridade conferida) para `vendor/leaflet.markercluster/` | https://github.com/Leaflet/Leaflet.markercluster · licença: https://github.com/Leaflet/Leaflet.markercluster/blob/v1.5.3/MIT-LICENCE.txt |
| **OpenStreetMap** (tiles) | Imagens do mapa de fundo | https://www.openstreetmap.org/copyright · https://operations.osmfoundation.org/policies/tiles/ |
| **Geolocalização do navegador** | "Onde estou" / "perto de mim" (só em HTTPS) | https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API |
| **Web App Manifest + Service Worker** | Instalar como app e funcionar sem internet | https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps · https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API |
| **GitHub REST API** (conteúdo do repositório) | Cadastro pelo celular | https://docs.github.com/en/rest/repos/contents · tokens: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens |
| **Horário (`opening_hours`)** | Formato do horário e "aberto agora" | https://wiki.openstreetmap.org/wiki/Key:opening_hours · entrega: https://wiki.openstreetmap.org/wiki/Key:delivery |

Para o "aberto agora" a ideia é um leitor próprio da parte simples do formato (dias e faixas de horário). A biblioteca completa (opening_hours.js, licenças LGPL-3.0 e ODbL) fica como alternativa: https://github.com/opening-hours/opening_hours.js

### Dados

| Fonte | Para quê | Links |
|---|---|---|
| **Overpass API** (OpenStreetMap) | Importar lugares de cidades que já estão mapeadas | https://wiki.openstreetmap.org/wiki/Overpass_API |
| **Nominatim** (OpenStreetMap) | Transformar endereço em ponto no mapa (cadastro por endereço) | https://nominatim.org/release-docs/latest/api/Search/ · regras: https://operations.osmfoundation.org/policies/nominatim/ |
| **Dados abertos do CNPJ** (Receita Federal) | Usado só no levantamento; o projeto não usa | https://dados.gov.br/dados/conjuntos-dados/cadastro-nacional-da-pessoa-juridica---cnpj · https://www.gov.br/receitafederal/dados |
| **CNAE** (IBGE/Concla) | Códigos de atividade de cada categoria | https://concla.ibge.gov.br/busca-online-cnae.html |
| **Google Maps Platform** (descartado) | Motivo do descarte: regras de uso | https://cloud.google.com/maps-platform/terms · https://cloud.google.com/maps-platform/terms/maps-service-terms |

### Para mexer no projeto

| O quê | Para quê | Links |
|---|---|---|
| **Node.js** | Ferramentas de importação e verificação (sem `npm install`) | https://nodejs.org/ |
| **Git** e **GitHub** | Histórico, publicação e cadastro | https://git-scm.com/ · https://docs.github.com/en/pages · https://cli.github.com/ |
| **Microsoft Edge** (invisível) | Testes automáticos da página | https://learn.microsoft.com/en-us/microsoft-edge/devtools-protocol-chromium/ |

## Regras de uso dos serviços gratuitos

- **Tiles do OpenStreetMap**: atribuição visível no mapa, sem baixar o mapa em massa, cache conforme o navegador. https://operations.osmfoundation.org/policies/tiles/
- **Nominatim**: no máximo 1 busca por segundo, identificar o app (User-Agent/Referer), atribuição, guardar o resultado em vez de repetir a busca. Usado só nas ferramentas de importação, não a cada busca do usuário. https://operations.osmfoundation.org/policies/nominatim/
- **Overpass API**: consultas pontuais nas ferramentas de importação (não a cada abertura da página). https://wiki.openstreetmap.org/wiki/Overpass_API
- **Dados do OpenStreetMap**: licença ODbL; lugares importados do OSM mantêm a atribuição "© OpenStreetMap". https://www.openstreetmap.org/copyright
- **GitHub Pages**: limites e proibição de uso comercial. https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits

## Etapas

1. **Base** (feita): página com mapa da cidade escolhida, escolha da cidade, ícones, busca, filtros, lista, "aberto agora", "perto de mim"; cidade Arandu com alguns lugares de exemplo; publicar no GitHub Pages.
2. **Cadastro pelo celular**: modo cadastro com token, GPS para marcar a posição, edição e exclusão.
3. **Importação do OpenStreetMap**: `importar-osm.js` (testado com uma cidade grande), para cidades que já estão mapeadas.
4. **Uso sem internet** e instalação como app (manifest + service worker).
5. Opcional: enviar os lugares confirmados também para o OpenStreetMap (apps como StreetComplete ou Every Door), para ficarem no mapa público da cidade.
