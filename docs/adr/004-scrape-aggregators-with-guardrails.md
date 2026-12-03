# ADR 004 — Scrape the aggregators, with guardrails

- **Status:** accepted
- **Date:** 2026-12-02

## Context

Three studies (`docs/research/sources-*.md`, 1.4k lines) measured what each candidate source publishes.

- Only **devopsdays-web** carries a reuse licence (Apache-2.0).
- **confs.tech** is MIT but has zero Brazilian records for 2026.
- **Luma** exposes a public JSON API. **Sympla**, **divulga.dev** and the **agenda-tech-brasil queue** are HTML or git payloads with no licence and, in Sympla's case, no reachable ToS.
- **CNCF** disallows `/api/` in robots and allows its sitemap.
- **Meetup** allows per-group `ical` and JSON-LD, and disallows search and `/gql`.

The project goal is a current hub for Brazilian tech events. Without discovery the site has 16 events, four of them from 2025, and the archive stops. Waiting for a licence on each provider means waiting forever, and most of these sources publish bare facts: name, date, city, link.

## Decision

Ingest from every source that publishes facts we can verify, including those without a licence. Facts are not the copyrighted part; the prose is. The guardrails below are what makes the tradeoff defensible:

1. **Facts plus links, never prose.** An adapter stores name, dates, city/UF, venue, format, price, links, image URL, plus a `sources[]` entry. It never copies a description, an "about" paragraph or a speaker bio. Every event body is written by the curation pipeline.
2. **The organiser page wins.** A provider record is a lead. Before an event is written as `status: confirmed`, the verification step opens the organiser's own page and confirms at least the date and the city. A record that cannot be verified enters as `status: tbd` or is dropped.
3. **Attribution is mandatory.** `sources[]` names the provider and the exact URL with `fetchedAt`, and `/sobre` states which providers the site reads. Credit is not optional and not buried.
4. **Polite fetching.** One request per second per host, a `User-Agent` naming the project and a contact URL, a 24h cache, and a hard stop on 403/429 for that host for the rest of the run.
5. **robots and explicit blocks are honoured where a directive exists.** For a source that serves no directive, the decision above applies, and it is recorded per source in `docs/research/import-plan.md`.
6. **No mirroring.** The site never reproduces another site's list, filters or ranking. It stores selected facts for selected events.
7. **Removal on request.** `/sobre` carries a contact line: any organiser can ask for their event or its image to be removed, and the removal is a normal content edit.

## Consequences

- The archive and the 2027 radar start filling without a partnership per provider.
- Legal exposure shifts from "we copied their content" to "we indexed their facts and linked back", which is the position we accept and document.
- Scrapers break. Every adapter needs a fixture test that fails when the shape changes, plus a zero-result warning so silence is never mistaken for an empty week.
- Image hotlinks rot (the 2025 Python Brasil banner already 404s). Cards handle a missing banner, and an event with no verified image is a text card, not a broken picture.
- Curation load is the real cost: discovery is cheap, verification is not. The `status: tbd` bucket exists so an unverified lead is visible without pretending certainty.
