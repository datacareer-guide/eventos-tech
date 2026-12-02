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
