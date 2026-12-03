# palco.dev

Agenda de eventos de tecnologia no Brasil: meetups, conferências e workshops com data verificada, local, preço e prazo de chamada de trabalhos. O site é estático e o acervo mora no próprio repositório, um arquivo Markdown por evento, revisado em pull request.

São 1.223 eventos de 2022 a 2027, 3.699 páginas geradas e 575 testes.

## O que o site tem

- Lista de eventos com busca, filtro por categoria e formato, CFP aberto e gratuito. O filtro fica na URL, então o link compartilhado abre o mesmo recorte.
- Página do evento com data, local, ingressos, chamada de trabalhos, mapa do tempo até o evento e dados estruturados para busca.
- Calendário em mês, semana e dia, com o dia atual destacado e os dias passados esmaecidos.
- Arquivo por ano, com gráfico de eventos por ano.
- Página dos eventos que ainda não têm data confirmada.
- RSS, calendário assinável em `.ics` e um `.ics` por evento.
- Cartões de Open Graph em duas polaridades, gerados no build.
- Tema claro e escuro.

## Stack

- Nuxt 4 com Nuxt Content 3, Tailwind 4 e Vue 3.
- Geração estática completa, sem servidor em produção.
- Markdown com frontmatter validado por schema Zod.
- Treze adaptadores de importação em `scripts/ingest/adapters/`: DevOpsDays, Luma, CNCF, Sessionize, agenda-tech, Sympla, divulga, Meetup, Codecon, Campus Party, Front in Floripa, guild.host e GDG.

## Requisitos

- Node.js 22
- npm

## Desenvolvimento

```bash
git clone https://github.com/linhagem-tech/palco.git
cd palco
npm ci
npm run dev
```

O `postinstall` roda `nuxt prepare`, e o `predev` gera os cartões de Open Graph antes de subir o servidor.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento em `http://localhost:3000` |
| `npm run generate` | Gera o site estático em `dist/` |
| `npm run preview` | Serve o build de produção |
| `npm run lint` | ESLint em todo o repositório |
| `npm run typecheck` | `nuxt typecheck` |
| `npm test` | Vitest |
| `npm run validate:events` | Valida schema, slugs, duplicatas e campos obrigatórios dos 1.223 eventos |
| `npm run og` | Gera os cartões de Open Graph |
| `npm run meta` | Atualiza `app/data/meta.json` com datas de git e estrelas do repositório |
| `npm run verify:content` | Abre a página do organizador de cada evento futuro e compara com o arquivo |
| `npm run review` | Escreve `docs/review/` com o estado do acervo |

## Antes de abrir um pull request

```bash
npm run validate:events
npm test
```

O workflow `Checks` roda typecheck, lint, testes, validação dos eventos, `actionlint` nos workflows e a geração estática.

## Como entra um evento

O formulário abre uma issue, e o workflow `apply-new-event.yml` transforma a issue em pull request com o arquivo gerado pelo mesmo pipeline da importação. A issue precisa vir de alguém com permissão de escrita no repositório.

Para corrigir um evento que já existe, o formulário de edição pede o slug, o campo, o valor novo e a URL que prova a mudança. O workflow `apply-issue-edit.yml` altera só aquele campo, roda `validate:events` e abre o pull request. O merge continua sendo a decisão de curadoria.

Evento importado de agregador passa por verificação: o pipeline abre a página do organizador e compara data e local antes de gravar. O que não confirma entra como `tbd` com o motivo no relatório.

## Estrutura

```
app/
  components/        cards, calendário, filtros, marca
  pages/             index, calendário, arquivo, sem-data, sobre, eventos
  utils/             datas, links de calendário, grade do calendário
content/
  events/<ano>/      1.223 eventos em Markdown
  sobre.md
scripts/
  ingest/            adapters, verificação, normalização, espelhamento de imagem
  og/                cartões de Open Graph
docs/
  adr/               decisões de arquitetura
  brand/             handoff de identidade
  dividas.md         o que sabemos estar errado e não vamos corrigir agora
```

## Deploy

O build é estático e o GitHub Pages publica `dist` a cada push em `main`, servido em `palco.dev.br`. O ADR 001 previa Cloudflare Pages por causa de preview por pull request e de uma Function para submissões; nenhum dos dois entrou, e o Pages cobre o que existe hoje. Migrar depois é trocar o destino do artefato, sem mexer no build.

## Licença

MIT. Veja [LICENSE](./LICENSE).
