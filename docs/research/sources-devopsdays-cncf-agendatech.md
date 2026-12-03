# Research: DevOpsDays, CNCF community, and agenda-tech-brasil's submission queue

Gathered on 2026-12-02 by the research sub-agent. Group: **DevOpsDays** (`devopsdays/devopsdays-web`
+ `devopsdays.org` pages), **CNCF community** (`community.cncf.io`, `community2.cncf.io`, Bevy) and
**agenda-tech-brasil** (`src/db/database.json` *plus* its open issues, PRs and branches).

Method: read `shared/event-schema.ts` and `docs/CURATION.md` first, then probed with `curl` and read
the existing adapters (`scripts/ingest/adapters/devopsdays.ts`, `cncf.ts`). Every remote file was
fetched into `/tmp` (`/tmp/dd/*.yml`, `/tmp/cncf-*.json`, `/tmp/atb-issues.json`); the agenda-tech-brasil
clone reused from the earlier session is `/tmp/agenda-tech-brasil` at `86a7496`. Nothing was written to
the repo except this file.

Nothing here is verified against the organiser's page except where a sample says so: `CURATION.md`
step 2 still applies before any of this becomes a `content/events/` file.

Field names used below are ours (`shared/event-schema.ts`); values are quoted exactly as the source
writes them, including its typos.

---

## 1. DevOpsDays — github.com/devopsdays/devopsdays-web and devopsdays.org

### 1.1 Public surface

| Probe | Status | Content-Type | Result |
| --- | --- | --- | --- |
| `https://devopsdays.org/robots.txt` | 200 | `text/plain; charset=UTF-8` | 118 bytes: `User-Agent: *`, `Disallow:` (empty), `Sitemap: https://www.devopsdays.org/sitemap.xml` |
| `https://devopsdays.org/sitemap.xml` | 200 | `application/xml` | 1 174 431 bytes, **13 745** `<loc>`, **13 670** under `/events/` (`grep -o '<loc>https://devopsdays.org/events/' \| wc -l`) |
| `https://devopsdays.org/events/` | 200 | `text/html; charset=UTF-8` | 59 770 bytes; plain index of `<a href=/events/YYYY-city class=events-page-event>City</a>` — **678** unique year-city links (`grep -oE 'href=/events/20[0-9]{2}-[a-z0-9-]+' \| sort -u \| wc -l`) |
| `https://devopsdays.org/events/2026-salvador/welcome/` | 200 | `text/html; charset=UTF-8` | 13 461 bytes, the edition page (date, venue, address in the masthead) |
| `https://devopsdays.org/events/2026-recife/` | 200 | `text/html; charset=UTF-8` | 825 bytes, a `<meta http-equiv=refresh>` stub → `/events/2026-recife/welcome/` |
| `https://raw.githubusercontent.com/…/main/data/events/2026/salvador/main.yml` | 200 | `text/plain; charset=utf-8` | 9 422 bytes, the machine-readable source of truth |
| `https://api.github.com/repos/devopsdays/devopsdays-web` | 200 | `application/json; charset=utf-8` | `stars 193`, `forks 716`, `pushed_at 2026-12-01T23:16:17Z`, `archived false`, `license "Other"`, `size 4 352 082 KB` |
| `https://api.github.com/repos/…/contents/data/events/2026` | 200 | `application/json` | **54** city directories; `2027` has **15** |
| `https://devopsdays.org/index.json`, `/events/index.json` | **404** | `text/html` | no JSON feed exists |
| `https://devopsdays.org/index.xml`, `/events/index.xml` | 200 | `application/xml` | 14 474 619 bytes, **13 715** items — page-level RSS whose `pubDate` is the page build date, not the event date |
| `/events/2026-salvador/index.ics`, `/icalendar/`, `/welcome/index.ics` | **404** | `text/html` | no ICS, and the welcome page contains no `.ics`/`calendar` link (`grep -oiE 'href="[^"]*(calendar\|ical\|ics)[^"]*"' /tmp/dd-recife.html` → empty) |
| `https://devopsdays.org/events/2026-recife/welcome/` JSON-LD | — | — | **0** `application/ld+json` blocks; `og:image` is the global `https://www.devopsdays.org/img/sharing.jpg`, not the edition's |

So: no API, no feed, no JSON-LD, no ICS. Two usable surfaces — the **YAML in git** (structured, licensed)
and the **HTML index** (cheap discovery, no rate limit). `/index.xml` is not a feed in any useful sense.

### 1.2 Fields obtainable (from `main.yml`, verified on 16 Brazilian files)

`main.yml` keys present across the 2026/2027 Brazilian editions
(`grep -oE '^[a-z_]+:' /tmp/dd/*.yml | sort -u`):

| Source key | Ours | Notes from the data |
| --- | --- | --- |
| `name`, `year`, `city` | `slug`, `startDate` year, `city` | `name` is `"2026-salvador"`; `city` is the display name (`"Belém"`, `"São Paulo"`, `"Vitoria"` — accents inconsistent) |
| `startdate`, `enddate` | `startDate`, `endDate` | real offsets: **11 of 13** dated files `-03:00`, one `+00:00` (2026-florianopolis), one `+03:00` (2026-natal — wrong sign, organiser typo) |
| — | `timezone` | no key; `America/Sao_Paulo` is an inference, and it contradicts `+00:00`/`+03:00` when the organiser typed those |
| `location` | `venue` | documented as "defaults to city": meaningless when equal to `city` |
| `location_address` | `venue` detail, `state` | UF only when the address carries it: `"… Recife - PE, 52010-210"` yes; `"Av. Prof. Pinto de Aguiar, 2589, Pituaçu, Salvador"` (Salvador 2026) **no** → `state: null` |
| — | `country` | **no country field in the repo**; Brazil = city-slug list or `coordinates` |
| `coordinates` | (Brazil check) | present in only **6 of 16** BR files (`grep -l '^coordinates: *"' \| wc -l`) |
| `cfp_link`, `cfp_date_start`, `cfp_date_end`, `cfp_date_announce` | `c4p.url`, `c4p.startDate`, `c4p.endDate` | `cfp_date_announce` has no home in our schema |
| `registration_link`, `registration_date_start/end`, `registration_closed` | `tickets.url`, `tickets.startDate/endDate`, `tickets.available` | link often empty (Belém, Feira de Santana, Natal) |
| — | `isFree`, `price` | **absent from every file** (`grep -riE '^(price\|free\|valor\|gratuit\|cost)' /tmp/dd/` → nothing). Price only exists on the ticketing page (see 1.7, Vitória) |
| — | `format` | **no key**: `audience_type`/`virtual` do not exist in this repo, so every edition looks in-person; a virtual edition would be mislabelled |
| `event_logo`, `masthead_background` | `image.src` | relative filename (`"logo.png"`), site-absolute path (`"/events/2026-natal/logo-square.jpg"`) or nothing; real bytes live in `static/events/<year>-<city>/`. **9 of 13 values 404** — see 1.4 |
| `event_twitter`, `event_social_{twitter,linkedin,instagram,youtube,mastodon,bsky,slack,listserv}`, `organizer_email` | `links[]` | handles vs URLs mixed: `event_social_youtube: "devopsdaysfloripa"` is a handle, `event_social_instagram` is a URL |
| `program[]`, `team_members[]`, sponsors (`id`/`level`) | speakers, `links[]` | per-talk `date`/`start_time`/`end_time`; speaker pages exist as `/events/<year>-<city>/speakers/<slug>/` in the sitemap |
| — | `slug` / permalink | `https://devopsdays.org/events/<year>-<city>/welcome/` (canonical is `/events/<year>-<city>/`) |

`data/events/<year>/<city>/` holds **only** `main.yml` in the four directories listed via the API
(`2026/recife`, `2026/juiz-de-fora`, `2026/salvador`: one file each) — images are not beside it.

### 1.3 Access rules

- **Licence: Apache-2.0.** `https://raw.githubusercontent.com/devopsdays/devopsdays-web/main/LICENSE`
  (200, 1 096 bytes) reads `Copyright [2016-2021] [devopsdays] — Licensed under the Apache License,
  Version 2.0`. This is the only source in this group with an explicit reuse grant; the GitHub API
  summarises it as `"Other"` because the file also bundles bootstrap/whitespace notices.
- **robots.txt is a full allow** (`Disallow:` empty) and publishes the sitemap. `Crawl-delay` is unset.
- **No auth needed** for the site, `raw.githubusercontent.com`, or the sitemap.
- **Rate limit is the GitHub *API* only**: `https://api.github.com/rate_limit` → `{"limit":60}` per hour
  unauthenticated (observed `remaining 56` after 4 calls, `42` at the end of this session).
  `raw.githubusercontent.com` and `devopsdays.org` are not API-quota counted, so a design that
  discovers from `/events/` (HTML) or `sitemap.xml` and fetches only `main.yml` needs **zero** API calls.
- Bulk reuse of the facts is defensible: Apache-2.0 covers the data files, and each record is bare fact
  (name, dates, venue, links). Attribution belongs in `sources[]`.

### 1.4 Stability

- **URL scheme is stable and mnemonic**: `/events/<year>-<city>/` with `/welcome/`, `/location/`,
  `/program/<slug>/`, `/speakers/<slug>/`, `/sponsor/`, `/contact/`, `/conduct/` beneath it
  (sitemap `2026-` entries). The 678-link `/events/` index spans 2016 → 2027.
- **YAML shape is stable**: every key carries an inline comment explaining itself, and the file has a
  documented migration policy (`# Note: we allow YYYY-MM-DD for backward compatibility`).
- **Asset URLs are not stable.** Data value → served URL is `https://devopsdays.org/events/<year>-<city>/<basename>`,
  and the bytes are only there when someone committed them to `static/` (13 values probed, 4 answered 200):
  `2026-brasilia/logo.png` 200, `2026-brasilia/background.jpg` 200, `2026-natal/cartao-postal.png`
  200 (2 111 675 bytes), `2026-recife/background.jpg` 200 (616 450 bytes); **404** for
  `2026-campinas/logo.png`, `2026-feira-de-santana/logo.png`, `2026-juiz-de-fora/logo.png`,
  `2026-juiz-de-fora/vista_do_centro_de_juiz_de_fora-mg.png`, `2026-natal/logo-square.jpg`,
  `2026-recife/logo.png`, `2026-florianopolis/header.jpeg`, `2027-belo-horizonte/capa-dod-1.png`,
  `2027-florianopolis/header.jpeg`. `event_logo` is a 404 generator; `masthead_background` is the only
  value that survives.
- **Data quality is organiser-dependent**, and it decays silently: 3 of 16 files have no `startdate`
  (2026-campinas, 2026-sao-paulo, 2027-florianopolis), and the offset typos above travel into our
  `startDate` verbatim.

### 1.5 Verdict

**API adapter — keep `devopsdays`, it is the best source in the group** (structured YAML, Apache-2.0,
no rate limit on the path that matters). Concretely:

1. **Image**: read `masthead_background`, resolve `basename` against
   `https://devopsdays.org/events/<year>-<city>/`, and `HEAD` it — emit only on 200. Never `event_logo`.
2. **Timezone**: keep the published offset in `startDate` but do not pair it with
   `timezone: America/Sao_Paulo` when the offset is not `-03:00` (2026-natal `+03:00`,
   2026-florianopolis `+00:00`); flag those editions for human verification instead of writing a
   self-contradicting record.
3. **Format**: no field exists, so `in-person` is an assumption — say so in `notes`, do not silver-plate it.
4. **Price**: only from `registration_link`'s ticketing page (Vitória 2027 shows `R$ 280,00` / `R$ 140,00`
   in `/tmp/dd-tix.html`) — a second fetch per event, i.e. curation, not ingest.
5. **Discovery**: prefer the `/events/` HTML index or `sitemap.xml` over `contents/data/events/<year>`
   to drop the 60-requests/hour dependency entirely.

### 1.6 Brazilian filter (exact query)

The repo has **no country field and no query API**. The two things that work today:

```bash
# discovery without the GitHub API quota (0 requests of the 60/h)
curl -sS https://devopsdays.org/events/ \
  | grep -oE 'href=/events/20[0-9]{2}-[a-z0-9-]+' | sed 's#href=/events/##' | sort -u
# 678 links, then intersect with the curated slug list

# per-edition truth
curl -sS https://raw.githubusercontent.com/devopsdays/devopsdays-web/main/data/events/2027/vitoria/main.yml
```

Brazilian directories present on 2026-12-02 — **2026 (12)**: belem, brasilia, campinas, curitiba,
feira-de-santana, florianopolis, juiz-de-fora, natal, recife, rio-de-janeiro, salvador, sao-paulo;
**2027 (4)**: belo-horizonte, curitiba, florianopolis, vitoria. All 16 are already covered by
`BR_CITY_SLUGS` in `scripts/ingest/adapters/devopsdays.ts` — no gap to patch, but a new city is invisible
until someone edits that list, which is the adapter's stated discovery boundary.

### 1.7 Three samples, extracted

All values from `data/events/<year>/<city>/main.yml`; "verified on page" means the welcome page shows it.

| Field | **DevOpsDays Salvador 2026** | **DevOpsDays Recife 2026** | **DevOpsDays Vitória 2027** |
| --- | --- | --- | --- |
| source | `…/2026/salvador/main.yml` (HTTP 200) | `…/2026/recife/main.yml` (200) | `…/2027/vitoria/main.yml` (200) |
| name | `city: "Salvador"`, `year: "2026"` | `city: "Recife"` | `city: "Vitoria"` (page address says `Vitória`) |
| startDate / endDate | `2026-12-05T08:00:00-03:00` → `2026-12-05T18:00:00-03:00` | `2026-12-12T08:00:00-03:00` → `18:00:00-03:00` | `2027-01-23T09:00:00-03:00` → `18:00:00-03:00` |
| timezone | none in source; offset `-03:00` | none; `-03:00` | none; `-03:00` |
| city / state | Salvador / **unknown** (address has no UF) | Recife / `PE` (from `… - Derby, Recife - PE, 52010-210`) | Vitória / `ES` |
| venue | `Auditório da UCSAL` (verified on page) | `UNINASSAU Graças - Bloco B, Auditório Roque de Brito` (verified) | `Vitória Grand Hall` (verified) |
| address | `Av. Prof. Pinto de Aguiar, 2589, Pituaçu, Salvador` | `R. Guilherme Pinto, 400 - Derby, Recife - PE, 52010-210` | `R. Dr. João Carlos de Souza, 55 - Santa Luíza, Vitória - ES, 29045-410` |
| format | no field → in-person assumed | no field → in-person | no field → in-person |
| isFree / price | **unknown** (`registration_link: ""`) | **unknown** (even3 page not probed for price) | **unknown** in `main.yml`; `tickets.devopsdays.org/devopsdays-vitoria/vix-2027/` (200) shows `R$ 280,00` and `R$ 140,00` |
| tickets | none published | `https://www.even3.com.br/devopsdays-recife-770771/` (200) | `https://tickets.devopsdays.org/devopsdays-vitoria/vix-2027/` (200) |
| c4p | `https://talks.devopsdays.org/devopsdays-salvador-2026/` (200), `cfp_date_start "2026-04-04T8:00:00-03:00"` (single-digit hour) → `cfp_date_end 2026-08-31T23:59:00-03:00`, announce `2026-09-30` | `https://talks.devopsdays.org/devopsdays-recife-2026/`, `2026-04-01` → `2026-08-31T23:59:59-03:00` | `https://talks.devopsdays.org/devopsdays-vitoria-2027/` (200), `2026-11-19` → `2026-12-09T23:59:00-03:00` (closed; page still shows `CFP OPEN`) |
| image | **none** (`event_logo`/`masthead_background` absent) | `masthead_background: "background.jpg"` → 200, 616 450 bytes; `event_logo: "logo.png"` → **404** | **none** |
| socials | `event_twitter: devopsdaysssa`, `event_social_linkedin`, `_slack`, `_youtube` | `event_social_linkedin: https://www.linkedin.com/company/devopsdaysrec/?viewAsMember=true` | — (only `event_twitter` inherited default) |
| speakers / agenda | `program[]` with per-talk times; sitemap has `/events/2026-salvador/program/jeferson-noronha/` | `program[]`, `/speakers/` nav element | `nav_elements` lists `propose`, `program`, `speakers` |
| permalink | `https://devopsdays.org/events/2026-salvador/welcome/` | `…/2026-recife/welcome/` | `…/2027-vitoria/welcome/` |
| **missing field** | **price, image, state** | **price, image (logo), attendees' time** | **image, `state` in page text is fine but city lacks the accent** |

Coordinates: Salvador **absent** (slug-only Brazil check), Recife `-8.054505464592129, -34.902106782252645`,
Vitória `-20.292398840667026,-40.299710299999994`.

---

## 2. CNCF community — community.cncf.io, community2.cncf.io (Bevy)

### 2.1 Public surface

`community.cncf.io` is now a redirector: `curl -sS -o /dev/null -w '%{redirect_url}'` on
`https://community.cncf.io/api/chapter_slim/` → `https://cncf.redirects.ocgroups.dev/api/chapter_slim/`,
and `curl -sSL` lands on `https://community2.cncf.io/api/chapter_slim/` (200, `application/json`).

| Probe | Status | Content-Type | Result |
| --- | --- | --- | --- |
| `https://community2.cncf.io/robots.txt` | 200 | `text/plain; charset=utf-8` | 4 057 bytes; `User-agent: *` → `Disallow: /health/ /accounts/ /api/ /newsletter/ /gql/ /triggers/ /u/ /viewserver-health/`, `Crawl-delay: 2` — repeated for GPTBot, ClaudeBot, PerplexityBot, Google-Extended, Amazonbot, Applebot-Extended, cohere-ai, … |
| `https://community2.cncf.io/sitemap.xml` | 200 | `application/xml` | 10 494 bytes, `<sitemapindex>` with **78** children: `sitemap-chapters.xml`, `sitemap-pages.xml`, `sitemap-forums.xml` and **75** `sitemap-events-<YYYY-MM>.xml` (2021-01 … 2027-04) |
| `https://community2.cncf.io/sitemap-events-2026-09.xml` | 200 | `application/xml` | 7 `<loc>`, one of them `…/events/details/cncf-kcd-brasil-presents-kcd-sao-paulo-2026/` |
| `https://community2.cncf.io/sitemap-chapters.xml` | 200 | `application/xml` | 62 `<loc>`, chapter landing pages (`/kcd-argentina/`, …) |
| `https://community2.cncf.io/api/chapter_slim/` | 200 | `application/json` | 148 880 bytes, `count: 62`, `page_size: 500` |
| `https://community2.cncf.io/api/event_slim/for_chapter/410/` | 200 | `application/json` | 31 438 bytes, `count: 6` |
| `https://community2.cncf.io/api/event_slim/` | 200 | `application/json` | 1 172 594 bytes, `count: 917`, page 2 → 417 records, so the whole feed is 2 requests |
| `https://community2.cncf.io/api/search/event/?q=brasil&page_size=10` | 200 | `application/json` | 9 021 bytes, `count: 6` — **the richest event objects** |
| `https://community2.cncf.io/api/search/chapter/?q=brasil` | 200 | `application/json` | 1 010 bytes, `count: 1` (KCD Brasil, id 410) |
| `https://community2.cncf.io/api/chapter/`, `/api/chapter/410/` | **403** | `application/json` | `{"detail":"You do not have permission to perform this action."}` — 63 bytes; auth required |
| `https://community2.cncf.io/e/mgmt6f/` | 200 | `text/html` | short link, 6-char opaque id, 301/rewrite to `/events/details/cncf-kcd-brasil-presents-kcd-sao-paulo-2026/` (877 762 bytes) |
| event details page JSON-LD | — | — | exactly **1** `application/ld+json` `@type: Event` block |
| `/terms/`, `/code-of-conduct/`, `/api/docs/` | **404** | `text/html` | no terms page, no API docs on the site |

**This is a real, documented API**, not just site XHR: Bevy publishes
`help.bevy.com/hc/en-us/articles/44568356700311-Find-chapters-and-events-with-the-public-API`, which names
`/api/search/chapter/`, `/api/search/event/`, `/api/chapter/`, `/api/event/`, `/api/chapter/{id}/`,
`/api/event/{id}/`, paging via `page`/`page_size`, `links.next`, `q`/`latitude`/`longitude`/`around_radius`/
`status`/`chapter`/`region_id` filters, a **50 req/min** ceiling on `/api/search/**`, `429` + `Retry-After`,
and `Authorization: Token <api key>` "when the endpoint needs it"
(`help.bevy.com/hc/en-us/articles/20800961964695-Using-public-Bevy-APIs`).

**But `robots.txt` disallows `/api/` and `/gql/` for every user agent, `*` included.** The adapter that
ships today (`scripts/ingest/adapters/cncf.ts`) calls `/api/chapter_slim/` and
`/api/event_slim/for_chapter/<id>/`, i.e. it is on the disallowed side. That is a decision to make
explicitly (ask CNCF, or move to the HTML surface), not something to leave undocumented.

### 2.2 Fields obtainable

From the **search** document (best coverage; keys:
`objectID, id, chapter_id, chapter_city, chapter_country_code, chapter_location, chapter_title,
chapter_url, chapter_is_private, _geoloc, event_type*, relative_url, url, picture_url, start_date_iso,
end_date_iso, title, description_short, venue_name, venue_address, venue_city, venue_zip_code,
hide_location, banner, event_timezone, audience_type, event_type_rsvp_only, virtual_event_type,
cropped_banner_url`):

| Ours | Field | Quality |
| --- | --- | --- |
| `name` | `title` | good |
| `startDate`/`endDate` | `start_date_iso`/`end_date_iso` | strings **with offset** (`2026-09-26T08:00:00-03:00`) |
| `timezone` | `event_timezone` | present, but wrong in the wild: `America/Argentina/Catamarca` for a 2022 Brazilian event (id 4331) |
| `format` | `audience_type` | `Hybrid` / `In-person` / `Virtual` → clean 3-way map |
| `city` | `venue_city` (+ `chapter_city`) | good |
| `state` (UF) | — | **no UF anywhere**; `chapter_location` is free text `"São Paulo, SP (BR)"`, `venue_zip_code` exists but no region code |
| `venue` | `venue_name`, `venue_address`, `venue_zip_code` | good for physical events; `null` for virtual ones |
| `isFree`/`price` | — (API) | only in the page's JSON-LD `offers` (`price`, `priceCurrency: BRL`, `availability`, `validFrom`/`validThrough`) |
| `tickets.url` | `custom_tickets_url` (event_slim) | often `""`; `offers[].url` falls back to the details page |
| `c4p` | — | **absent from every surface**, including the JSON-LD |
| `image.src` | `banner` / `picture_url` / `cropped_*` (Cloudinary with `f_auto,q_auto` transforms) / JSON-LD `image[]` | good, but CDN-transformed URLs |
| speakers | JSON-LD `performer[]`, `organizer[]` (name, jobTitle, image) | inline people, no separate speakers page per our schema |
| `slug` | `url` (pretty, stable) and `static_url` in event_slim = `/e/<6 chars>/` | use the pretty one |
| `country` | `chapter_country_code` (`BR`) + JSON-LD `addressCountry` | **`addressCountry` is unreliable**: KCD Floripa Brasil 2024 says `"addressCountry": "US"`, `"addressRegion": "SP"` for a Florianópolis venue |

### 2.3 Access rules

- **robots.txt: `/api/` and `/gql/` disallowed**, `Crawl-delay: 2`. Everything else — including
  `/events/details/…` and the sitemaps — is allowed.
- **No published data licence**, no terms page (`/terms/` 404), no code of conduct page (404). The only
  legal link on an event page is `https://www.linuxfoundation.org/privacy/`. Default: no reuse grant for
  bulk copying; facts plus a link is defensible, mirroring their prose is not.
- **Auth**: anonymous works on `chapter_slim`, `event_slim`, `event_slim/for_chapter/<id>`,
  `search/event`, `search/chapter`; `chapter/` and `chapter/{id}/` answer **403**.
  Bevy documents `Authorization: Token` for endpoints that need it, and a 50 req/min ceiling on
  `/api/search/**` — so the search route is rate-limited even when anonymous.
- The site's own filters do not include a country parameter: `?chapter_country_code=BR` and `?chapter=410`
  are **ignored** (`/api/search/event/?chapter=410` → `count: 917`, the whole corpus), while
  `?status=upcoming` is honoured (`count: 7`). Brazil must be filtered client-side on
  `chapter_country_code`/`chapter_title`.

### 2.4 Stability

- `/api/*` JSON is paged and versioned by shape only (`count`, `links.{next,previous}`, `pagination`,
  `results`), no version header in the anonymous responses; Bevy documents an `Accept version` header
  as optional. The documented status-code contract makes breakage detectable (403/429 are distinct).
- `/e/<6 chars>/` is opaque and must not be stored as the permalink; `/events/details/<chapter-slug>-presents-<event-slug>/`
  is the stable one and is what the sitemaps publish.
- **Sitemap month files are the stable discovery surface** and the only one robots allows: 75 files,
  1–19 `<loc>` each, name `sitemap-events-<YYYY-MM>.xml` where the month is the **event's** month
  (checked: `2024-02` → `/kcd-brasil-sao-paulo-2024/`, `2024-12` → `/kcd-floripa-brasil-2024/`,
  `2025-03` → `/kcd-rio-de-janeiro-brasil-2025/`).
- Cloudinary asset URLs contain transforms, not hashes — stable enough, but they are third-party CDN links.

### 2.5 Verdict

**HTML + JSON-LD scrape, discovered through the sitemaps — or needs auth/permission for the API.**
The JSON-LD block is the single best machine-readable event object in this whole research (venue, price
in BRL, speakers, format, image), but it lives on an 877 KB page, so it costs one heavy fetch per event.
The API would be better and is documented, yet `/api/` is robots-disallowed and there is no licence:
either ask CNCF/Bevy for written permission, or use `sitemap-events-*.xml` → `/events/details/…` → JSON-LD.

Steady state: **no upcoming Brazilian edition exists right now.** Chapter 410 has 6 events, the newest
`2026-09-26`; the only future entries in the whole 917-event feed are CNCF webinars plus KCD Panama
(2027-01-22), KCD Florida (2027-02-19) and KCD Washington DC (2027-04-13). The adapter's value is
therefore a watch: it must notice the day chapter 410 gains a 2027 edition.

### 2.6 Brazilian filter (exact query)

```bash
# documented + anonymous, richest objects, 50 req/min ceiling; /api/ is robots-disallowed
curl -sS 'https://community2.cncf.io/api/search/event/?q=brasil&page_size=10'   # count: 6, all chapter "KCD Brasil"
curl -sS 'https://community2.cncf.io/api/search/chapter/?q=brasil'              # count: 1 → id 410
curl -sS 'https://community2.cncf.io/api/event_slim/for_chapter/410/'           # count: 6

# robots-allowed alternative: sitemap → details page → JSON-LD
curl -sS https://community2.cncf.io/sitemap.xml | grep -o '<loc>[^<]*sitemap-events[^<]*'
curl -sS https://community2.cncf.io/sitemap-events-2026-09.xml | grep -o '<loc>[^<]*kcd-brasil[^<]*'
```

There is **no country/state filter parameter**. The intersection that yields Brazil is
`chapter_title == "KCD Brasil"` or `chapter_country_code == "BR"` applied client-side — both present in
search results, neither a request parameter.

Chapters: `chapter_slim` returns **62** chapters, of which the only Brazilian one is
`id 410, title "KCD Brasil", country "BR", city "São Paulo", chapter_location "São Paulo, SP (BR)",
url https://community2.cncf.io/kcd-brasil/`.

### 2.7 Three samples, extracted

| Field | **KCD São Paulo 2026** (id 12781) | **KCD Floripa Brasil 2024** (id 9860) | **KCD Rio de Janeiro Brasil 2025** (id 10286) |
| --- | --- | --- | --- |
| search API | `start_date_iso 2026-09-26T08:00:00-03:00`, `end 2026-09-26T18:00:00-03:00` | `2024-12-06T08:00:00-03:00` → `22:00:00-03:00` | `2025-03-22T08:00:00-03:00` → `22:00:00-03:00` |
| `event_slim` agrees | `2026-09-26T11:00:00Z` → `21:00:00Z` (same instants, UTC) | `2024-12-06T11:00:00Z` → `2024-12-07T01:00:00Z` | `2025-03-22T11:00:00Z` → `2025-03-23T01:00:00Z` |
| timezone | `America/Sao_Paulo` | `America/Sao_Paulo` | `America/Sao_Paulo` |
| format | `audience_type: In-person` | `In-person` | `In-person` |
| city / state | São Paulo / **no UF** (`addressRegion: "São Paulo"`) | Florianópolis / **contradictory**: JSON-LD `addressRegion: "SP"`, `addressCountry: "US"` | Rio de Janeiro / **no UF** |
| venue | `venue_name: "Av. Manuel Bandeira"`, `venue_address: "346"`, `venue_zip_code: "05317-020"` | `venue_name: "Av. Luiz Boiteux Piazza, 130"`, `venue_address: "130 Avenida Luiz Boiteux Piazza"`, `88056-000` | `venue_name: "R. Jangadeiros, 48"`, `venue_address: "48 Rua Jangadeiro"`, `22420-010` |
| price (JSON-LD `offers`) | `price "150.00"`, `priceCurrency "BRL"`, `availability LimitedAvailability`, `validFrom 2026-07-10T03:00:00Z`, `validThrough 2026-08-01T02:30:00Z` — **verified on page** | `price "150.00" BRL`, `availability SoldOut` | not extracted (offers not parsed for this row) |
| image | `image[0] = https://res.cloudinary.com/startup-grind/…/gcs/platform-data-cncf/events/blob_JBOzA9A` | `…/events/blob_qTESFZ7` | `banner.url` (Cloudinary, `c_fill,dpr_2.0,f_auto…`) |
| speakers | JSON-LD `performer[]` 7 people, `organizer[]` first `Tiago Reichert` (Containers Specialist SA) | JSON-LD `performer[]` present | `performer[]` not extracted |
| permalink | `https://community2.cncf.io/events/details/cncf-kcd-brasil-presents-kcd-sao-paulo-2026/` (short `/e/mgmt6f/`) | `…/cncf-kcd-brasil-presents-kcd-floripa-brasil-2024/` (`/e/m6pw6f/`) | `…/cncf-kcd-brasil-presents-kcd-rio-de-janeiro-brasil-2025/` |
| **missing field** | **CFP window/link, UF** | **CFP, UF (data says SP/US)** | **CFP, UF, price** |

Ownership note: all three are past. The feed contains no Brazilian event after 2026-09-26
(`/api/event_slim/` filtered on `start_date >= 2026-12-01` → only CNCF webinars, KCD Panama/Florida/DC).

---

## 3. agenda-tech-brasil — database.json **plus** the open issue/PR queue

The earlier research (`docs/research/2026-sources.md`) covered `src/db/database.json` in depth. This
section does not repeat it; it records the **submission queue** that the JSON does not contain, which is
where this repository's forward signal actually lives.

### 3.1 Public surface

| Probe | Status | Content-Type | Result |
| --- | --- | --- | --- |
| `https://raw.githubusercontent.com/agenda-tech-brasil/agenda-tech-brasil/main/src/db/database.json` | 200 | `text/plain; charset=utf-8` | 308 360 bytes, parses with `jq`, top-level keys `["eventos","tba"]` |
| `https://api.github.com/repos/agenda-tech-brasil/agenda-tech-brasil` | 200 | `application/json` | `stars 5904`, `open_issues 27`, `archived false`, `license null`, `pushed_at 2026-11-27T16:33:50Z` |
| `https://api.github.com/repos/…/issues?state=open&per_page=100` | 200 | `application/json; charset=utf-8` | 121 260 bytes, **27** items: **9 PRs** (all authored by `github-actions[bot]`) + **18 issues** |
| `https://github.com/…/pull/1637.diff` | **302** → `patch-diff.githubusercontent.com` | `text/html` | `curl -L` yields the JSON patch; **no API quota consumed** |
| `https://github.com/…/pulls` | 200 | `text/html; charset=utf-8` | 248 084 bytes, open-PR listing |
| `https://api.github.com/repos/…/branches?per_page=100` | 200 | `application/json` | **21** branches matching `event\|issue`, e.g. `feature/add-event-issue-1362`, `…-1373`, `…-1382` |
| `https://api.github.com/search/issues?q=repo:…+is:pr+is:merged+merged:>2026-09-01` | 200 | `application/json` | `total_count: 13`, newest `1624 Arquivar: 2026` merged `2026-10-26` |

Three surfaces, three costs: `raw` JSON (free, merged facts only), `.diff` per PR (free, needs the PR
number), issues API (60 req/h, one call gets all 27).

### 3.2 Fields obtainable

`database.json` record keys are unchanged — `nome, data[], url, cidade, uf, tipo` — with one addition
the earlier research did not see: the automation now writes an optional **`imagem`** string.
`src/validate_database.py:60-67` validates it as `http://`/`https://`-prefixed and rejects `>`.
`grep -c '"imagem"' src/db/database.json` → **0**, so the key has not reached `main` yet; it appears only
in bot PRs (see sample 3.7-2, where the value is malformed).

The **issue form** (`.github/ISSUE_TEMPLATE/01 - create-in-person-meeting.yml`, plus
`02 - create-hybrid-meeting.yml`, `03 - create-online-meeting.yml`) asks for, and the body therefore
carries: `event_name`, `event_url`, `event_image` (free text or a pasted `github.com/user-attachments/...`
URL), `event_city`, `event_state` (dropdown), `event_year`, `event_month`, `event_day`. Parsing is a
`### <label>\n\n<value>` split — stable while the templates are.

| Ours | Source | Missing |
| --- | --- | --- |
| `name` | `nome` / `event_name` | — |
| `startDate`/`endDate` | `ano` + pt-BR `mes` + `data[]` / `event_year`+`event_month`+`event_day` | **no time, no offset**; ranges truncated to submitted days |
| `city`, `state` | `cidade`, `uf` | online rows legitimately `""` |
| `format` | `tipo` (`presencial`/`híbrido`/`online`) | — |
| `links[0].url` | `url` | it is whichever link the submitter gave; not necessarily tickets |
| `image.src` | `imagem` (new, unmerged) / issue `event_image` | `github.com/user-attachments/assets/<uuid>` URLs, one seen malformed |
| `venue` | **absent in JSON**; sometimes embedded in `cidade` after `" · "` (`"Brasília · Espaço Dois Ipês"`) | needs splitting, then verification |
| `isFree`, `price`, `categories`, `c4p`, `timezone`, `verifiedAt` | absent | curation only |

### 3.3 Access rules

- **No licence.** `GET /repos/…` → `"license": null`; no `LICENSE` file in `/tmp/agenda-tech-brasil`.
  Records are six bare facts, so exposure is low, but there is no reuse grant: credit as a provider, never
  copy README/template prose (those are authored, and Portuguese-language marketing in a body would also
  violate `CURATION.md` step 5).
- **GitHub robots.txt** (`https://github.com/robots.txt`) allows the repo pages we need and disallows
  `/search` and `/search/advanced`; API access is governed by GitHub's terms, not robots.
  `api.github.com` has no robots.txt of its own; the operative limit is **60 req/h unauthenticated**
  (`rate_limit` observed: `remaining 42` at the end of this session).
- **Submission pipeline is a public contract**: an issue with the `cadastrar` label triggers
  `github-actions` to open a branch `feature/add-event-issue-<n>` and a PR. Human review is the only gate.

### 3.4 Stability

- The JSON tree (`eventos[].meses[].eventos[]`, `tba[]`) is the same shape since 2022; `validate_database.py`
  enforces it.
- The queue is **stalled, not dead**: `main` head is still `86a7496 Arquivar: 2026 (#1624)` (2026-10-26),
  `eventos[2026].arquivado = true` with 89 rows and **no 2027 block at all**
  (`jq '.eventos[] | select(.ano==2027) | [.meses[].eventos[]] | length'` → `0`), yet 21
  `feature/add-event-issue-*` branches exist. Everything submitted after 2026-10-26 sits in PRs.
- **Duplicate submissions are normal**: issues #1638 and #1642 are the same "Trends São Paulo 2027", with
  PRs #1639 and #1643; #1626/#1628 are two different "Tech Woman" PRs. Dedupe on name+city+date before
  emitting.
- The bot's `imagem` writing is the fragile part (a literal trailing `"` in PR #1637), so any adapter
  that reads it must URL-validate, not just prefix-check.

### 3.5 Verdict

**API adapter for the merged JSON (facts) + a queue watcher over open PR diffs — the second is not
optional, because the 2027 events exist only there.** The diff surface costs no API quota and is
mechanically parseable (`+` lines of `database.json`).

### 3.6 Brazilian filter (exact query)

The repo is Brazilian by construction — no filter needed. The useful slices:

```bash
# merged facts, only row still ahead of 2026-12-02 in main
jq -r '.eventos[] | select(.ano==2026) | .meses[] | select(.mes=="dezembro") | .eventos[]
       | [.nome, (.data|join(",")), .cidade, .uf, .tipo, .url] | @tsv' src/db/database.json
# → TDCX PORTO ALEGRE  09,10  Porto Alegre  RS  híbrido  https://thedevconf.com/tdc/2026/index.html

# the queue (all open submissions, PRs included)
curl -sS 'https://api.github.com/repos/agenda-tech-brasil/agenda-tech-brasil/issues?state=open&per_page=100'
# per-PR payload, no API quota
curl -sSL 'https://github.com/agenda-tech-brasil/agenda-tech-brasil/pull/1643.diff'
```

### 3.7 Three samples, extracted

| Field | **TDCX Porto Alegre** (in `main`) | **Roda de Conversa Online: Nuvem, Carreira e Certificações AWS** (only in PR #1637, from issue #1636) | **Trends Gov 2027** (only in PR #1641, from issue #1640) |
| --- | --- | --- | --- |
| source pointer | `eventos[2026].meses[dezembro].eventos[0]` of `database.json` (`/tmp/agenda-tech-brasil`) | `pull/1637.diff` `+` hunk | `pull/1641.diff` `+` hunk, inserts a whole new `{"ano": 2027}` block |
| name | `TDCX PORTO ALEGRE` | `Roda de Conversa Online: Nuvem, Carreira e Certificações AWS` | `Trends Gov 2027` |
| start / end | `2026-12-09` → `2026-12-10` (`data: ["09","10"]`, `mes: "dezembro"`) | `2026-12-12` (issue: Dezembro / `12`) | `2027-08-30` (`data: ["30"]`, `mes: "agosto"`) |
| city / state | Porto Alegre / RS | `""` / `""` (online — legitimate) | `"Brasília · Espaço Dois Ipês"` / DF → city **and venue fused in one field** |
| format | `híbrido` → `hybrid` | `online` | `presencial` |
| link | `https://thedevconf.com/tdc/2026/index.html` | `https://www.meetup.com/aws-sbg-at-fametro-university-center-sede-main-campus/events/317539909/` | `https://agiletrendsbr.com/` (the same organiser URL the Trends São Paulo 2027 PR also uses) |
| image | **none** | `"imagem": "https://github.com/user-attachments/assets/7cca8c1e-…-c19a91a895b0\""` — **malformed**: a literal `"` inside the string, so the URL is not usable as written | **none** |
| missing field | **venue, time, price, image, categories** | **city/UF by design; venue, price, day-of time; and its `imagem` needs repair** | **venue as its own field, time, price, image, categories** |

Volume that the queue adds beyond `main` today: **one upcoming 2026 event** (the AWS meetup, 2026-12-12)
and **two 2027 events** (Trends São Paulo 2027-05-04 via PR #1643, Trends Gov 2027-08-30 via #1641) —
none of which `database.json` on `main` has, since `main` stops at 2026.

---

## 4. What this means across the three sources

**Coverage as of 2026-12-02 (today), merging all three:**

| Event | Date | City/UF | Source that already has it |
| --- | --- | --- | --- |
| DevOpsDays Salvador 2026 | 2026-12-05 | Salvador (UF unknown from data) | devopsdays `main.yml` |
| TDCX Porto Alegre | 2026-12-09 → 12-10 | Porto Alegre/RS | agenda-tech-brasil `main` |
| DevOpsDays Recife 2026 | 2026-12-12 | Recife/PE | devopsdays `main.yml` |
| Roda de Conversa Online (AWS SBG) | 2026-12-12 | online | **only** agenda-tech-brasil PR #1637 |
| DevOpsDays Vitória 2027 | 2027-01-23 | Vitória/ES | devopsdays `main.yml` (2027 dir) |
| Trends São Paulo 2027 | 2027-05-04 | São Paulo/SP | **only** agenda-tech-brasil PR #1643 |
| DevOpsDays Belo Horizonte 2027 | 2027-05-15 | Belo Horizonte/MG | devopsdays `main.yml` (2027 dir) |
| DevOpsDays Curitiba 2027 | 2027-08-21 | Curitiba/PR | devopsdays `main.yml` (2027 dir) |
| Trends Gov 2027 | 2027-08-30 | Brasília/DF | **only** agenda-tech-brasil PR #1641 |
| DevOpsDays Florianópolis 2027 | no date | Florianópolis/SC | devopsdays 2027 stub → `status: tbd` |

**DevOpsDays is the backbone**: the only source with 2027 dates, venue, CFP and a reuse licence, and
6 future Brazilian editions. **agenda-tech-brasil is the queue**: 3 future events that no merged dataset
has, at the cost of parsing diffs. **CNCF contributes nothing upcoming** — its value is a watch on chapter
410 plus the best field set (price in BRL, speakers) whenever an edition exists.

**Overlap and dedupe keys.** KCD São Paulo 2026 appears in both CNCF (`id 12781`) and agenda-tech-brasil
(`meses[setembro].eventos[18]`). Same-event detection should key on **normalised name + start date +
city**, because slugs differ per provider (`cncf-kcd-brasil-presents-kcd-sao-paulo-2026` vs
`kcd-sao-paulo-2026`), and because agenda-tech-brasil stores truncated ranges (Python Brasil 2026 is
`["14"]` there while the edition ran 14–19).

**Fields no source in this group provides**, so they stay curation work:
`state` (UF) as a first-class value — devopsdays buries it in `location_address`, CNCF has none,
agenda-tech-brasil has it but truncates dates; **CFP for CNCF events**; **`isFree`/`price`** except from the
devopsdays ticketing page and CNCF's JSON-LD `offers`; **time of day** for every agenda-tech-brasil row;
and a **verified `image`** — devopsdays' `event_logo` is a 404 generator, CNCF assets are Cloudinary
transforms, agenda-tech-brasil's new `imagem` is unmerged and once malformed.

**Recommended split of work, one line each:**
- `devopsdays`: keep the adapter; add `masthead_background` + `HEAD` check, stop pairing a `+00:00`/`+03:00`
  source offset with `America/Sao_Paulo`, and move discovery to `/events/` or `sitemap.xml`.
- `cncf`: move off `/api/` (robots-disallowed) to `sitemap-events-*.xml` → `/events/details/…` → JSON-LD,
  or get written permission for the documented Bevy API; either way the adapter has nothing to publish
  until chapter 410 gains a 2027 edition.
- `agenda-tech-brasil`: keep reading `database.json`, and add the queue — open PR diffs for payloads,
  `feature/add-event-issue-*` branches for leads, `.diff` instead of the API to stay out of the 60/h limit.
