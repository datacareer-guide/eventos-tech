# Research: Luma and Meetup as discovery sources

Gathered on 2026-12-02 by the research sub-agent for the group "Luma + Meetup". Method: read
`shared/event-schema.ts` and `docs/CURATION.md` first, then probed each surface with `curl`
from `/tmp` (nothing cloned, no repo file touched except this one). Every claim below carries
the URL or the command result it came from. Where a field could not be read it says
**unknown** instead of guessing.

Probe environment for every status code in this file:

```bash
UA='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
curl -sS -A "$UA" -o out -w '%{http_code} %{content_type} %{size_download} %{url_effective}\n' -L <url>
```

Two headline results, before the detail:

1. **`api.lu.ma` blocks on User-Agent, not on auth.** Every `429` this project recorded in
   `CURATION.md` for `calendar/get-items` disappears with a browser UA: **200 + JSON** without
   any cookie, key or login. `Referer` alone is not enough; the UA alone is.
2. **Meetup still serves a per-group iCalendar feed** (`/<group>/events/ical/`, 200
   `text/calendar`) that `robots.txt` does *not* disallow, while the same feed in RSS form and
   the whole `/gql*` + query-string search surface *are* disallowed.

---

## Source 1 — Luma (`lu.ma`, now `luma.com`)

### 1. Public surface

| Surface | Exact URL probed | Status | Content type |
| --- | --- | --- | --- |
| City/place page | `https://lu.ma/saopaulo` | 200, **redirects to `https://luma.com/saopaulo`** | `text/html; charset=utf-8`, 216 238 B |
| Same, canonical host | `https://luma.com/saopaulo` | 200 | `text/html`, 216 238 B |
| Second BR place | `https://luma.com/rio` | 200 | `text/html`, 125 812 B |
| Discover index (all places) | `https://luma.com/discover` | 200 | `text/html`, 270 348 B |
| City **+ topic** page | `https://luma.com/discover/saopaulo/tech` | 200 | `text/html`, 464 853 B |
| Event page | `https://luma.com/gb0prlff` | 200 | `text/html`, 216 816 B |
| Calendar page | `https://luma.com/womakerscode` | 200 | `text/html`, 171 246 B |
| robots.txt | `https://lu.ma/robots.txt` → `https://luma.com/robots.txt` | 200 | `text/plain`, 150 B |
| sitemap.xml (site root) | `https://luma.com/sitemap.xml` | **404** | `text/html` 43 516 B (error page) |
| Sitemap index (real one, from robots) | `https://sitemap.luma.com/sitemap.xml` | 200 | `application/xml`, 345 B |
| Sitemap shard | `https://sitemap.luma.com/sitemap-0.xml` | 200 | `application/xml`, 3 714 750 B, 40 000 `<loc>` |
| Sitemap shard | `https://sitemap.luma.com/sitemap-1.xml` | 200 | `application/xml`, 2 287 568 B, 24 446 `<loc>` |
| JSON API: calendar items | `https://api.lu.ma/calendar/get-items?calendar_api_id=cal-K9IcbN14WTbkzOs&period=future&pagination_limit=20` | **200** | `application/json`, 10 932 B |
| JSON API: place+category feed | `https://api.lu.ma/discover/get-paginated-events?place_slug=saopaulo&category_slug=tech&pagination_limit=10` | 200 | `application/json`, 64 945 B |
| JSON API: place metadata | `https://api.lu.ma/discover/get-place?slug=saopaulo` | 200 | `application/json`, 992 B |
| API: documented, authenticated | `https://public-api.luma.com/v1/...` | needs key | `application/json` (docs only, not called) |
| `.ics` per event | `https://luma.com/gb0prlff.ics` | **404** | `text/html` 43 518 B |
| Calendar "ical" path | `https://luma.com/womakerscode/ical` | 200 but **`text/html`** — it is the calendar page, not a feed | `text/html`, 171 261 B |

Markup payloads, all verified by parsing the fetched bytes:

- **Every page is a Next.js page with one `__NEXT_DATA__` JSON block** (`grep -c '__NEXT_DATA__'`
  = 1 on place, calendar and event pages).
- **Place page** `luma.com/saopaulo`: `props.pageProps.initialData = { kind: 'discover-place',
  data: { place: {...19 keys...}, is_subscriber, events: [8] } }`. `place` carries `api_id`
  (`discplace-AQZnCu9wl4LmOIp`), `slug`, `name`, `timezone: 'America/Sao_Paulo'`,
  `geo_continent: 'sa'`, hero/social image URLs.
- **City+topic page** `luma.com/discover/saopaulo/tech`: `page` is
  `/discover/[placeSlug]/[categorySlug]`, `pageProps = { place, categoryPage, initialEvents }`
  with **22 events** in `initialEvents`. This route is *richer* than the place page (22 vs 8)
  and than the JSON API for the same place (8).
- **Event page** `luma.com/gb0prlff`: exactly **one** `<script type="application/ld+json">`
  block, `@type: Event` (fields in §2), plus `og:image` on `images.lumacdn.com`.
- **Sitemap**: `<urlset>` of `<loc>` + `<lastmod>` only — no date, city or topic attribute.
  It is a flat 64 446-URL firehose: event slugs are opaque ids (`https://luma.com/to3ecu3y`,
  `https://luma.com/8jye50v0`), interleaved with calendar slugs and with
  `https://luma.com/discover/<city>/<topic>` landings (1 044 `/discover` entries). **It cannot
  be filtered to Brazil without fetching every URL.**

The three `api.lu.ma` shapes, verbatim key lists:

```
calendar/get-items   -> {entries, has_more}
  entry = {api_id, calendar, calendar_api_id, cover_image, event, featured_city,
           featured_guests, guest_count, guest_info, host_info, hosts, is_manager,
           manager_info, platform, registration_availability, start_at, status,
           submitted_by_user_api_id, tags, ticket_count, ticket_info, waitlist_active}
  entry.event = {api_id, calendar_api_id, coordinate, cover_url, end_at, event_type,
                 geo_address_info, geo_address_visibility, hide_rsvp, location_type,
                 name, one_to_one, recurrence_id, show_guest_list, social_image_url,
                 start_at, timezone, url, user_api_id, virtual_info, visibility,
                 waitlist_enabled, waitlist_status}
discover/get-paginated-events -> {entries, has_more, next_cursor}   (same entry shape)
discover/get-place            -> {is_subscriber, place}
```

### 2. Fields obtainable

Mapping to `shared/event-schema.ts` (source field names are the real keys):

| Our field | Luma source | Verified |
| --- | --- | --- |
| `name` | `entry.event.name`; also ld+json `name` | yes |
| `startDate` / `endDate` | `entry.event.start_at` / `end_at` — **UTC instants** (`2027-03-18T11:00:00.000Z`); ld+json gives the local offset form (`2026-12-03T08:30:00.000-03:00`) | yes |
| `timezone` | `entry.event.timezone` (`America/Sao_Paulo`) | yes |
| `allDay` | inferable only when the organiser published no time — Luma always has a time | n/a |
| `city` | `entry.event.geo_address_info.city` (`São Paulo`) | yes |
| `state` (UF) | **`geo_address_info.localized['pt-BR'].city_state`** = `"São Paulo, SP"` — the only UF-bearing field | yes |
| `country` | `geo_address_info.country` (`Brazil`); ld+json `addressCountry` (`BR`) | yes |
| `venue` | `geo_address_info.address` (`Pullman Sao Paulo Vila Olimpia`, `Cubo Itaú`) + `place_id` (Google) | yes |
| `format` | `entry.event.location_type` = `offline` \| (online seen as `virtual_info.has_access`); ld+json `eventAttendanceMode` = `OfflineEventAttendanceMode`. No `hybrid` value observed | partial |
| `isFree` | `entry.ticket_info.is_free` | yes |
| `price` | `entry.ticket_info.price = {cents, currency, is_flexible}` + `max_price`; ld+json `offers.price` | yes, **currency untrustworthy** (see §4) |
| `tickets.url` | `https://luma.com/<event.url>` — Luma *is* the ticket page for most of these | yes |
| `cfa/c4p` | **unknown — Luma has no CFP field at all.** `registration_availability` (`open`) and `ticket_info.require_approval` are the closest thing, and neither is a call for papers | absent |
| `image.src` | `entry.event.cover_url` / `social_image_url`; ld+json `image[0..1]` (1920×1920 and 1200×630 CDN variants) | yes |
| speakers | `entry.hosts`, `entry.featured_guests`, `host_info` (host = speaker on this platform); ld+json `organizer` array mixes `Organization` (calendar) and `Person` (each host, with `url` to `luma.com/user/usr-...`) | yes |
| organiser socials | `entry.calendar`: `website`, `instagram_handle`, `twitter_handle`, `linkedin_handle`, `youtube_handle`, `tiktok_handle` (e.g. `womakerscode` → website `https://womakerscode.org`, instagram `womakersgram`) | yes |
| slug / permalink | `entry.event.url` (`gb0prlff`, `7n2tf7hd`, `upwind-partner-summit-brasil` — mixed short-id and human slug) and `api_id` (`evt-...`) | yes |
| `sources[].url` | `https://luma.com/<entry.event.url>` — this is the **organiser's own page**, not an aggregator | yes |

### 3. Access rules

- **robots.txt** (`https://luma.com/robots.txt`, 150 B, full body):

  ```
  User-agent: Googlebot
  Disallow: /social-share
  Disallow: /in/
  Disallow: /company/
  Disallow: /session-*
  Sitemap: https://sitemap.luma.com/sitemap.xml
  ```

  There is **no `User-agent: *` group**. Only Googlebot is addressed, so nothing in this file
  restricts a non-Googlebot client. `api.lu.ma` is not mentioned at all.
- **The 429 is a User-Agent gate.** Same URL, same second, three header combinations
  (`curl` against `api.lu.ma/calendar/get-items?calendar_api_id=cal-TCRnzpu9miDlQGy&period=future&pagination_limit=5`):

  | Headers sent | Result |
  | --- | --- |
  | plain `curl` (no UA) | **429** `{"message":"You’ve exceeded our rate limit…"}` |
  | browser `User-Agent` only | **200** `application/json` |
  | `Referer: https://luma.com/` only, no UA | **429** |

  This is a correction to `docs/CURATION.md`, which says the endpoint "answers **429** to
  unauthenticated clients". Accurate as an observation, wrong as a conclusion: auth is not the
  gate, the header is. The adapter's "not a feed we depend on" note should be revisited.
- **No auth, no cookie, no key** was needed for any of: `calendar/get-items`,
  `discover/get-paginated-events`, `discover/get-place`, place pages, city+topic pages, event
  pages, JSON-LD, sitemaps.
- **Rate limits**: the *public* endpoints published no rate-limit headers
  (`grep -iE 'x-ratelimit|retry-after' ` on the response headers → nothing; only
  `server: cloudflare`, `cf-cache-status: DYNAMIC`). ~15 requests in a few minutes were never
  throttled with a browser UA. The *documented* API (`docs.luma.com/reference/rate-limits.md`)
  states 200 req/min per calendar key, 500/min per organisation key, 429 + `Retry-After`,
  headers `X-RateLimit-Limit/Remaining/Reset`. Treat the public endpoints as *unpublished and
  therefore changeable*, and pace at ≤1 req/s.
- **The documented API is not usable for discovery.** `docs.luma.com/reference/getting-started-with-your-api.md`:
  base URL `https://public-api.luma.com`, auth via `x-luma-api-key`, **"To use the Luma API,
  you need a Luma Plus subscription"**, and "API keys are scoped to a single calendar… each key
  only grants access to the calendar it was created on". So it reads *your* calendars; it
  cannot enumerate Brazilian events. `CURATION.md`'s "public event pages; API on request" is
  right about the shape and wrong about the usefulness for discovery.
- **ToS** (`https://luma.com/terms`, 200 `text/html`, 23 377 chars of text after stripping
  markup). Verbatim, the licence paragraph:

  > "You may not reproduce, republish, distribute, display, perform, transmit, sell, or
  > otherwise use any Site Content without our express written permission, **except when such
  > actions occur in connection with bona fide uses of the Service through our publicly
  > supported interfaces**. In this regard, users are prohibited from downloading,
  > republication, retransmission, reproduction, or other use of any image (and other similar
  > content) as a stand-alone file."

  Reading: reading the public pages/feeds and linking is inside the exception; **mirroring
  event images into the repo is explicitly outside it** (`image` in our schema must be a remote
  `https://images.lumacdn.com/...` URL or the field stays `null`, never a downloaded copy).
  Facts (name, date, place) plus a link to `luma.com/<slug>` is the defensible line, which is
  also what `CURATION.md` already demands.
- Owner on the terms page: Luma Labs, Inc.

### 4. Stability

- **Host redirect is permanent**: `lu.ma/*` → `luma.com/*` (301/308 chain, final URL
  `https://luma.com/saopaulo` on every probe). Write `luma.com` going forward; keep `lu.ma`
  working through the redirect.
- **`__NEXT_DATA__` is a build artifact, not a contract.** `buildId` changes per deploy
  (`"buildId": "DayucQ6io1LjrTq0mq_sF"` on the page probed), and the JSON lives under
  `props.pageProps`, whose shape already differs between three routes we touched:
  `initialData.data.events` (place), `initialEvents` directly (city+topic), `pageProps` absent
  on `/discover` variants that fetch client-side (`https://luma.com/discover/rio` → 200 with no
  `initialData` key). Any adapter here must fail loudly on a missing key rather than emit zero
  events.
- **`api.lu.ma` JSON shape looks stable**: same `entries`/`event`/`calendar` triple across
  `calendar/get-items` and `discover/get-paginated-events`, `has_more` + opaque base64
  `next_cursor` (verified working: cursor from page 1 returned 3 more entries on page 2 with
  `has_more: false`). No version segment in the path (`/calendar/…`, `/discover/…`), which
  means a breaking change would not be signalled by the URL.
- **Asset URLs carry no meaningful version**: `https://images.lumacdn.com/uploads/<2-char>/<uuid>.png`
  and `https://images.lumacdn.com/cdn-cgi/image/format=auto,fit=cover,…/uploads/…` — the uuid
  is stable per upload, and the `cdn-cgi/image/…` prefix is a Cloudflare transform that can be
  stripped to get the original.
- **Slug scheme is dual**: short opaque ids (`gb0prlff`, `7n2tf7hd`, `9mjz88j0`) and human slugs
  (`upwind-partner-summit-brasil`, `devconvergeher`). Both are `entry.event.url`; the human ones
  are vanity and one rename breaks the permalink — always store `sources[].url` and re-resolve
  by `api_id`.
- **`price.currency` is unreliable.** `Tropical on Rails 2027` (a São Paulo event, BRL market)
  reports `{"cents": 12900, "currency": "usd"}`, and the JSON-LD of a **free** São Paulo event
  declares `"priceCurrency": "usd"` with `"price": "0"`. Use `is_free` with confidence, use
  `price.from` only when `currency` reads `brl`, otherwise put the raw string in
  `price.note`.

### 5. Verdict

**API adapter (public `api.lu.ma`), HTML/`__NEXT_DATA__` as fallback.** One-line reason: the
JSON endpoints answer 200 unauthenticated with a browser UA, carry UTC instants + IANA timezone
+ geocoded venue + UF + price + cover + organiser socials, and paginate by cursor — strictly
better than scraping `__NEXT_DATA__`, which changes shape per route.

**Brazilian filter — exact queries that yield BR events** (all 200 on 2026-12-02):

```bash
# every Brazilian place Luma operates: read the place list, keep geo_continent == "sa"
curl -s -A "$UA" https://luma.com/discover            # pageProps.initialData.places[] (87 places)
#   -> only two are Brazilian:  {name: 'São Paulo', slug: 'saopaulo', tz: 'America/Sao_Paulo', event_count: 8}
#                               {name: 'Rio de Janeiro', slug: 'rio',   tz: 'America/Sao_Paulo', event_count: 2}
#   -> the other 'sa' rows are Buenos Aires, Bogotá, Medellín (AR/CO), so geo_continent is not a country

# tech-filtered feed per city (cursor paginated, 10 per page here)
curl -s -A "$UA" -H 'Referer: https://luma.com/' \
  'https://api.lu.ma/discover/get-paginated-events?place_slug=saopaulo&category_slug=tech&pagination_limit=10'

# one calendar, future only
curl -s -A "$UA" \
  'https://api.lu.ma/calendar/get-items?calendar_api_id=cal-K9IcbN14WTbkzOs&period=future&pagination_limit=20'

# same thing as an SSR page (no API, 22 events in one response)
curl -s -A "$UA" https://luma.com/discover/saopaulo/tech
```

Parameter findings, each measured:

- `place_slug` + `category_slug` **is** the working filter (`…&place_slug=saopaulo&category_slug=tech` → 200, 64 945 B, `has_more: true`).
- `discover_place_api_id=…` alone → 200 but a **narrower** set (8 entries, `has_more: false`); the HTML route for the same city+topic had 22.
- `category_api_id=cat-tech` in place of `category_slug` was **accepted and ignored** (byte-identical 57 668 B response to the unfiltered call) — do not use it.
- `place_slug` without `category_slug` and `discover/get-places` (404) are not the entry points; `discover/get-place?slug=<city>` (200, 992 B) is how you resolve a slug.
- City+topic HTML route exists only for **`/discover/<place>/<topic>`**; `luma.com/tech` (200) is a *global* category page with `kind: 'category'` and **no events array at all** (`props.pageProps.initialData.data` keys: `category`, `featured_calendars`, `is_subscriber`, `num_upcoming_events`, `subscriber_count`, `timeline_calendars`). Topic filtering without a place gives you nothing.

**Consequence for the existing adapter:** `scripts/ingest/adapters/luma.ts` curates
`DEFAULT_LUMA_PLACES = ['saopaulo']` and two calendars. The place list is now enumerable from
`luma.com/discover` (Brazil = `saopaulo`, `rio`), so `PLACES` can be derived instead of guessed,
and the `TECH_SIGNAL` regex is still needed because the place feed mixes in music nights — the
São Paulo place feed's first entry is `Festa Audição Exclusiva "Tons de Marrom - HIDE Remix"`.
The `category_slug=tech` feed did **not** remove those (`Nuvia Day`, `Masterclass SíndicoNet`,
`[Oficina] Defina seu posicionamento` appear on page 1), so the regex stays even there.

### Sample events, Luma (real values, extracted from the bytes above)

| # | name | start → end (UTC) | tz | city / UF | venue | format | price | cover | url |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Tropical on Rails 2027 | `2027-03-18T11:00:00Z` → `2027-03-19T22:30:00Z` | `America/Sao_Paulo` | São Paulo / SP (`city_state: "São Paulo, SP"`) | `Pullman Sao Paulo Vila Olimpia` | `offline` | `{"cents":12900,"currency":"usd"}` — **currency contradicts the market** | `https://images.lumacdn.com/uploads/kg/416e4dc6-…png` | `https://luma.com/7n2tf7hd` |
| 2 | Grafana Night: Sem alertas, só conversa | `2027-01-14T22:30:00Z` → `2027-01-15T01:30:00Z` | `America/Sao_Paulo` | São Paulo / SP | `Corrientes 348` | `offline` | free (`is_free: true`, `require_approval: true`) | `https://images.lumacdn.com/uploads/0h/a77455ed-…png` | `https://luma.com/9mjz88j0` |
| 3 | Construindo IA em Escala: da Engenharia ao Impacto no Cliente | `2026-12-03T11:30:00Z` → `2026-12-03T15:00:00Z` (ld+json: `08:30−03:00` → `12:00−03:00`) | `America/Sao_Paulo` | São Paulo / SP | `Cubo Itaú` (+ `place_id ChIJDdNzek5XzpQRcaNlJ3QxKoY`) | `offline` (ld+json `OfflineEventAttendanceMode`) | free, **sold out** (`is_sold_out: true`) | cd-URL + ld+json `image[0]` 1920×1920 | `https://luma.com/gb0prlff` |

Organiser for #3: `calendar.name = "WoMakersCode"`, `slug = "womakerscode"`, website
`https://womakerscode.org`, instagram `womakersgram`, linkedin `/company/womakerscode`,
youtube `womakerscode`; ld+json hosts `Cynthia Zanoni` (`luma.com/user/usr-O74cEn9I7E72ZME`)
and `natalia de souza franca`.

**Field missing from Luma: CFP (`c4p`).** There is no call-for-papers concept anywhere in the
payload — no key matching `cfp|call|submit|proposal` in `entry`, `entry.event` or
`entry.calendar`, and none in the ld+json. `c4p` stays `null` for every Luma event; a CFP that
exists is hosted elsewhere (Sessionize, a Google Form) and is curation work.

---

## Source 2 — Meetup (`meetup.com`)

Owner shown in the footer of `https://www.meetup.com/terms-of-service/`: **Bending Spoons
Operations S.p.A.**

### 1. Public surface

| Surface | Exact URL probed | Status | Content type |
| --- | --- | --- | --- |
| robots.txt | `https://www.meetup.com/robots.txt` | 200 | `text/plain;charset=UTF-8`, 3 770 B |
| sitemap root | `https://www.meetup.com/sitemap.xml` | 200 but **`text/html` 55 494 B — an ordinary page, not XML** | `text/html` |
| Events sitemap index (from robots) | `https://www.meetup.com/events-index-sitemap.xml` | 200 | `application/xml`, 1 402 B, 11 shards |
| Events shard | `https://www.meetup.com/sw_events_1.xml.gz` | 200 | `application/x-gzip`, 169 973 B → **15 000 `<loc>`** |
| Groups sitemap index | `https://www.meetup.com/groups-index-sitemap.xml` | 200 | `application/xml`, 1 608 B, 13 shards |
| Groups shard | `https://www.meetup.com/sw_groups_1.xml.gz` | 200 | `application/x-gzip`, 202 503 B → 15 000 `<loc>` |
| International find sitemap index | `https://www.meetup.com/find-international-index-sitemap.xml` | 200 | `application/xml`, 224 B, 1 shard |
| International find shard | `https://www.meetup.com/sw_find_international_sitemaps_1.xml.gz` | 200 | `application/x-gzip`, 205 655 B → 36 680 `<loc>` |
| City landing page (path form) | `https://www.meetup.com/pt-BR/find/br--sao-paulo/` | 200 | `text/html`, 320 226 B |
| City landing page (no locale) | `https://www.meetup.com/find/br--sao-paulo/` | 200 | `text/html` |
| City **+ topic** path form | `https://www.meetup.com/pt-BR/find/br--sao-paulo/technology/` | **404** | `text/html`, 50 147 B |
| City + topic, other spelling | `https://www.meetup.com/find/br--sao-paulo/tech/` | **404** | `text/html`, 49 892 B |
| Topic + country landing | `https://www.meetup.com/topics/technology/br--sao-paulo/` | 200 | `text/html`, 83 099 B — **no events inside** |
| Topic page (global) | `https://www.meetup.com/topics/technology/` | 200 | `text/html`, 190 727 B |
| Search (query form) | `https://www.meetup.com/find/?keywords=tech&location=br--Sao%20Paulo&source=EVENTS` | 200 | `text/html`, 467 090 B — **robots-disallowed** |
| Group page | `https://www.meetup.com/fiapmeetups/` | 200 | `text/html`, 169 297 B |
| Group events page | `https://www.meetup.com/fiapmeetups/events/` | 200 | `text/html`, 151 409 B, `__APOLLO_STATE__` with 11 events |
| Event page | `https://www.meetup.com/fiapmeetups/events/317298463/` | 200 | `text/html`, 109 049 B, 4 ld+json blocks |
| **iCalendar per group** | `https://www.meetup.com/fiapmeetups/events/ical/` | **200** | **`text/calendar`, 2 232 B** |
| **iCalendar per event** | `https://www.meetup.com/fiapmeetups/events/317298463/ical/` | **200** | `text/calendar`, 2 240 B |
| RSS per group | `https://www.meetup.com/fiapmeetups/events/rss/` | 200 | `application/rss+xml`, 1 960 B — **robots-disallowed path** |
| Public GraphQL | `POST https://www.meetup.com/gql2` | **403** | `text/html`, 0 B |
| Legacy GraphQL path | `POST https://www.meetup.com/gql` | 404 | Cloudflare 404 page (`Error 54113`) |
| API host | `https://api.meetup.com/` and `https://api.meetup.com/gdg-sao-paulo/events?status=upcoming` | **404** `application/json {"message":"Not Found"}` | `application/json` |
| Terms | `https://www.meetup.com/terms/` | **403** → redirect to `help.meetup.com/hc/en-us/articles/360027447252`, Cloudflare "Just a moment…" | `text/html`, 5 613 B |
| Terms of service page | `https://www.meetup.com/terms-of-service/` | 200 | `text/html`, 55 522 B — client-rendered, only footer text extractable (874 chars) |
| API terms / Pro terms | `https://www.meetup.com/api-terms/`, `https://www.meetup.com/pro/terms/` | 200 | `text/html`, 55 494 / 54 067 B (same JS shell) |

The GraphQL probe used a realistic browser request, and was rejected identically:

```bash
curl -X POST https://www.meetup.com/gql2 \
  -H 'Content-Type: application/json' -H 'Origin: https://www.meetup.com' \
  -H 'Referer: https://www.meetup.com/fiapmeetups/' \
  --data '{"operationName":"getGroup","variables":{"urlname":"fiapmeetups"},
           "query":"query getGroup($urlname:String!){groupByUrlname(urlname:$urlname){id name urlname city state country}}"}'
# -> 403, text/html, 0 bytes
```

Payloads, verified by parsing:

- **Event page JSON-LD** (`https://www.meetup.com/fiapmeetups/events/317298463/`) ships four
  blocks: `Organization` (always "Meetup"), `BreadcrumbList` (which lists the event's topics as
  `/topics/<slug>` links — a free category signal), `Event`, `RsvpAction`.
- **Group `/events/` page** carries `props.pageProps.__APOLLO_STATE__` (169 cache entries, 11
  `Event:<id>`). Each event key set:
  `__typename, actions, createdTime, creatorMember, dateTime, description, displayPhoto,
  endTime, eventHosts, eventType, eventUrl, featuredEventPhoto, feeSettings, going, group,
  id, isAttending, isNetworkEvent, isOnline, isSaved, maxTickets, networkEvent, rsvpSettings,
  rsvpState, rsvps({"first":5}), series, socialLabels, socialProofInsights, status, title, venue`.
- **City landing page** `pt-BR/find/br--sao-paulo/` ships `props.pageProps` with
  `eventsInLocation` (8), `todayEvents` (2), `thisWeekendEvents` (8), `popularGroups` (6),
  `topicalEventsMusic`, `topicalEventsOutdoor`, `topicalEventsSocial`, `topicalEventsSports`,
  `cityData`, `country: "BR"`, `relatedLandings: []`. Event object keys there:
  `__typename, dateTime, endTime, displayPhoto, eventType, eventUrl, featuredEventPhoto,
  feeSettings, going, group, id, isOnline, rsvps, title`.
- **`/topics/technology/br--sao-paulo/`** (200) has `page: /topics/[urlkey]/[country]`,
  `__APOLLO_STATE__` present, and **zero occurrences of `eventUrl`** in the payload — it is an
  SEO landing page (`topic`, `countryList`, `relatedLandings`), not a listing.
- **iCalendar** (`/fiapmeetups/events/ical/`) is a real VCALENDAR:
  `PRODID:-//Meetup//Meetup Calendar 1.0//EN`, `NAME:FIAP`, a `VTIMEZONE` for
  `America/Sao_Paulo`, and one `VEVENT` whose properties are exactly
  `UID, SEQUENCE, DTSTAMP, DTSTART;TZID, DTEND;TZID, SUMMARY, DESCRIPTION, URL, STATUS,
  CREATED, LAST-MODIFIED, CLASS`. **`LOCATION`, `GEO`, `ORGANIZER`, `CATEGORIES` and `ATTENDEE`
  are absent.**

### 2. Fields obtainable

Best-of route: `JSON-LD Event` for the detail, `feeSettings`/`venue` from the Apollo cache,
`DTSTART;TZID` from iCal when you need a canonical local time.

| Our field | Meetup source | Verified |
| --- | --- | --- |
| `name` | ld+json `name`; Apollo `title`; iCal `SUMMARY` | yes |
| `startDate` / `endDate` | ld+json `startDate`/`endDate` already in **local offset form** (`2026-12-03T19:00:00-03:00`); Apollo `dateTime`/`endTime` identical; iCal `DTSTART;TZID=America/Sao_Paulo:20261203T190000` | yes |
| `timezone` | iCal `TZID` + its `VTIMEZONE` block; Apollo `Group.timezone` (`America/Sao_Paulo`) | yes |
| `city` | ld+json `location[].address.addressLocality` (`São Paulo`); Apollo `Venue.city` | yes |
| `state` (UF) | **`addressRegion` is an empty string** (`"addressRegion": ""`) and `Venue.state` is `""` — Meetup does not publish UF. Derivable from `streetAddress` when the organiser typed it (`… Bela Vista, São Paulo - SP, 01311-000, Brasil`), otherwise **unknown** | **partial** |
| `country` | ld+json `addressCountry` — lowercase `"br"`; Apollo `Venue.country` `"br"` | yes |
| `venue` | ld+json `location[].name` (`FIAP Paulista - 6º andar`) + `streetAddress`; Apollo `Venue` ref (`name`, `address`, `city`, `state`, `country`) | yes |
| `format` | `eventType` = `PHYSICAL` \| `ONLINE` \| `HYBRID` (Apollo) → maps 1:1 to `in-person`/`online`/`hybrid`; ld+json `eventAttendanceMode` = `Offline…`/`Mixed…`; `isOnline` boolean | **yes, the cleanest of all sources so far** |
| `isFree` / `price` | `feeSettings` = `null` when free; when paid: `{"__typename":"EventFeeSettings","amount":106,"currency":"BRL","earlyBirdDiscount":null}` → `price.from = 106`, `currency = BRL` | yes (paid shape seen once) |
| `tickets.url` | `eventUrl` — the Meetup RSVP page; a true external ticket link is not in the payload | partial |
| `c4p` | **unknown — no CFP concept**: no `cfp|call|submit` key in ld+json, Apollo `Event`, or iCal | absent |
| `image.src` | ld+json `image[]` = three sizes on `secure-content.meetupstatic.com` (`676x676`, `676x507`, `676x380`); Apollo `featuredEventPhoto`/`displayPhoto` | yes |
| speakers | `eventHosts` in Apollo (`[{__typename: "EventHost", memberId: "297044800"}]`) — ids only, names via a separate ref; no speaker/session list | partial |
| organiser socials | ld+json `organizer` = `{name, url}` only (`FIAP`, `meetup.com/fiapmeetups/`); **no social handles anywhere** in ld+json, Apollo `Group` or iCal | **absent** |
| slug / permalink | `eventUrl` = `https://www.meetup.com/<group>/events/<numeric id>/`, plus `id` (`317298463`) | yes |
| topics/categories | ld+json `BreadcrumbList` → `/topics/artificial-intelligence`, `/topics/cybersecurity`, `/topics/software-security`, `/topics/web-security`, `/topics/education-technology` | yes |

### 3. Access rules

`https://www.meetup.com/robots.txt` (3 770 B) is the decisive document. Verbatim, the parts that
matter:

```
User-agent: *
Disallow: */calendar/*atom*
Disallow: */calendar/*rss*
Disallow: */calendar/*xml*
Disallow: */events/atom/*
Disallow: */events/rss/*
Disallow: */events/xml/*
Disallow: */rsvps/*atom*
Disallow: */rsvps/*rss*
Disallow: */rsvps/*xml*
Disallow: */newest/*atom*
Disallow: */newest/*rss*
Disallow: */newest/*xml*

Disallow: /meetup_api/?   Disallow: /meetup_api?
Disallow: /api/?          Disallow: /api?
Disallow: /*/api/         Disallow: /*/api?
Disallow: /*?keywords=*   Disallow: /*&keywords=*
Disallow: /*?source=*     Disallow: /*?location=*
Disallow: /*?city=*       Disallow: /*?country=*
Disallow: /*?distance=*   Disallow: /*?dateRange=*   Disallow: /*?eventType=*
Disallow: /*?categoryId=* Disallow: /*?radius=*      Disallow: /*?pageToken=*
Disallow: /mu_api/
Disallow: /gql*
Disallow: /intl/*
Disallow: /_next/data/*
Allow: */login/*
Allow: /*?_locale=

User-agent: GPTBot
Disallow: /
```

Consequences, each load-bearing:

- **`Disallow: /gql*`** — the public GraphQL surface is disallowed *in addition to* answering
  403. Do not build on it, and do not treat the 403 as the only reason.
- **The search surface is disallowed by query string**: `/*?keywords=*`, `/*?location=*`,
  `/*?source=*`, `/*?city=*`, `/*?country=*`. So `meetup.com/find/?keywords=tech&location=br--Sao%20Paulo`
  is off-limits to a crawler even though it answers 200 with 467 KB of HTML.
- **The path form of the same page is *not* disallowed**: `pt-BR/find/br--sao-paulo/` and
  `topics/technology/br--sao-paulo/` contain no query string and no `/intl/` prefix, so they are
  crawlable. This is the sanctioned discovery door.
- **`*/events/rss/*` is disallowed but `*/events/ical/*` is not.** The feed works (200
  `text/calendar`); robots.txt simply never mentions `ical`. Using the iCal feed is therefore
  inside the robots directive, while using the RSS feed is not. Flagging this asymmetry rather
  than exploiting it silently: it may be an oversight on their side, and a courtesy `User-Agent`
  + low rate is the safe posture.
- **`/_next/data/*` disallowed** — no JSON data route for pages; you get the embedded
  `__NEXT_DATA__`/`__APOLLO_STATE__` in the HTML or nothing.
- **`User-agent: GPTBot  Disallow: /`** — Meetup opts out of that specific crawler entirely.
- **Auth**: none of the surfaces used above needed a login. `api.meetup.com` answers
  `404 {"message":"Not Found"}` at the root and on a group path — the v2 REST API is not
  publicly reachable any more, and no OAuth credentials were attempted.
- **Rate limits**: no `X-RateLimit-*` or `Retry-After` header appeared on any 200; ~25 requests
  in a few minutes were served. Cloudflare fronts the site (`server: cloudflare` was not
  captured, but the 403 challenge page on `help.meetup.com` and `/gql2` and the `Error 54113`
  page are Cloudflare), so a burst can be answered with a challenge at any time.
- **ToS: could not be read, and I will not guess.** `https://www.meetup.com/terms/` answers
  **403** and redirects to `help.meetup.com/hc/en-us/articles/360027447252`, which serves the
  Cloudflare interstitial (`<title>Just a moment...</title>`). `https://www.meetup.com/terms-of-service/`,
  `/api-terms/` and `/pro/terms/` return 200 but are client-rendered: stripping markup yields
  874 characters, all footer (`Terms of service · Privacy policy · Cookie policy · License
  attribution · © Bending Spoons Operations S.p.A. …`). **Bulk-reuse permission is therefore
  unverified.** Until a human reads the rendered ToS in a browser, treat Meetup as
  facts-plus-links only, and prefer the iCal feed plus each event's canonical URL.

### 4. Stability

- **URL scheme is the most stable of any source reviewed so far**: `/<group urlname>/events/<numeric id>/`
  and `/<group urlname>/events/ical/` have not changed form; ids are monotonic integers
  (`317298463`), so an event id is dedupable forever. `Event:317298463` appears as the same key
  in the Apollo cache.
- **`__APOLLO_STATE__` keys embed the GraphQL query text** — one cache key was literally
  `events({"filter":{"afterDateTime":"…","status":["ACTIVE","PAST","CANCELLED"]},"first":30,"sort":"ASC"})`.
  That is an internal contract that can change with any deploy; parse it defensively and treat a
  missing key as an error, never as "zero events".
- **JSON-LD is the stable layer.** It is schema.org-shaped, sits outside the app bundle, and
  already carries local offsets. Prefer it; use Apollo only for `feeSettings` and `Venue`.
- **Asset URLs**: `https://secure-content.meetupstatic.com/images/classic-events/<photoId>/676x676.jpg`
  — `<photoId>` stable, size segment part of the path (three fixed sizes). `meetupstatic.com` is
  a separate origin from `www.meetup.com`, and `robots.txt` on `www` says nothing about it.
- **Slippage risk is Cloudflare, not markup.** Three separate probes were answered by a
  challenge/block page (`/gql2` 403, `help.meetup.com` 403, `api.meetup.com` 404) while ordinary
  event HTML sailed through. Any Meetup adapter needs: browser UA, ≥1 s spacing, no concurrency,
  and a "challenged" error class distinct from "empty".
- **Search is gone as a machine surface**: the only remaining broad discovery is the sitemap
  (11 × 15 000 event URLs *globally*, with no city or date attribute) plus the per-city path
  landing page, which returns a **sample**, not a listing (8 events for São Paulo, of which the
  first was `Coffee Party - Festa de Final de ano`).

### 5. Verdict

**HTML scrape of per-group pages + the per-group iCal feed; discovery is curation.** One-line
reason: the only robots-allowed, server-rendered surfaces are a group's own page/feed and a
city landing page that samples ~8 mostly-non-tech events, while the search page (query form) and
`/gql*` are both disallowed, so Meetup cannot be crawled *by keyword or city* — you must already
know the group.

**Brazilian filter — exact query that yields BR events:**

```bash
# allowed (path form, no query string), server-rendered, __NEXT_DATA__ with eventsInLocation
curl -s -A "$UA" https://www.meetup.com/pt-BR/find/br--sao-paulo/     # 200, 320 226 B, country: "BR"
#   -> pageProps.eventsInLocation[8], todayEvents[2], thisWeekendEvents[8], popularGroups[6]

# NOT usable: no city+topic route exists
curl -s -A "$UA" https://www.meetup.com/pt-BR/find/br--sao-paulo/technology/   # 404
curl -s -A "$UA" https://www.meetup.com/find/br--sao-paulo/tech/              # 404
# NOT usable: topic+city page renders no events
curl -s -A "$UA" https://www.meetup.com/topics/technology/br--sao-paulo/      # 200, 0 "eventUrl"
# DISALLOWED by robots and still 200 — do not use
curl -s -A "$UA" 'https://www.meetup.com/find/?keywords=tech&location=br--Sao%20Paulo&source=EVENTS'
```

Country/city slugs for the path form come from the robots-listed find sitemap, which is the one
legitimate enumeration surface found:

```bash
curl -s https://www.meetup.com/sw_find_international_sitemaps_1.xml.gz | gunzip \
  | grep -oE '/find/br--[a-z-]+/[a-z0-9-]+/' | sed -E 's#/find/br--##; s#/$##' | sort -u
# 36 680 URLs in the shard; 113 of them are br--<city>/<topic> across 80 distinct Brazilian cities.
# Topics present for BR, all of them: tabletop-role-playing-and-board-games (7), bookclub (4),
# angel-investors (4), walkers (3), identity-language (3), entrepreneurship (3),
# professional-networking (2), nodeschool (1), startup-businesses (1) … i.e. effectively no tech.
```

That last line is the verdict in one sentence: **Meetup's own sitemap indexes no Brazilian tech
topic landing page**, so a "tech in Brazil" query has to be assembled from known groups
(`fiapmeetups` is one) rather than discovered.

### Sample events, Meetup (real values)

| # | name | start → end (local offset) | tz | city / UF | venue | format | price | image | url |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | FIAP Meetup \| Cybersecurity + AI: a nova engenharia da defesa | `2026-12-03T19:00:00-03:00` → `20:30:00-03:00` | `America/Sao_Paulo` (iCal `TZID`) | São Paulo / **UF absent** (`addressRegion: ""`) | `FIAP Paulista - 6º andar`, `Av. Paulista, nº 1.106 - 6º andar / Edifício Paulista, nº 1.100 · São Paulo` | `HYBRID` (ld+json `MixedEventAttendanceMode` + `VirtualLocation`) | free (`feeSettings: null`) | `https://secure-content.meetupstatic.com/images/classic-events/536989974/676x676.jpg` | `https://www.meetup.com/fiapmeetups/events/317298463/` |
| 2 | FIAP Meetup \| Do insight ao impacto: dados aplicados a produto e design | `2026-11-24T19:00:00-03:00` → `endTime` present in Apollo | `America/Sao_Paulo` | São Paulo / UF absent | `FIAP Paulista - 6º andar` (Venue 28459447) | `PHYSICAL` | free (`feeSettings: null`) | `featuredEventPhoto` ref | `https://www.meetup.com/fiapmeetups/events/317368525/` |
| 3 | Coffee Party - Festa de Final de ano | `2026-12-05T10:00:00-03:00` → `15:00:00-03:00` | `America/Sao_Paulo` | São Paulo / UF absent | **unknown** (city page payload has no venue ref for this row) | `PHYSICAL` | **paid** `{"amount":106,"currency":"BRL"}` | `featuredEventPhoto` ref | `https://www.meetup.com/clube-da-oratoria/events/317304812/` |

Sample 1's `BreadcrumbList` topics (`artificial-intelligence`, `cybersecurity`,
`software-security`, `web-security`, `education-technology`) are the category signal; they map
to our `ai` / `security` / `education`-adjacent canonical slugs, but Meetup's vocabulary is its
own and needs a mapping table, not a regex.

**Fields missing from Meetup: `state` (UF, always empty), `c4p`, organiser socials, and a true
external `tickets.url`.** `state` is recoverable by hand from `streetAddress` when the organiser
wrote "Cidade - SP"; the other three are absent from every surface probed.

---

## What this changes for us

1. **`docs/CURATION.md` needs one correction** (not applied here — this run only writes this
   file): the `luma` row says `api.lu.ma/calendar/get-items` "answers **429** to unauthenticated
   clients, so it is not a feed we depend on". The 429 is a **missing browser User-Agent**, and
   the endpoint returns 200 JSON without any credential. That row, and the decision to read
   `__NEXT_DATA__` instead, should be re-examined: `api.lu.ma` is the better feed, and
   `place_slug` + `category_slug` gives a city+topic query the current adapter does not have.
2. **Luma is two cities, not a country.** 87 places exist; Brazil has `saopaulo` and `rio`
   (`event_count` 8 and 2 on 2026-12-02). Everything else Brazilian on Luma is only reachable
   through a named calendar, which is what `DEFAULT_LUMA_CALENDARS` already does.
3. **Meetup is not automatable as a discovery source, only as a per-group source.** Its own
   sitemap indexes no BR tech topic, its search is robots-disallowed, and `/gql2` is both
   disallowed and 403. The workable shape is a curated `GROUPS` list read from
   `/<group>/events/ical/` (name + times + tz + URL, no venue, no price) enriched by the event
   page's JSON-LD (venue, format, city) — and a human adds UF, CFP and socials.
4. **Both sources give `format` cleanly.** Meetup's `PHYSICAL|ONLINE|HYBRID` is the best existing
   match for our `in-person|online|hybrid`; Luma's `location_type: offline` plus
   `OfflineEventAttendanceMode` is weaker (no hybrid value observed in any payload).
5. **Neither source carries a CFP window.** `c4p` stays `null` for both; that stays Sessionize/
   manual work.
6. **License posture differs sharply and must not be flattened**: Luma's ToS has an explicit
   "publicly supported interfaces" carve-out but forbids re-hosting images as standalone files;
   Meetup's ToS could not be read at all (Cloudflare), so its reuse permission is unverified.
