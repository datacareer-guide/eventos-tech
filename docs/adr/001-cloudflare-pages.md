# ADR 001 — Host on Cloudflare Pages, with a Pages Function for submissions

- **Status:** accepted
- **Date:** 2026-12-01

## Context

The site is currently deployed twice: `deploy.yml` (peaceiris → `gh-pages`) and `nuxtjs.yml` (`actions/deploy-pages`). Only one can succeed, Pages source is the `gh-pages` branch, and HTTPS is not enforced. Two workflows fire on every push to `main`, so failures are ambiguous and the slower one silently wins.

The contribution loop is also broken at the network boundary: `create-event-pr.yml` parses an issue-form body as JSON, throws on every submission, never sets the step output it later reads, and has no `permissions:` block. Fixing the parser still leaves a bad contributor experience — an issue → branch → PR dance with no way to see the result before merge.

Requirements that decide the host:

1. A **preview URL per pull request**, so a contributor sees their event rendered before a maintainer merges.
2. A way to accept a submission form **without** a bot committing to the repo from a workflow.
3. Static output stays static — no server to operate, no runtime cost when idle.

## Decision

Move hosting to **Cloudflare Pages**.

- Nuxt keeps producing a fully static build; Pages serves it from its edge, with `main` as production and every branch/PR as an immutable preview deployment.
- `/submeter` is a **Pages Function** (`functions/submeter.ts`) that validates the payload server-side, then opens a draft PR through the GitHub API with a bot token. The form posts to a same-origin route; no token ever reaches the browser.
- The two GitHub Pages workflows are deleted. Cloudflare Pages owns deploy; GitHub Actions owns checks only (typecheck, lint, content schema, build, links, axe).
- HTTPS, custom domain, and cache headers are Pages configuration, not workflow steps.

## Consequences

- One deploy path, and preview URLs are a platform feature rather than a workaround.
- The submission path becomes a small piece of server-side code to own: a token with `contents: write` / `pull-requests: write` scoped to this repo, plus rate limiting and spam handling in the Function.
- Vendor lock-in is real but shallow: the output is still a static directory, so leaving costs a config change plus rewriting one Function.
- The broken Issue→PR Action is not repaired — it is replaced. Closing that loop is a schema + Function concern, not a YAML one.
