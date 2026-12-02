# Import plan: where events come from and how each source is read

Companion to ADR 004. Every claim here was probed by the three studies in this folder
(`sources-luma-meetup.md`, `sources-sympla-confs-divulga.md`,
`sources-devopsdays-cncf-agendatech.md`), which record the status code, content type and
sample row behind it. This file decides the order of work and the contract per source.

## Shape of the pipeline

Two phases, because no source is trustworthy enough to write straight to content.

1. **Discovery** turns a provider into `CandidateEvent[]`: facts only, plus `sources[]`
   naming the provider URL and `fetchedAt`.
2. **Verification** opens the organiser's own page and confirms at least the start date
   and the city. Confirmed events are written with `verifiedAt`; leads that cannot be
   confirmed enter as `status: tbd`, and a lead whose date contradicts the provider is
   dropped with a warning.

Shared rules: dedupe on normalized **name + start date + city**, never on slug. One
request per second per host, a `User-Agent` that names the project, a 24h cache, and a
host-level stop on 403/429. A parse that yields zero rows from a non-empty page is a
`shape-changed` warning, not an empty week.

## Order of work

| # | Source | Strategy | Why here | Yield today |
|---|---|---|---|---|
| 1 | devopsdays-web | git files | only licensed source, 2027 dates, richest verified facts | 12 BR events in 2026, 4 in 2027 |
| 2 | Luma | JSON API | highest volume of upcoming BR meetups | 10 tech-signal candidates from 112 entries across saopaulo and rio |
| 3 | agenda-tech-brasil queue | GitHub API / patch URLs | the only 2027 signal that is not devopsdays | 3 future events, 27 open items |
| 4 | Sympla | HTML scrape, two steps | broad reach, ISO dates with offset | hundreds of BR listings per category |
| 5 | divulga.dev | HTML scrape | expresses hybrid and free cleanly | 6 upcoming, 85 past |
| 6 | Meetup | per-group iCal + JSON-LD | only where a group is known | depends on the group list |
| 7 | CNCF / Bevy | sitemap + JSON-LD | richest single object, but robots blocks `/api/` | 6 events, none upcoming BR |
| 8 | confs.tech | MIT JSON | licence is good, coverage is not | 0 BR in 2026, 1 in 2027, recheck yearly |

## Contract per source

### 1. devopsdays-web (licence: Apache-2.0)

- **Discovery:** `raw.githubusercontent.com/devopsdays/devopsdays-web/main/data/events/<year>/<city>/main.yml`, or the site's `sitemap.xml` to skip the GitHub API quota.
- **Fields:** `name`, `year`, `city`, `startdate`, `enddate` (with offset), `event_social_linkedin`, `cfp_date_start`, `cfp_date_end`, `cfp_link`, `cfp_open`, `registration_*`, `event_logo`, `masthead_background`, `coordinates`.
- **Broken on their side:** `event_logo` 404s for 9 of 13 BR files and `masthead_background` survives 4 of 13; 2 of 13 offsets are wrong (`+00:00` on a Brazilian event); `coordinates` exists in 6 of 16. Treat the offset as suspect, keep the wall-clock time.
- **Missing:** `format` (the welcome page states it in prose), price, country.
- **Adapter today:** exists (`scripts/ingest/adapters/devopsdays.ts`). Needs image support and the offset guard.

### 2. Luma (no licence; public JSON, no auth)

- **Discovery:** `GET https://api.lu.ma/discover/get-paginated-events?place_slug=saopaulo&category_slug=tech&pagination_cursor=<cursor>`, repeated per `place_slug` (`saopaulo`, `rio`). Returns `{ entries: [{ event: … }], has_more }`. The same endpoint answered **200 JSON in this session with and without a browser UA**, so the earlier "429 without auth" note in `docs/CURATION.md` is wrong.
- **Fields:** `start_at`, `end_at` (UTC instants), `timezone` (IANA), `city_state` (`"São Paulo, SP"`, UF included), `geo_address_info` (venue and coordinates), `cover_url`, `ticket_info.price.cents`, organiser socials.
- **Unreliable:** `price.currency` returns `usd` on BRL events, including a free one. Never write a currency from it; write `price.note` instead.
- **Missing:** no CFP concept.
- **Adapter today:** exists (`scripts/ingest/adapters/luma.ts`) but reads a page route whose payload shape changes (`initialData.data.events` vs `initialEvents` vs absent). Move it to `api.lu.ma`.

### 3. agenda-tech-brasil (no licence; git payloads)

- **Backfill:** `src/db/database.json` on `main`, frozen at `86a7496`, 884 events 2022-2026. `data[]` holds day numbers only, so a range is truncated to the days someone submitted (Python Brasil 2026 says `["14"]` where the real week is 14 to 19). Read every end date as "last submitted day".
- **2027 signal:** the 27 open items and the 21 `feature/add-event-issue-*` branches. PR `.diff` answers through `patch-diff.githubusercontent.com`, so payloads cost no API quota.
- **Missing:** venue, time, image, price, categories, UF when the event is online.
- **Not a discovery feed:** `main` has one 2026 event still ahead. Use it for backfill and for the next-edition radar, not for the upcoming list.

### 4. Sympla (no licence; ToS unreachable, robots 503)

- **Listing:** `https://www.sympla.com.br/eventos/<city>-<uf>/<category>?page=N&sort=date`, SSR, real pagination capped near 136 rows per filter. `?q=`, `?gratis=`, `?online=` and `?data=` are inert: they do not filter server side, so they are useless for narrowing.
- **Detail:** one `__NEXT_DATA__` blob per event with `startDateMultiFormat.ISO8601` (`2027-03-18T08:00:00-03:00`), venue, address, city, UF, zip, geo, image, organiser id.
- **Missing:** price and `isFree` everywhere, CFP, speakers, organiser socials. The public API needs an `s_token` header and only returns the authenticated producer's events.
- **Detail URL gotcha:** `/evento/<slug>/<id>` resolves by numeric id; the slug is cosmetic. Not every page carries `__NEXT_DATA__`, so the adapter must degrade to `unknown`.

### 5. divulga.dev (no licence, no ToS, no robots.txt)

- **Listing:** SSR rows `a.evento-row` on `/`, plus `?quando=passados`, `?uf=`, `?tipo=`, `?gratuito=` as real server-side filters.
- **Fields:** day and month block, title, `Cidade - UF`, `Presencial|Online|Híbrido`, optional `Grátis`, free-form tech tags.
- **Missing:** the year is absent from the row, there is no `<time>`, no JSON-LD, no image. Parse the year from the detail URL or refuse the row.
- **Role:** cross-check for hybrid and free facts that other sources lose, not a primary discovery feed.

### 6. Meetup (robots allows iCal, disallows search and `/gql`)

- **Discovery:** none that is allowed. `robots.txt` disallows `/*?keywords=*`, `/*?location=*`, `/gql*` and `/_next/data/*`; their own find-sitemap indexes 80 BR cities with effectively no tech topic.
- **Allowed:** `/<group>/events/ical/` (`text/calendar`) and the event page's JSON-LD `Event`, which carries local offsets and `eventType: PHYSICAL|ONLINE|HYBRID`.
- **Missing:** UF always empty, no CFP, no organiser socials, no external ticket link.
- **Consequence:** needs a curated list of BR groups. Seed it from events already in our content and from the other sources' organiser links.

### 7. CNCF / Bevy

- **Do not use `/api/`:** `community2.cncf.io/robots.txt` disallows it for `*` and every named bot, with `Crawl-delay: 2`. The shipped `scripts/ingest/adapters/cncf.ts` currently calls it. This is a defect to fix, not a preference.
- **Allowed path:** `sitemap-events-<YYYY-MM>.xml` → `/events/details/…` → the page's single JSON-LD block: venue, address, `offers` with `price` and `BRL`, performers, image. The richest object of the set.
- **Coverage:** one Brazilian chapter (id 410, KCD Brasil), 6 events, newest 2026-09-26. Zero upcoming BR today, so this is a keep-warm source.

### 8. confs.tech (licence: MIT)

- **Corpus:** `conferences/<year>/<topic>.json`, 16 keys, MIT.
- **Reality:** 0 Brazilian records in 2026, 1 in 2027; no venue, UF, time, price or image; `online` is boolean so hybrid cannot be expressed.
- **Decision:** skip the adapter. Re-probe once a year.

## What the pipeline needs before any adapter is written

1. ~~`CandidateEvent.image` (`src`, `alt`, `credit`)~~ **done**: the field exists, flows into the frontmatter, and the devopsdays adapter fills it from `masthead_background` or `event_logo`.
2. ~~`--include-past`~~ **done**: `planIngest` and the CLI accept it, so a backfill run writes ended events instead of reporting them as past.
3. A `verify` step with its own report line per event: organiser URL, the fields it confirmed, and what it contradicted. **Still to build.**
4. ~~Host-level rate limiting, UA and cache inside `http()`~~ **done**: 1 req/s per host, `EventosTechBot` User-Agent, 24 h GET cache and a 15 s deadline, all shared by every adapter.
5. A `shape-changed` warning: a non-empty page that parses to zero rows. The code exists; adapters still have to emit it.
6. Image policy: hotlink or rehost. Hotlinks rot (the 2025 Python Brasil banner is already 404), rehosting copies someone else's banner into our repo. Recommendation: hotlink, keep the source URL in `image.credit`, and let the card fall back to the text variant when it dies.

## Adapter status (2026-12-02)

- **Luma** (`scripts/ingest/adapters/luma.ts`): rewritten against the JSON API. Six
  requests walked `saopaulo` and `rio` (112 entries) and produced 10 candidates after the
  word-bounded tech signal, with 1 duplicate against the corpus. Verification confirmed
  each one through the event page JSON-LD. Price stays empty by design.
- **DevOpsDays**: exists, now fills `image` from `masthead_background` or `event_logo`.
- **CNCF**: rewritten to the sitemap + JSON-LD path, two-second spacing for the `Crawl-delay`. No `/api/` call remains.
- **Sympla, divulga, Meetup groups, agenda-tech queue**: written and registered. Sympla confirmed 14 of 14 candidates against the event pages and 12 were imported; divulga found 4 new events; Meetup walks the one group linked from content; agenda-tech backfills the archive and reads the open PR diffs for the 2027 radar.
- **Past events skip verification.** A 2025 edition needs no live confirmation; the
  verifier returns `ignorado` and the archive keeps the provider's dates.

## Measured: how often verification can actually confirm (2026-12-02)

`scripts/ingest/verify.ts` ran against the organiser page of all 16 events in
`content/`, with one request per second per host:

| Source | Confirmed | Total | Why the rest failed |
|---|---|---|---|
| Luma | 2 | 2 | JSON-LD `Event` on the page, dates and city read cleanly |
| DevOpsDays | 3 | 5 | Portuguese date in the welcome page text; the two misses are a stub page and a TBD edition |
| TDC | 0 | 7 | dates are rendered by JavaScript or baked into the banner, never in HTML or meta |
| Python Brasil 2025 | 0 | 1 | the page ships no date in HTML |
| KCD Rio 2025 | 0 | 1 | the CNCF page is gone, HTTP 404 |
| **Total** | **5** | **16** | **31%** |

Consequence: verification gates Luma and DevOpsDays today. For TDC and Sympla a
deterministic HTML check cannot confirm anything, so those adapters need a per-source
extractor (Sympla's `__NEXT_DATA__`, TDC's page payload) before their events can be
written as `confirmed`. Until then they enter as `tbd`, which is exactly what the
status is for.

## Decisions taken (2026-12-02)

1. **Backfill depth:** only events the verification step can confirm. An unverifiable
   agenda-tech row stays out of `content/`, however cheap it is to import.
2. **Online events:** included, including a Brazilian organiser running an online-only
   edition. `city` stays null for those, which the schema already allows for
   `format: online`.
3. **Cadence:** discovery daily, verification weekly. A daily run that finds a lead is
   allowed to write it as `status: tbd`; the weekly pass confirms or drops.
4. **Meetup groups:** seeded from the organisers already linked in our content, then
   widened by a research pass over the sources that publish organiser links (Luma
   calendar pages and Sympla's organiser slug).
5. **Sympla scope:** start with `sao-paulo-sp/tecnologia` and
   `rio-de-janeiro-rj/tecnologia`; expand by adding another `<city>-<uf>/<category>` pair
   to the adapter's source list. The adapter must read the pair from configuration, not
   hard-code it, so a new city costs one line.
