# Dívidas conhecidas

Coisas que sabemos estar erradas ou incompletas e que decidimos **não** resolver agora. Cada
entrada diz o sintoma, a evidência e o que a fecharia. Dívida documentada não é dívida
esquecida; dívida sem registro é a que volta como surpresa.

Atualizado em 2026-12-02.

## Conteúdo

### 1. Um evento pode entrar duas vezes com o nome expandido

O dedupe compara nomes normalizados, e a normalização não sabe que "TDCX" e "TDC Experience"
são a mesma marca. "TDCX Porto Alegre" e "TDC Experience Porto Alegre" ficam como eventos
distintos.

**Evidência:** `scripts/duplicate-signals.ts`, regra `looksLikeSameEdition`. O par está no
arquivo e passou pelo validador sem aviso.

**O que fecharia:** um dicionário de abreviações por marca (TDCX → TDC Experience, CPBR →
Campus Party Brasil) consultado antes da comparação. Sem dicionário, a regra de palavras em
comum volta a fundir eventos diferentes, que foi o que ela já fez uma vez.

### 2. A categoria vinda do Sympla é poluída

O Sympla publica uma categoria por evento, escolhida pelo organizador, e ela entra como sinal.
O resultado é categoria de tecnologia em evento de tecnologia e categoria genérica em evento
que não é da área.

**Evidência:** de 143 eventos com fonte Sympla, 54 continuam em `community` e 56 ficaram em
`ai` por inferência.

**O que fecharia:** tratar categoria de agregador como sinal fraco, do mesmo jeito que o host
é tratado hoje: só decide quando o nome concorda.

### 3. Dois KCDs declaram país errado

Dois eventos do KCD vêm com `addressCountry: US` publicado errado pelo próprio organizador, e
o adaptador copia o que a fonte diz.

**Evidência:** os campos `country` dos dois registros, conferidos contra a cidade brasileira no
mesmo objeto.

**O que fecharia:** uma checagem de coerência entre `country` e a UF: cidade brasileira com
`country` diferente de `BR` é contradição, não dado.

### 4. Imagens: resolvido para os novos, bônus para o acervo velho

As imagens eram hotlink, e o banner do Python Brasil 2025 já morreu uma vez, deixando o card
sem capa.

**Resolvido em 2026-12-02.** `scripts/mirror-images.ts` baixa cada imagem para
`public/img/events/`, com nome derivado do hash do conteúdo, e guarda a URL do organizador em
`image.origin`. 209 das 210 imagens existentes estão locais, em 196 arquivos, 16,9 MB no total,
contra os 65 MB que uma cópia no tamanho original custaria. O espelhamento passou a fazer parte
da escrita: `runIngest --write` espelha o que acabou de gravar e o caminho de submissão por
issue espelha antes de abrir o PR, então a dívida não se reconstrói.

**O que continua de fora, de propósito:** 1.013 eventos não têm imagem nenhuma, e achar imagem
para eles é busca por evento, não script. Decisão do operador: imagem é requisito para evento
novo e bônus para o acervo antigo. Uma imagem de 1,7 MB ficou remota por estourar o teto de
1,5 MB do script.

## Ingestão

### 5. `--since` só é respeitado pelo GDG

O `run.ts` aceita `--since YYYY-MM-DD`, mas só o adaptador do GDG filtra antes de pedir os
detalhes. Nos outros, a janela é aplicada depois, quando o custo já foi pago.

**O que fecharia:** cada adaptador que pagina detalhes ler a opção. O contrato já existe em
`AdapterOptions`.

### 6. Adaptador do guild.host perde evento presencial sem cidade

A API pública do guild.host só devolve o endereço com token OAuth, então eventos presenciais
chegam com `city: null` e o schema os recusa.

**Decisão de 2026-12-02:** "cidade a confirmar" é aceitável. Falta implementar: permitir
`city: null` em evento presencial e exibir "cidade a confirmar" na página em vez de esconder o
local.

## Operação

### 8. Os dois workflows de issue falham em todo push, sem job nenhum

`.github/workflows/apply-issue-edit.yml` e `apply-new-event.yml` só escutam `issues: opened`,
mas o GitHub cria uma execução **falha com zero jobs** a cada push na branch. O `Checks` passa;
essas duas aparecem vermelhas e nunca rodaram de verdade, porque nenhuma issue real as disparou.

**Evidência:** `gh run list --workflow apply-issue-edit.yml` mostra `push failure` desde o commit
que as introduziu, inclusive em pushes que não tocaram no arquivo. Um workflow mínimo de teste,
também só de `issues`, não gerou execução nenhuma — o que sugere validação recusando estes dois
arquivos, não o gatilho.

**O que fecharia:** validar os dois com `actionlint` (não instalado) e reconstruí-los a partir do
esqueleto do `checks.yml`, que é aceito, até a execução fantasma desaparecer. Antes de confiar
neles, abrir uma issue de teste com a label `event` e ver o PR nascer.


### 7. A passada semanal de verificação não tem histórico

`verify.yml` roda toda semana e falha quando a página do organizador discorda do arquivo, mas o
resultado só existe no log da execução. Não há série temporal: não dá para ver que um evento
mudou de data três vezes, nem que uma página morreu há um mês.

**O que fecharia:** commitar o relatório em `docs/review/verification-<data>.md` a cada rodada,
como já é feito à mão, ou guardar o histórico como artefato com retenção explícita.
