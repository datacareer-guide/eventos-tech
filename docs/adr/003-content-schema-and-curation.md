# ADR 003 — Typed content schema, canonical taxonomy, hybrid curation

- **Status:** accepted
- **Date:** 2026-12-01

## Context

Three separate problems share one root cause: content shape is unenforced.

- **Sentinels instead of absence.** `image: TBD`, `price: TBD`, `"A partir de R$445,00"` in a numeric field. An event with no confirmed date, venue, or price has no honest representation, so authors write strings and the type system cannot help.
- **Taxonomy drift.** Categories arrive as `IA`, `ai`, `Dados`, `data` — the same concept under different slugs, so filters and grouping are unreliable.
- **Stale data.** Four events, all 2025, all rendering "Evento passado". Nothing refreshes the site, and nothing tells a reader an entry may be out of date.

Two constraints on any solution: ingestion must not require a server, and curation must not be dropped in favour of automation — an events site that lists everything is as useless as one that lists nothing.

## Decision

**1. One zod collection schema, no sentinel strings.**

Absent data is optional or `null`, never a string. Core fields: `name`, `slug`, `status` (`announced | confirmed | tbd | postponed | cancelled`), `startDate`/`endDate` (ISO with offset), `timezone` (default `America/Sao_Paulo`), `format` (`in-person | online | hybrid`), `city`/`state`/`country`, `venue?`, `isFree`, `price? { from, currency, note }`, `links[]`, `tickets?`, `c4p?`, `categories[]`, `image? { src, alt, credit } | null`, `submitter?`, `sources[]`, `verifiedAt?`.

Follow-on rules: link sanitization drops anything that is not `http(s)` at render, so a placeholder can never ship as a link; one module owns date and status derivation (active, past, upcoming, on sale) instead of four copies.

**2. Canonical taxonomy.** One `content/taxonomy.yml` maps slug → pt-BR label + aliases. Existing frontmatter keeps working through the alias map; new content must use a canonical slug. CI rejects unknown categories.

**3. Hybrid curation.** Automated discovery, human merge gate.

- Adapters, API first, scraping last and only where terms allow: **Sessionize** (CFP deadlines), **devopsdays.org**, **community.cncf.io** (KCD/CNCF, including Bevy-scheduled chapters), **Luma**, **GDG** chapters. Each candidate keeps `sources[]` and `fetchedAt`.
- Runs are idempotent and open a **review PR**, never push to `main`. The merge is the curation decision, which keeps quality from decaying with volume.
- An announced event without a confirmed date enters as `status: tbd` and appears under "Anunciados" — it is upgradable by a later run rather than blocked.
- `verifiedAt` older than a set age renders a "pode estar desatualizado" note; past events move to the year archive automatically.

**4. Static distribution closes the notification issue (#8).** Per-event `.ics` generated at build, plus a site-wide RSS feed and a subscribable calendar. No dynamic host, no permission prompt, no Web Push.

## Consequences

- `TBD` becomes unrepresentable; the whole class of "type says number, content says TBD" bugs disappears at the schema boundary.
- Adding a category becomes a taxonomy change, which is the point.
- Ingestion is deliberately a PR generator, not a publisher: it costs review time, and that cost is the quality gate.
- Adapters rot. Each needs a smoke test and a "0 results" alarm rather than silent emptiness.
- RSS and `.ics` cover what Web Push promised, statically, with no cookie banner and no server.
