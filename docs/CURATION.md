# Curation playbook

How a candidate becomes an event on the site. Written for human curators and for
the scheduled agents/threads that discover candidates (ADR 003): automation may
open a pull request, but the merge is the curation decision.

## Where events come from

Priority Brazilian sources, API or public feed first, scraping last and only
where the terms allow it:

| Source | What it gives | Access |
| --- | --- | --- |
| [Luma](https://lu.ma) | meetups, community nights | public event pages; API on request |
| [devopsdays.org](https://devopsdays.org) | devopsdays editions, city + dates | public site data per city |
| [community.cncf.io](https://community.cncf.io) | KCD, CNCF chapters (Bevy-scheduled) | public community API |
| [Sessionize](https://sessionize.com) | CFPs and the conferences that publish there | public event pages, CFP deadlines |
| [GDG](https://gdg.community.dev) | Google Developer Groups, DevFest | public chapter/event feed |
| Python Brasil, TDC (The Developer's Conference), Codecon, FrontIn, Roadsec, AWS Community Day | the large annual Brazilian conferences | official site per edition |
| Sympla, Meetup, Guild | ticketed community events | public event pages; no stable API — agent-assisted discovery, human confirms |

Rules that keep the pipeline honest:

- Prefer a feed or API over HTML; prefer HTML over nothing. Record the provider
  and URL in `sources[]` either way.
- Do not copy ticket prices, dates or venue names from an aggregator when the
  organiser's own page exists — aggregators go stale first.
- An announced event without a confirmed date is still content: enter it with
  `status: tbd` and it appears under "Anunciados".

## Workflow

1. **Discover.** Run the discovery pass for the sources above, or take a
   candidate from an issue, a DM, or a reader. Collect: official URL, dates,
   city/venue, format, price, CFP window, category candidates.
2. **Verify** every field against the organiser's page — link, date, timezone
   offset, format (in-person / online / hybrid), ticket URL. If a field is not
   confirmed, leave it out (or `null`); never write `TBD`, and never invent a
   number. Set `verifiedAt` to the day you looked.
3. **Write the file** at `content/events/<year>/<slug>.md`, where `<year>` is the
   year of `startDate` (a `tbd` event goes in the year it was announced for).
   Use a canonical category slug from `content/taxonomy.yml`; aliases are for
   ingest, not frontmatter. Fill `sources[]` with provider + URL + `fetchedAt`.
4. **Upgrade, don't duplicate.** If the event already has a file, update it —
   a `tbd` entry becoming `confirmed` is the normal path. Check the slug and the
   name/city/date before creating a new file; the validator catches collisions
   and near-duplicates, but two files for one event are a curation bug.
5. **Summarize in pt-BR.** Write the body yourself: two or three paragraphs on
   what the event is, who it is for, and what the programme looks like. Never
   paste the organiser's copy wholesale — it is their marketing text, not ours,
   and duplicated text reads as filler.
6. **Validate and test.**
   ```bash
   npm run validate:events   # schema, taxonomy, year folder, duplicates
   npm test                  # schema/date fixtures must stay green
   ```
   Fix what the validator reports; it prints `file: field: message`.
7. **Open one review PR.** Batch the run's candidates into a single PR with a
   short summary of what was added, updated and rejected (and why). Never push
   to `main`, never merge your own discovery run — a human reviews the diff and
   merges. That merge is the quality gate the site depends on.

## Checklist before opening the PR

- [ ] `npm run validate:events` exits 0.
- [ ] `npm test` passes with nothing skipped.
- [ ] Every entry has `sources[]` and a `verifiedAt`.
- [ ] Categories are canonical slugs.
- [ ] Descriptions are written, in pt-BR, not copied.
- [ ] Dates carry a timezone offset and the folder year matches `startDate`.
- [ ] The PR body lists additions, updates and rejections.

## Adapters and the discovery run

`scripts/ingest/` turns the sources above into `content/events/<year>/<slug>.md`
files. It runs on the committed toolchain, with no server and no API key:

```bash
./node_modules/.bin/jiti scripts/ingest/run.ts                 # dry-run, all sources
./node_modules/.bin/jiti scripts/ingest/run.ts --source luma    # one source
./node_modules/.bin/jiti scripts/ingest/run.ts --write          # create the files
npm run validate:events                                         # then validate
```

The run never edits an existing file: a slug it already has is reported as
`duplicate`, so `--write` twice creates nothing the second time. An upgrade (a
`tbd` edition getting a date, a CFP closing) stays a reviewable human edit. The
run also drops candidates whose last day is behind today (`past`) — a discovery
run proposes what is next, never what happened. A source that answers with
nothing is printed as `!! <source>: 0 candidatos` on stderr, because a silently
empty adapter looks exactly like a quiet week.

What each adapter reads, and what it deliberately does not:

| Adapter | Public surface used | Limits found on 2026-12-02 |
| --- | --- | --- |
| `devopsdays` | GitHub listing of `devopsdays/devopsdays-web` `data/events/<year>/` plus each edition's `main.yml` | The repository has no country field, so `BR_CITY_SLUGS` in `adapters/devopsdays.ts` is the discovery boundary; `coordinates` confirms Brazil. Unauthenticated GitHub allows 60 requests/hour — set `GITHUB_TOKEN` to raise it. Organisers write sloppy values (`T8:00:00-03:00`), which are zero-padded, never reinterpreted. An edition with no date in a year that already started is reported, not published. |
| `cncf` | `community.cncf.io/api/chapter_slim/` and `/api/event_slim/for_chapter/<id>/` (Bevy) | Only one Brazilian chapter is listed (KCD Brasil, id 410) and its latest edition is 2026-09; the events payload carries no venue or price, so those stay absent. The old `/api/events/?chapter=` routes answer 404 now. `robots.txt` also disallows `/api/` with `Crawl-delay: 2`, so read `sitemap-events-<YYYY-MM>.xml` plus the page JSON-LD instead of any `/api/` route. |
| `luma` | `__NEXT_DATA__` on `lu.ma/<place>` and `lu.ma/<calendar>` | Works unauthenticated and carries name, UTC instants, timezone, calendar and geocoded address. `api.lu.ma/discover/get-paginated-events` answers **200 JSON** unauthenticated (both with and without a browser UA, re-verified 2026-12-02); `api.lu.ma/calendar/get-items` is the route that answers 429, so read discovery, not the calendar route. A place page mixes music and museum nights into a city listing: entries from a place must match a tech signal, entries from a named calendar are trusted. Calendars and places are curated lists in `adapters/luma.ts`. |
| `sessionize` | `sessionize.com/<slug>/` server-rendered CFP page (name, event date, venue block, organiser site, call state) | There is **no public event directory**: `sessionize.com/events/` is the speaker directory, and `api/v2/<eventId>/view/...` needs the organiser's numeric id. This adapter therefore contributes CFP windows for conferences already in `CURATED_CFP_URLS`, and reports `needs-curation` when that list has no open call. |

Sources with no feed are still curated by hand, from the organiser's own page:
`thedevconf.com` (TDC editions and their Call4Papers), `pythonbrasil.org.br`,
`codecon.dev`, `frontin.com.br`, `gdg.community.dev`, Sympla, Meetup and Guild.
The 2027 TDC dates, for instance, only exist in the calendar config of
`thedevconf.com/tdc/2027/`; they are transcribed by a human with a `verifiedAt`,
not scraped.

Two rules the generated files follow, worth keeping when you edit them by hand:

- A UTC instant is kept as published (`2026-12-04T17:00:00Z`) with the event's
  `timezone` beside it; a date-only value (`2027-08-03`) means the organiser has
  not published a time, and `allDay: true` says so.
- The body is composed from structured facts (date, place, venue, format,
  categories, CFP window) and cites the provider. The provider's own marketing
  copy is never pasted.
