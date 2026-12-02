# DESIGN.md

Durable visual contract for eventos-tech. Amend here before deviating; implementation detail lives in code.

## 1. Foundations

**Typography**

- PixelOperator 400 for wordmark, headings, nav, month headers, and dates at **≥ 16 px**, rendered at native scale (no fractional scaling, no letter-spacing hacks).
- PixelOperator-Bold as a real weight-700 face — never synthetic bold. Synthetic bold is what made the original headings muddy.
- Clean humanist sans for prose, CFP details, forms, and metadata **below 16 px**. Pixel type is never used for body copy under 16 px.
- `font-variant-numeric: tabular-nums` on all dates, times, prices, and counts. Verify the shipped font carries `tnum`; if not, fall back to the sans for those runs.

**Spacing** — one 4 px scale (`4 / 8 / 12 / 16 / 24 / 32 / 48 / 64`). No arbitrary pixel values.

**Color** — semantic tokens only, light-first with a paired dark value per token; no `dark:` overrides scattered at call sites.

| Token | Light | Dark | Rule |
|---|---|---|---|
| `--accent` | `#0369A1` | `#38BDF8` | interactive, links, active states |
| `--accent-strong` | `#1D4ED8` | `#60A5FA` | pressed / emphasis |
| `--surface` | `#FFFFFF` | `#111827` | page and card base |
| `--surface-raised` | `#F8FAFC` | `#1F2937` | list rows, inset panels |
| `--ink` | `#111827` | `#F9FAFB` | primary text |
| `--ink-muted` | `#4B5563` | `#9CA3AF` | secondary text |
| `--border` | `#E5E7EB` | `#374151` | hairlines and card edges |
| `--border-strong` | `#64748B` | `#6B7280` | boundaries that must survive the 3:1 non-text minimum (4.76:1 on white, 3.76:1 on `#111827`) |
| status info / success / warning / error | as existing pairs | as existing pairs | always paired with an icon + label |

Contrast: ≥ 4.5:1 for body text, ≥ 3:1 for large text and UI boundaries, measured against the surface actually behind the element.

**Icons** — 16×16 and 20×20 only, pixel-aligned to the 4 px grid, 1–2 px strokes, `currentColor`. Never scale an icon to a size it was not drawn for.

**Motion** — named properties only (`transition: background-color, border-color, transform, box-shadow`). Never `transition: all`. Hover rules live inside `@media (hover: hover)`. Every interactive element gets a `:focus-visible` ring, 2 px, offset 2 px, accent on surface.

## 2. Component decisions

- **Status badge** — one component, one shape, one size. Icon + text label, never colour alone. Badge vocabulary is fixed: `Gratuito`, `CFP aberto`, `Ingressos à venda`, `Anunciado`, `Adiado`, `Cancelado`, `Evento passado`.
- **Card** — flat, editorial, not a floating panel: 1–1.5 px `--border` edge, radius 2–4 px concentric with inner padding (inner = outer − padding − border), zero heavy drop shadows. Hover changes border colour and accent, not elevation.
- **List row** — dense single line: date block, title, city, status badge. Whole row is the link target; hover tint on `--surface-raised`.
- **Event timeline** — sticky within the event page column, offset below the header, never overlapping content on narrow widths.
- **Button** — min 40×40 px desktop, 44×44 px touch; 2–4 px radius; primary is filled accent, secondary is border-only. Disabled is dimmed **and** `aria-disabled`, never colour-only.
- **Form control** — visible `<label for>` on every input; matching `type` / `inputmode`; errors wired with `aria-invalid="true"` + `aria-describedby`; on submit, focus moves to the first invalid field.
- **Missing banner** — a designed placeholder by event format (in-person / online / hybrid), not a broken image and not a stock gradient.
- **States** — every collection surface defines four explicit states: empty (what this means + one action), loading (skeleton with reserved size, no layout shift), error (cause in plain language + retry), success (confirmation that names what happened).

## 3. Layout & navigation

- **Page shells** — header, content column, footer. Content max-width 1120 px, single centered column for prose pages, two-column only on the event page (body + sticky timeline).
- **Collection views** — grid and list are two presentations of the same data; the choice lives in the URL so it is shareable and survives reload.
- **Month breaks** — grouped collections insert an explicit month header (pixel type, ≥ 16 px) at each calendar boundary; the header is sticky under the site header while its group is on screen.
- **Breakpoints** — design at 375 px and 1280 px. Everything between is fluid; no layout is designed only for 768 px.
- **Archive** — past events never mix into upcoming listings. They are one click away under a year or archive grouping, with their own count.

## 4. Voice

- pt-BR, second person, no jargon.
- Labels are action-first: `Ver evento`, `Submeter evento`, `Baixar calendário` — not `Clique aqui` or noun-only labels.
- Empty and error copy states the cause and the next step in one or two short sentences, no apology boilerplate, no exclamation marks.
- Dates are written out (`12 de março de 2026`); times carry the timezone only when it is not `America/Sao_Paulo`.

## 5. Non-goals

- No Playdate/arcade chunky offset hard shadows or extruded buttons.
- No confs.tech bare unstyled chrome — flat does not mean unfinished.
- No Luma visual cloning; the pixel identity stays ours.
- No generic SaaS heavy drop shadows, glassmorphism, or gradient hero overlays.
- No pixel type for body text below 16 px.
- No `transition: all`, no hover-only affordances, no colour-only state.
