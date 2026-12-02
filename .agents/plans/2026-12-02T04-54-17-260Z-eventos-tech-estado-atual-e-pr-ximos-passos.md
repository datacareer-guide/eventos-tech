# Eventos Tech: onde estamos e o que vem agora

Atualizado em 2026-12-02, depois da rodada de importação.

## Retrato do repositório

- **31 eventos** em `content/events`: 4 de 2025, 14 de 2026, 13 de 2027.
- **24 por vir, com data** (o número que a home mostra), **4 passados** e **3 sem data** em `/anunciados`.
- **Oito adaptadores de importação** registrados: devopsdays, luma, cncf, sessionize, agendatech, sympla, divulga, meetup.
- **Verificação** implementada: abre a página do organizador antes de confirmar. Medição de 02/12: Luma 2/2, DevOpsDays 3/5, Sympla 14/14, TDC 0/7, agenda-tech confirmado só onde há JSON-LD ou data em texto.
- **81 rotas** prerenderadas, 234 testes, lint, typecheck e `validate:events` verdes. CI verde em `0f09f71`.
- Listagem em página única, sem paginação, agrupada por mês.
- Pendente conhecido: logo, passada semanal de verificação, calendário, feeds, backfill em lote, mudança de dono do repositório.

## Fila de trabalho, em ordem

### 1. Backfill de eventos passados (meio dia)

Já funciona: `--include-past` escreve evento terminado em vez de descartá-lo. Uma corrida do
adaptador do agenda-tech deixa **33 eventos passados prontos para gravar** agora, limitados
pelo teto de 40 candidatos por execução.

O que falta para um backfill maior:

- um `--limit` no CLI, para passar do teto de 40 sem mexer no código;
- ligar o `?quando=passados` no adaptador do divulga, que tem **85 eventos de 2026** parados,
  hoje ignorado de propósito porque o pipeline descartava passados;
- decidir a profundidade: só 2026, ou 2022 a 2026. O agenda-tech tem 886 registros no total.

Cuidado: passado não passa pelo verificador (decisão de 02/12, um evento encerrado não precisa
de confirmação ao vivo), então a qualidade depende da fonte. O agenda-tech trunca intervalos,
então datas de vários dias ficam com o último dia submetido.

### 2. Passada semanal de verificação (meio dia)

A função existe (`verifyCandidate`), falta o uso: um workflow que toda semana abre a página do
organizador de cada evento futuro e compara com o arquivo. Divergência vira relatório, não
edição automática: cancelamento e mudança de data precisam de decisão humana.

Saída esperada: uma tabela por evento com `confirmado`, `corrigido` (com as duas datas),
`inacessivel` e `ignorado`. Serve também para descobrir página morta, como o KCD Rio 2025.

### 3. Feed e exportação de calendário (meio dia a um dia)

- `/calendar.ics`: um VEVENT por evento com data, local e URL. O filtro `?cat=`/`?uf=` pode virar
  parâmetro da rota para gerar calendário por recorte.
- `/rss.xml`: últimos eventos adicionados, com link e data.
- Os dois entram no `<head>` de todas as páginas, o que resolve #7 e boa parte de #8.
- Hoje o site não oferece nenhum dos dois, e foi por isso que os links saíram do rodapé.

### 4. Visão de calendário (um a dois dias)

Grade mensal sobre os mesmos dados, com alternância Grade / Lista / Calendário. Sem biblioteca
de calendário no início: sete colunas, células com o evento e link para a página. Cuidado com
fuso (os eventos já carregam `timezone`) e com o mês em português.

### 5. Logo (meio dia, com você)

O `BrandMark` atual é um desenho provisório. Precisa de uma marca que funcione a 16 px no
favicon, a 24 px no cabeçalho e em uma cor só. É decisão de design, não de código.

### 6. Mudança de dono do repositório (uma hora, quando você quiser)

Tirar de `datacareer-guide` e pôr na sua conta. Envolve: transferir o repo no GitHub, ajustar
`SITE_URL` e os links de "editar no GitHub" e "submeter" (`app/`, `README`, `CURATION.md`),
o workflow de deploy e o domínio. O histórico e os issues vêm junto na transferência; as URLs
antigas passam a redirecionar. Nada aqui bloqueia o resto.

### 7. Ajustes de conteúdo e de descoberta (contínuo)

- Dedupe por nome não pega "TDCX Porto Alegre" contra "TDC Experience Porto Alegre": falta
  comparar por data mais cidade, ou usar o mesmo `sources[]` do organizador.
- O Sympla traz categoria poluída (show de jazz, oficina de biscuit) e o filtro por nome
  descarta linha tech sem palavra-chave. O campo `eventsCategory` do blob pode substituir a
  heurística.
- Dois KCDs vêm com `addressCountry: US` publicado errado pelo organizador.
- Capas de imagem: hoje são hotlink. O banner do Python Brasil 2025 já morreu uma vez.

## O que está pronto e não precisa voltar

Schema com zod, taxonomia canônica, um módulo de datas, verificação por página do organizador,
oito adaptadores, cards com e sem imagem, arquivo por ano, página de anunciados, SEO com
JSON-LD de evento, acessibilidade validada com axe (0 violações) e o preview privado na tailnet.
