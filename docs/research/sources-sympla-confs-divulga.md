# Research: Sympla, confs.tech and divulga.dev as discovery sources

Gathered on 2026-12-02 by the research sub-agent. Method: read `shared/event-schema.ts`,
`docs/CURATION.md` and `docs/research/2026-sources.md`, then probed each source live with
`curl` (`%{http_code} %{content_type} %{size_download}`) and `grep`/`python3` on the bytes.
The confs.tech data repository was cloned into `/tmp/cd-repo` (`--depth 1`); nothing was
cloned into the repo and no other file in the repo changed.

Every URL below was fetched, not assumed. "unknown" means the probe returned nothing that
answers the point — it is never an inference.

`docs/research/2026-sources.md` already covers divulga.dev's editorial content; this file
re-probes it for the five points and does not repeat its UI analysis.

---

## 1. Sympla — sympla.com.br

### 1.1 Public surface

Discovery is server-rendered HTML (Next.js, chunks served from
`discovery-next.svc.sympla.com.br`). Event pages carry one
`<script id="__NEXT_DATA__">` JSON blob — except when they do not: two renderers were
observed. `3531744`, `3609103`, `3550524` each have exactly one `__NEXT_DATA__` (54,758 b on
`3531744`); `3063113` (`/evento/tdc-experience-porto-alegre-2026/3063113`, which resolves by id
to an unrelated course page) is a `data-reactroot` styled-components page with
`__NEXT_DATA__` count 0. So the blob is the surface to use, but an adapter must handle its
absence instead of assuming it.

| Probed URL | Status | Content-Type | Size | What it is |
| --- | --- | --- | --- | --- |
| `https://www.sympla.com.br/robots.txt` | **503** | text/html | 162 b | "503 Service Temporarily Unavailable" — also for a `Googlebot/2.1` UA and for a `research-probe/1.0` UA |
| `https://www.sympla.com.br/sitemap.xml` | 200 | text/xml | 709 b | sitemapindex: institucional, categorias, eventos, organizadores |
| `https://www.sympla.com.br/sitemap-eventos.xml` | 200 | text/xml | 4,857,752 b | 31,399 `<loc>`, every one `…__<numericId>`, zero `<lastmod>` |
| `https://www.sympla.com.br/sitemap-categorias.xml` | 200 | text/xml | 16,304,565 b | 116,820 `<loc>` of filter pages (`/eventos`, `/eventos/online`, `/eventos/curso-workshop`, …) |
| `https://www.sympla.com.br/eventos/tecnologia` | 200 | text/html; charset=utf-8 | 390,529 b | category listing, **16** `class="sympla-card"` rows, all SSR |
| `https://www.sympla.com.br/eventos/tecnologia?page=2` | 200 | text/html | 378,102 b | 16 cards, **0** ids shared with page 1 |
| `https://www.sympla.com.br/eventos/tecnologia?page=9` | 200 | text/html | — | 8 cards (last page) |
| `https://www.sympla.com.br/eventos/tecnologia?page=10` | 200 | text/html | 282,935 b | 0 cards — pagination is capped at ~136 per filter |
| `https://www.sympla.com.br/eventos/sao-paulo-sp` | 200 | text/html | 427,118 b | city listing, 16 cards |
| `https://www.sympla.com.br/eventos/sao-paulo-sp/tecnologia` | 200 | text/html | 317,368 b | **city × category** listing, 16 cards |
| `https://www.sympla.com.br/eventos/tecnologia/sao-paulo-sp` | 200 | text/html | 307,686 b | 0 cards — the other order is not a valid route |
| `https://www.sympla.com.br/eventos/online/tecnologia` | **301** | — | 0 b | redirects; `/eventos/online` itself is 200 with 0 cards (client-rendered) |
| `https://www.sympla.com.br/evento/tdc-experience-porto-alegre-2026/3531744` | 200 | text/html | 266,989 b | event page, `__NEXT_DATA__` = 54,758 b |
| `https://api.sympla.com.br/public/v1/events` | **401** | application/json | 85 b | `{"error":true,"code":100,"message":"Wrong Credentials. Please, contact Sympla team."}` |
| `https://developers.sympla.com.br/api-docs` | 200 | application/json | 138,962 b | OpenAPI **3.1.0**, `Public API` **2.0.73** |
| `https://www.sympla.com.br/api/v1/search?q=tecnologia` | **404** | text/html | 146,998 b | the old search API is gone |
| `https://www.sympla.com.br/api/v1/events/3531744` | **404** | text/html | 144,307 b | no per-event JSON route |
| `https://www.sympla.com.br/descobrir` | **404** | text/html | 75,548 b | — |

Query-parameter meaning, measured by comparing the 16 `data-bannerid` values against the
unfiltered page 1 (`/eventos/tecnologia`):

| Query | ids shared with the unfiltered page | Verdict |
| --- | --- | --- |
| `?page=2…9` | 0 … then 8 on page 9, 0 from page 10 | real, server-side |
| `?sort=date` | **1** of 16 | honoured: different, chronological slice (first card 24 de Set) |
| `?q=python`, `?q=zzzznonsense` | 16 of 16 | inert |
| `?gratis=true`, `?online=true`, `?tipo=online`, `?formato=online`, `?data=2027` | 16 of 16 | inert |
| `/eventos/tecnologia?s=python`, `/eventos?q=python` | 0 cards | search shell is client-only |

**No JSON-LD anywhere**: `grep -c 'application/ld+json'` = 0 on the category listing and on
all three event pages fetched.

**Brazilian-city filter, exact URLs.** The site is Brazil-only (`country: "BRASIL"` in the
address object), so the useful filter is city × UF × category by path:

```
https://www.sympla.com.br/eventos/<city-slug>-<uf>/<category-slug>   e.g. /eventos/sao-paulo-sp/tecnologia
https://www.sympla.com.br/eventos/<category-slug>?page=N&sort=date
```

### 1.2 Fields obtainable

The event page's `__NEXT_DATA__` →
`props.pageProps.hydrationData.eventHydration.event` is the only structured surface, and it
is good:

| Our field | Sympla key | Observed value |
| --- | --- | --- |
| `name` | `event.name` | `"Tropical on Rails 2027"` |
| `startDate` / `endDate` | `startDateMultiFormat.ISO8601`, `endDateMultiFormat.ISO8601` | `"2027-03-18T08:00:00-03:00"` / `"2027-03-19T19:30:00-03:00"` — exactly the schema's datetime form |
| `timezone` | only the offset | no IANA name published; `America/Sao_Paulo` is an inference from `-03:00` |
| `city`, `state` | `eventsAddress.city`, `.state` | `"São Paulo"`, `"SP"` |
| `venue` | `eventsAddress.name` | `"Auditório Hotel Pullman - Vila Olímpia"` |
| address | `eventsAddress.address`, `.addressNum`, `.neighborhood`, `.zipCode`, `.country` | `"Rua Olimpíadas" 205 "Vila Olímpia" 04551-000 "BRASIL"` |
| geo | `eventsAddress.geolocation.{latitude,longitude}`, `.location` | `-23.59…`, `POINT(-46.68…)` |
| `format` | `onlineInfo` (`null` when in-person) | **unknown for online**: all three sampled events are in-person with `onlineInfo: null`; no online event was found in the tech listing to observe the non-null shape |
| `isFree` / `price` | — | **absent from the HTML and from `__NEXT_DATA__`**: `grep 'R\$'` = 0 on three event pages; the only price-ish key in the whole blob is `ticketsNomenclature`. Ticket prices load after JS |
| `tickets.url` | the page URL itself | `newUrl` = `https://www.sympla.com.br/evento/<slug>/<id>` |
| `c4p` | — | **absent**: Sympla has no CFP field |
| `image.src` | `images.logoUrl`, `.logoLarge`, `.logoCover`, `.logoProfile` | `https://images.sympla.com.br/6ae16fb927d02.png` |
| card image | `data-bannerid` card `<img src>` | `https://assets.bileto.sympla.com.br/eventmanager/production/<hash>.webp` |
| speakers | — | **absent** (speaker names are free prose in `detail`) |
| organiser page | `eventsHost.name`, `.organizerId`, `.organizerPageSlug` | `"Mergo | Escola de Design"`, `950682`, `"mergo"` |
| organiser socials | `eventsHost` has keys `url|facebook|twitter|instagram|site|email|phone` but all `null` except `url` | **unknown / mostly absent** |
| `slug` | `event.slug`, and `id` (numeric) | `"tropical-on-rails-2027"` / `3609103` |
| `cancelled`, `published`, `visible` | `event.cancelled`, `.published`, `.visible` | booleans, usable to drop unpublished/cancelled rows |
| category hint | `eventsCategory.slug` | `"informatica-tecnologia-e-programacao"`, `"design-metricas-e-produtos-digitais"` |

The category listing (`/eventos/tecnologia`) is polluted on purpose: it returned a Christian
expo, a museum tour, Power BI/Excel courses and a "Tagsley Tracking Card" how-to. A tech
signal filter is mandatory, as with Luma place pages.

### 1.3 Access rules

- **Discovery HTML: no auth.** 20+ unauthenticated requests in this session, no block, no
  cookie challenge.
- **Public API: auth required.** OpenAPI `components.securitySchemes` = one scheme,
  `s_token` in header, *"Access token generated in Minha Conta > Integracoes"*. And it is
  not a discovery API anyway: `GET /v1.6.0/events` is documented as *"Retorna uma lista
  paginada de eventos do produtor autenticado"* (the token owner's own events), with
  `published`, `from`, `timezone`, `sort`, `field_sort`, `page_size` (1–200), `cursor`,
  `fields`. So even with a token there is no "list events by city".
- **robots.txt: unreadable.** 503 for three different user agents, while normal pages
  answer 200 — no crawler directive can be obtained. Cloudflare sits in front (`cf-ray`
  response header, `window.__CF$cv$params` in the page), which is also why the 503 looks
  deliberate rather than broken.
- **ToS: unreadable from here.** `/termos-de-uso` → `302` → `https://termos-e-politicas.sympla.com.br/hc/pt-br`
  answers **403** (5,542 b / 5,670 b on retry), also with a browser `Accept` header. No licence, no data licence,
  no scraping clause was retrievable, so there is **no reuse grant**: consume facts plus
  links, never the `detail` prose (which is the organiser's marketing copy).
- **Rate limits: unknown**, none published in the OpenAPI and none hit here. Given no
  robots and no ToS, treat any bulk crawl as unbounded risk and cap it.

### 1.4 Stability

- The numeric event id is the key: `/evento/<slug>/<id>` resolves **by id, slug ignored**.
  Proven by accident — `/evento/tdc-experience-porto-alegre-2026/3063113` returned an
  unrelated "Curso de Energia Solar em Maringá" page with `og:url` rewritten to that course.
- `event.oldUrl` still carries the pre-2026 `/slug__id` form, and that is exactly the form
  in `sitemap-eventos.xml`, so old links stay valid — good for permalinks.
- `__NEXT_DATA__` survived on all three sampled event pages, but **not on every event page**:
  `3063113` has none (0 occurrences, `data-reactroot` renderer). It is also a versioned Next.js
  payload, so its shape can change with a deploy, though its *keys*
  (`startDateMultiFormat.ISO8601`, `eventsAddress.*`) are semantic, not hashed.
- Everything else is hashed: `/_next/static/chunks/0bf9dfc0-b0d6e8935b5b315d.js`, styled-components
  class names (`pn67h1f`, `qtfy415`). Card CSS selectors rot every deploy; parse
  `data-bannerid` / `data-name` / `data-testid="search-eventlist-container"` instead, or the
  `__NEXT_DATA__` blob on the detail page.
- The card date is human text with **no year** (`Sábado, 12 de Dez às 20:00`), and there is no
  `<time datetime>`: `grep -o 'datetime="'` = 0 on the listing. Any date from a listing card
  must be confirmed on the event page.

### 1.5 Verdict

**HTML scrape, two steps — viable, capped.** Step 1 walks
`/eventos/<category>` × `/eventos/<city>-<uf>` with `?page=N&sort=date` (≤136 results per
combination, 16 per page, no JS needed), filters on a tech signal, then step 2 fetches each
surviving event page for `__NEXT_DATA__`, which yields ISO dates with offset, venue, address,
city/UF, geo, image and organiser — and must degrade to `unknown` when a page carries no blob. It is *not* an API adapter: the only API needs a token and
returns the token holder's own events. Price/free, CFP and speakers are not obtainable at all
without a browser.

### 1.6 Sample events (field values actually extracted)

| Field | TDC Experience Porto Alegre 2026 | Tropical on Rails 2027 | DEXCONF 2027 |
| --- | --- | --- | --- |
| source URL | `https://www.sympla.com.br/evento/tdc-experience-porto-alegre-2026/3531744` | `…/evento/tropical-on-rails-2027/3609103` | `…/evento/dexconf-2027/3550524` |
| `id` | 3531744 | 3609103 | 3550524 |
| `name` | TDC Experience Porto Alegre 2026 | Tropical on Rails 2027 | DEXCONF 2027 |
| `startDate` | 2026-12-09T09:00:00-03:00 | 2027-03-18T08:00:00-03:00 | 2027-08-06T10:00:00-03:00 |
| `endDate` | 2026-12-10T20:00:00-03:00 | 2027-03-19T19:30:00-03:00 | 2027-08-07T19:00:00-03:00 |
| `city` / `state` | Porto Alegre / RS | São Paulo / SP | São Paulo / SP |
| `venue` | Centro de Eventos BarraShoppingSul, Av. Diário de Notícias 300, 90810-080 | Auditório Hotel Pullman - Vila Olímpia, Rua Olimpíadas 205, 04551-000 | Teatro FECAP, Av. da Liberdade 532, 01502-001 |
| `format` | in-person (`onlineInfo: null`) | in-person (`onlineInfo: null`) | in-person (`onlineInfo: null`) |
| `image` | `https://images.sympla.com.br/6afe094349512.jpg` | `https://images.sympla.com.br/6ae16fb927d02.png` | `https://images.sympla.com.br/6a89b33925d88.png` |
| organiser | Gradium Software e Comunicação (699837) | Tropical on Rails (14130704) | Mergo \| Escola de Design (950682), page slug `mergo` |
| **missing** | **price / `isFree`** — not in the HTML or `__NEXT_DATA__`; also no CFP, no speaker list, no organiser socials | same | same |

All three are also absent from `content/events/`, so each is a candidate — but per
`CURATION.md` the ticket price and the CFP window still need the organiser's own page
(`thedevconf.com`, `tropicalonrails.com`, `dexconf.com.br`), which Sympla cannot confirm.

---

## 2. confs.tech — the open source conference list

### 2.1 Public surface

The site is a Create-React-App SPA; the data is a **GitHub JSON corpus**, not a site feed.

| Probed URL | Status | Content-Type | Size | What it is |
| --- | --- | --- | --- | --- |
| `https://confs.tech/` | 200 | text/html; charset=utf-8 | 1,794 b | SPA shell: `<div id="root">`, `main.319cd6cb.js` |
| `https://confs.tech/robots.txt` | 200 | text/plain; charset=utf-8 | 113 b | `User-agent: * / Allow: /` + `Sitemap: https://confs.tech/sitemap.xml` |
| `https://confs.tech/sitemap.xml` | 200 | application/xml | 1,679 b | 10 URLs: `/` + 7 topic pages + `/pages/about`, `/pages/sponsorships` |
| `https://confs.tech/rss`, `/feed`, `/feed.xml`, `/calendar.ics`, `/brazil` | 200 | **text/html** | **1,794 b** | the SPA shell — a catch-all. Status 200 here is *not* evidence of a feed; only content-type and size are |
| `https://api.github.com/repos/tech-conferences/confs.tech` | 200 | application/json | — | frontend repo, MIT, `pushed_at 2026-11-27`, 106 forks, 16 open issues |
| `https://api.github.com/repos/tech-conferences/conference-data` | 200 | application/json | — | **data** repo, MIT, `pushed_at 2026-12-01T05:15:03Z`, default branch `main` |
| `https://raw.githubusercontent.com/tech-conferences/conference-data/main/conferences/2027/general.json` | 200 | text/plain; charset=utf-8 | — | the corpus, one plain JSON array per year × topic |
| `…/conferences/2027/data.json` | 200 | text/plain; charset=utf-8 | 9,879 b | — |

Layout: `conferences/<year>/<topic>.json`. GitHub tree API plus a `glob` over the clone: **323 JSON files**,
years 2013–2027, **33 topics** for 2026/2027 (`accessibility, android, api, clojure, cpp, css,
data, devops, dotnet, general, golang, graphql, groovy, haskell, ios, iot, java, javascript,
kotlin, leadership, networking, opensource, performance, php, product, python, rust, security,
sre, tech-comm, testing, typescript, ux`). The site itself exposes only 7 of those topics in
its sitemap (`/javascript`, `/ux`, `/ruby`, `/android`, `/ios`, `/python`, `/data`) and
paginates the rest client-side.

**Brazilian filter.** There is no site filter that survives a fetch (the SPA ignores paths), so
the filter is applied to the JSON: `record.country == "Brazil"`. It is an exact string, no
variants:

```bash
jq -r '.[] | select(.country=="Brazil") | .name' conferences/2027/*.json
```

Result over all 323 files: **50 records**, and by year
`2014:2, 2015:2, 2016:3, 2017:5, 2018:8, 2019:12, 2020:2, 2022:4, 2023:7, 2024:3, 2025:1, 2026:0, 2027:1`.
2026 is empty; the single 2027 record is GITEX AI LATAM.

### 2.2 Fields obtainable

Verified on 7,023 records: the top level is a plain array; 16 keys exist in the whole corpus,
by frequency —

`name 7023, url 7023, startDate 7023, endDate 7023, city 5789, country 5789, twitter 5225,
online 4403, locales 2916, cocUrl 2690, cfpUrl 2164, cfpEndDate 2131,
offersSignLanguageOrCC 421, mastodon 226, bluesky 201, discountCode 8`

| Our field | Source key | Notes |
| --- | --- | --- |
| `name` | `name` | e.g. `"Tropical on Rails"` style, no year, no city |
| `startDate` / `endDate` | `startDate`, `endDate` | **date only** `YYYY-MM-DD`, no time, no offset → `allDay: true` + `timezone: America/Sao_Paulo` |
| `city` | `city` | `"City, Country"` or `"City, ST"` — one string, mixed shape |
| `state` | — | **absent**: `country: "Brazil"` and `city: "São Paulo"` carry no UF; `CONTRIBUTING.md` asks for `City, Country` for non-US, so the UF is not written anywhere |
| `country` | `country` | `"Brazil"` |
| `format` | `online` | boolean; **hybrid is unrepresentable** (a hybrid edition must pick one) |
| `c4p.url`, `c4p.endDate` | `cfpUrl`, `cfpEndDate` | absolute URL + date; **no `cfpStartDate`** |
| `links` | `url` (official site), `cocUrl` | both absolute |
| organiser socials | `twitter` (handle), `mastodon`, `bluesky` | handles/hosts, not always the organiser's own account |
| `isFree` / `price` | — | **absent** |
| `venue` / address | — | **absent** |
| `image` | — | **absent** |
| speakers page | — | **absent** |
| slug / id | — | **absent**: no identifier; the permalink is the external `url` |
| misc | `locales` (`"EN,PT"`), `offersSignLanguageOrCC`, `discountCode` | useful for an "accessibility" note, not in our schema |

Editorial rules that bound what the corpus will ever contain (`CONTRIBUTING.md`): only
developer-focused conferences **with talks**, ≥3–4 talks by different companies; meetups, user
groups, hackathons, webinars and roadshows are explicitly excluded. That is why the Brazilian
count is what it is.

### 2.3 Access rules

- **MIT on both repositories** (`LICENSE.md` = the MIT text; GitHub API `license.spdx_id: MIT`,
  for `confs.tech` and `conference-data`). Attribution + licence text is required; reuse of
  facts is defensible and the licence covers the compilation.
- **No auth**; GitHub unauthenticated requests are limited to 60/hour per IP (the same ceiling
  `docs/CURATION.md` records for the `devopsdays` adapter) — set `GITHUB_TOKEN` to raise it.
  `raw.githubusercontent.com` is not subject to the API limit.
- `robots.txt`: allow all. No ToS page beyond the repos' `CODE_OF_CONDUCT.md` and
  `CONTRIBUTING.md`.

### 2.4 Stability

- Path scheme `conferences/<year>/<topic>.json` on `main`, no hashes, no version query. 14
  years of files with the same shape; the corpus is machine-validated in CI
  (`.github/workflows/validate_conferences.yml`, `scripts/conferences.test.ts`) and reordered
  by `scripts/reorderConferencesByDate.ts`, so key order is not something to rely on.
- The only hash in the stack is the site's own bundle (`/static/js/main.319cd6cb.js`) — it does
  not affect the data.
- Risk is editorial, not structural: a new topic file appears or a conference is deleted when
  its link rots (`scripts/removeBrokenLycheeLinks.ts`).

### 2.5 Verdict

**API adapter is technically clean but the yield is nil — not viable as a Brazilian source.**
50 Brazil records in 14 years, **0 for 2026** and 1 for 2027 (GITEX AI LATAM, filed under
`conferences/2027/data.json`; by its name and `gitexlatam.com` it reads as a trade show rather
than a developer conference — a judgement, not a field). Keep it as a corroboration/backfill
source only: it can confirm that a conference exists and give a `cfpUrl`/`cfpEndDate` pair,
never a Brazilian inventory.

### 2.6 Sample events (field values actually extracted)

| Field | GITEX AI LATAM | Devopsdays Belém (2025) | Python Brasil (2024) |
| --- | --- | --- | --- |
| file | `conferences/2027/data.json` | `conferences/2025/devops.json` | `conferences/2024/python.json` |
| `name` | GITEX AI LATAM | Devopsdays Belém | Python Brasil |
| `startDate` / `endDate` | 2027-03-16 / 2027-03-17 | 2025-06-07 / 2025-06-07 | 2024-10-16 / 2024-10-21 |
| `city` | São Paulo | Belém | Rio De Janeiro |
| `country` | Brazil | Brazil | Brazil |
| `online` | false | false | false |
| `url` | `https://www.gitexlatam.com` | `https://devopsdays.org/events/2025-belem/welcome/` | `https://2024.pythonbrasil.org.br` |
| `cfpUrl` / `cfpEndDate` | — | `https://www.papercall.io/devopsdays-belem-2025` / 2025-04-06 | — |
| `twitter` | — | — | `@pythonbrasil` |
| `locales` | EN | PT | EN,ES |
| **missing** | venue, price, image, UF, time, speaker page, CFP window | same | same |

None of the three is usable as an upcoming entry (two are past, the 2027 one is a trade show);
they are here to show the field coverage, not as candidates.

---

## 3. divulga.dev — www.divulga.dev

Re-probed to confirm `docs/research/2026-sources.md`; every number below was re-measured
today and matches it.

### 3.1 Public surface

Server-rendered Next.js HTML with URL-state filters; **no** structured-data surface.

| Probed URL | Status | Content-Type | Size | Rows (`class="evento-row"`) |
| --- | --- | --- | --- | --- |
| `https://www.divulga.dev/` | 200 | text/html; charset=utf-8 | 37,074 b | 6 |
| `https://www.divulga.dev/?quando=proximos` | 200 | text/html | 37,137 b | 6 |
| `https://www.divulga.dev/?quando=passados` | 200 | text/html | 165,967 b | **85** |
| `https://www.divulga.dev/?uf=SP` | 200 | text/html | 30,306 b | 2 |
| `https://www.divulga.dev/?uf=BA` | 200 | text/html | — | 1 |
| `https://www.divulga.dev/?tipo=hibrido` | 200 | text/html | — | 2 |
| `https://www.divulga.dev/?tipo=online` | 200 | text/html | 26,325 b | 0 (no upcoming online event) |
| `https://www.divulga.dev/?gratuito=1` | 200 | text/html | — | 5 |
| `https://www.divulga.dev/?gratuito=true` | 200 | text/html | — | 6 (the value is not strictly parsed) |
| `https://www.divulga.dev/?q=python` | 200 | text/html | 26,149 b | 0 — indistinguishable from "param inert" |
| `https://www.divulga.dev/eventos/devopsdays-salvador-2026` | 200 | text/html | 38,940 b | detail page |
| `https://www.divulga.dev/robots.txt` | **404** | text/html | 25,161 b | — |
| `https://www.divulga.dev/sitemap.xml` | **404** | text/html | 25,161 b | — |
| `https://www.divulga.dev/eventos/devopsdays-salvador-2026.ics` | **404** | text/html | — | no per-event calendar file |

Zero `application/ld+json`, zero `<time>` elements, zero `datetime="` attributes, zero
`<img>` on the home page and on the detail page — so **no machine-readable date, no image**.
Chunks are hashed (`/_next/static/chunks/255-98a0bdaa30757bda.js`), the HTML contract is not.

**Brazilian filter:** the whole site is Brazil (`divulga.dev — eventos tech do Brasil`), so the
country filter is the site itself. The narrowest exact query that still returns Brazilian rows:

```
https://www.divulga.dev/?uf=SP&quando=proximos
```

### 3.2 Fields obtainable

Row (`a.evento-row`): day block + short month, `<h3>` title, `Cidade - UF`, a
`Presencial|Online|Híbrido` chip, an optional `Grátis` chip, tech-tag chips, `href="/eventos/<slug>"`.

| Our field | Where | Observed value |
| --- | --- | --- |
| `name` | `<h3>` in the row / detail `<h1>` | `DevOpsDays Salvador 2026` |
| `startDate` / `endDate` | row day block (`5`, `5–6`) + month (`dez`), **no year**; detail page prints the year (`5 dez 2026`) | 2026-12-05 |
| time | — | **absent**: no time anywhere |
| `timezone` | — | **absent**; `America/Sao_Paulo` is an inference |
| `city`, `state` | `Onde` / row `Cidade - UF` | `Salvador`, `BA` |
| `venue` | prose only (`Auditório da UCSAL, em Pituaçu`) | **not a field** — a lead for a human, not a value |
| `format` | chip | `Presencial` / `Híbrido` / `Online` → the only source of the three that can express hybrid cleanly |
| `isFree` | `Grátis` chip | present/absent |
| `price` | — | **absent** when not free |
| `links[0].url` | `Site oficial` anchor | `https://devopsdays.org/events/2026-salvador/welcome/` |
| `categories` | `Categorias` facets | `Carreira & Comunidade`, `DevOps & Cloud` (their taxonomy, not ours) |
| tech tags | `Tecnologias` | `CI/CD`, `Cloud`, `Comunidade`, `DevOps`, `SRE` |
| `c4p` | — | **absent** |
| `image` | — | **absent** |
| speakers | — | **absent** |
| organiser socials | — | **absent** |
| `slug` | `/eventos/<slug>` | `devopsdays-salvador-2026` — no numeric id behind it |

### 3.3 Access rules

- **robots.txt 404, no ToS, no licence.** `/termos`, `/privacidade`, `/sobre`, `/legal`,
  `/contato` were all 404 in the previous pass and `/robots.txt` is still 404
  (`curl -w '%{http_code}'` above). No reuse grant: default all rights reserved.
- **No auth, no rate limit observed** across the probes above. The 85-row past listing is a
  single server-rendered page, so the whole 2026 archive is two requests.
- Consume **facts plus links**. Their `Sobre o evento` paragraph is the organiser's copy —
  `CURATION.md` requires a body written in pt-BR, so never paste it.

### 3.4 Stability

- The HTML contract is small and semantic: `a.evento-row` on lists, `/eventos/<slug>` on
  detail, `Cidade - UF` and the format chip as visible text. No `data-` hooks, so it depends on
  those class names surviving a restyle.
- **No numeric id**: the slug is the primary key, and it is authored, so a title fix breaks a
  URL (their `tdcx-porto-alegre` page has no `-2026` suffix, unlike most 2026 slugs).
- Next.js chunk names are hashed and change per deploy; nothing in the data depends on them.
- Row dates have no year and no `<time>`; the year must come from the detail page (extra fetch
  per row) or from the `?quando=proximos` window, never from arithmetic.

### 3.5 Verdict

**HTML scrape — viable, second-tier.** SSR means no JS: 6 upcoming rows on one request, 85 past
rows on another, `?uf=`, `?tipo=`, `?gratuito=` all server-side. It is the only source in this
group that expresses **hybrid** properly and the only one with a working `Grátis` flag. But it
is an aggregator, so `CURATION.md` still says take the organiser page for date/time, venue and
price; the value here is discovery plus the format/free/city facts.

### 3.6 Sample events (field values actually extracted)

| Field | DevOpsDays Salvador 2026 | TDCX Porto Alegre | 307 Temporary Security Conference 2026 |
| --- | --- | --- | --- |
| source URL | `https://www.divulga.dev/eventos/devopsdays-salvador-2026` | `https://www.divulga.dev/eventos/tdcx-porto-alegre` | `https://www.divulga.dev/eventos/307-temporary-security-conference-2026` |
| `name` | DevOpsDays Salvador 2026 | TDCX Porto Alegre | 307 Temporary Security Conference 2026 |
| `startDate` / `endDate` | 2026-12-05 / 2026-12-05 (`5 dez 2026`) | 2026-12-09 / 2026-12-10 (`9–10 dez`) | 2026-12-05 / 2026-12-06 (`5–6 dez`) |
| `city` / `state` | Salvador / BA | Porto Alegre / RS | São Paulo / SP |
| `format` | in-person (`Presencial`) | **hybrid** (`Híbrido`) | in-person (`Presencial`) |
| `isFree` | true (`Grátis`) | unknown (no chip) | unknown (no chip) |
| `links[0].url` | `https://devopsdays.org/events/2026-salvador/welcome/` | **unknown** — the page publishes no `Site oficial` link | unknown in the row; presence not checked |
| categories / tags | Carreira & Comunidade, DevOps & Cloud · CI/CD, Cloud, Comunidade, DevOps, SRE | — | — |
| **missing** | time, timezone, venue (prose only: "Auditório da UCSAL, em Pituaçu"), price, image, CFP, speaker page | official link, venue, price | price, venue |

`DevOpsDays Salvador 2026` and `DevOpsDays Recife 2026` overlap the `devopsdays` adapter's own
feed, so one discovery run must dedupe across `devopsdays`, `divulga` and Sympla.

---

## What this changes for the plan

- **Sympla is the only source here with a real field payload**, and it is a two-step scrape:
  category × city listing (`?page=N`, hard cap ~136) for candidates, then the event page's
  `__NEXT_DATA__` for ISO dates with offset, venue, address, city/UF, geo and image. It never
  gives price, CFP or speakers, and its category pages are polluted, so a tech signal filter
  is mandatory. Its public API is a dead end for discovery: `s_token` auth and
  producer-scoped.
- **confs.tech is a licensed, clean, well-shaped corpus with almost no Brazil in it** — 0
  records for 2026, 1 for 2027. Worth an adapter only as a CFP/backfill corroborator, at which
  point the `cfpUrl`/`cfpEndDate` pair is the actual prize.
- **divulga.dev stays second-tier but necessary**: 6 upcoming / 85 past 2026 rows in two
  requests, the only clean `hybrid` and `Grátis` flags in the group, and the best date ranges —
  but no year on rows, no time, no venue field, no image.
- Across the three, only Sympla publishes a datetime with a timezone offset. Everything else
  lands as `allDay: true` with `timezone: America/Sao_Paulo` until an organiser page confirms a
  time — which is exactly the `CURATION.md` step 2 that this research does not replace.
