/**
 * divulga.dev discovery adapter.
 *
 * The site is server-rendered Next.js with URL-state filters, and the listing is
 * the only machine-readable surface: zero `application/ld+json`, zero `<time>`,
 * zero `<img>` on both the list and the detail page, and `/robots.txt` answers
 * 404 (no ToS either). What it does publish, and what no other source states as
 * cleanly, is the format chip (`Presencial|Online|Híbrido`) and the `Grátis`
 * chip — so this adapter exists as a cross-check for exactly those two facts and
 * not as a primary discovery feed (`docs/research/import-plan.md`, source 5).
 *
 * Read today from `GET https://www.divulga.dev/`:
 *
 *   <div class="mes-grupo"><h2>Dezembro de 2026</h2></div>
 *   <a class="evento-row" href="/eventos/devopsdays-salvador-2026">
 *     <div class="data-bloco"><span class="dia">5</span><span class="mes">dez</span></div>
 *     <div class="evento-info-card">
 *       <h3>DevOpsDays Salvador 2026</h3>
 *       <div class="evento-meta"><span>Salvador - BA</span>
 *         <span class="tag tag-presencial">Presencial</span>
 *         <span class="tag tag-gratis">Grátis</span></div>
 *       <div class="tags-tech"><span class="badge-tag">CI/CD</span>…
 *         <span class="badge-tag badge-tag-mais">+<!-- -->1</span></div>
 *     </div>
 *   </a>
 *
 * Consequences that shape the parser:
 *
 * - The row carries **no year**. It is read from the detail link slug
 *   (`/eventos/<slug>-2026`); when the slug has none (2 of 6 upcoming rows, e.g.
 *   `/eventos/tdcx-porto-alegre`) the `mes-grupo` heading that wraps the row
 *   supplies it, and a row with neither is refused into `filtered[]`. When the
 *   two disagree the row is refused instead of choosing one: a moved edition
 *   whose slug kept the old year is a curator decision, not a parser guess.
 * - The row carries **no time and no timezone**, so `startDate` is a plain
 *   `YYYY-MM-DD` (`normalize.ts` then writes `allDay: true`) and `timezone`
 *   stays absent.
 * - The tag strip is truncated by the provider (`+N`), so `signals` is a partial
 *   list; a note says so instead of implying the event has three tags.
 * - A missing format chip is a shape break, not a default: the row is refused and
 *   the run reports `partial`, so a renamed class alarms instead of silently
 *   turning every hybrid event in-person.
 * - `?quando=passados` (85 rows) is not walked: `run.ts` drops every candidate
 *   whose event already ended, so the archive would cost a request per run and
 *   contribute nothing. `?uf=`, `?tipo=` and `?gratuito=` narrow this same list
 *   and stay a curator's tool.
 * - The site is Brazil-only (`eventos tech do Brasil`), which is the country
 *   filter; the UF comes from the row itself.
 */

import type { EventFormat } from '../../../shared/event-schema'

import {
  type AdapterOptions,
  type AdapterResult,
  type CandidateEvent,
  type FilteredRecord,
  clock,
  http,
  stamp,
} from '../types'

const ORIGIN = 'https://www.divulga.dev'
const PROVIDER = 'divulga.dev'
/** The unfiltered upcoming list; the site is Brazil-wide, so no `uf` is needed. */
const LISTING_URL = `${ORIGIN}/`
const MAX_CANDIDATES = 40
const DETAIL_PREFIX = '/eventos/'

/** Three-letter month abbreviations the day block uses (`dez`, `nov`, …). */
const MONTHS: Record<string, number> = {
  jan: 1,
  fev: 2,
  mar: 3,
  abr: 4,
  mai: 5,
  jun: 6,
  jul: 7,
  ago: 8,
  set: 9,
  out: 10,
  nov: 11,
  dez: 12,
}

const FORMAT_BY_CHIP: Record<string, EventFormat> = {
  presencial: 'in-person',
  online: 'online',
  hibrido: 'hybrid',
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: '\'',
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
}

/** Row text as a browser would read it: tags dropped, entities decoded, spaces collapsed. */
function text(value: string): string {
  return decodeEntities(value.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

/** `Rec&#x27;n&#x27;Play` and `A &amp; B` are the same name to a reader. */
function decodeEntities(value: string): string {
  return value
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/&(#x[\da-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, body: string) => {
      if (body.startsWith('#x') || body.startsWith('#X')) {
        return fromCode(Number.parseInt(body.slice(2), 16), match)
      }
      if (body.startsWith('#')) return fromCode(Number.parseInt(body.slice(1), 10), match)
      return ENTITIES[body] ?? match
    })
}

function fromCode(code: number, fallback: string): string {
  if (!Number.isFinite(code) || code < 1 || code > 0x10ffff) return fallback
  return String.fromCodePoint(code)
}

/**
 * `devopsdays-salvador-2026` -> 2026; `tdcx-porto-alegre` and
 * `307-temporary-security-conference-2026` -> 2026 only from the trailing token.
 * The dash/slash boundary keeps `307` from reading as a year.
 */
export function yearFromSlug(slug: string): number | null {
  const matches = [...slug.matchAll(/(?:^|[-_/])((?:19|20)\d{2})(?=[-_/]|$)/g)]
  const last = matches[matches.length - 1]?.[1]
  return last ? Number(last) : null
}

/** `5` -> a one-day block, `5–6` (en dash, as rendered) -> a two-day block. */
export function parseDayRange(raw: string): { start: number, end: number } | null {
  const match = /^(\d{1,2})(?:\s*[–—-]\s*(\d{1,2}))?$/.exec(raw.trim())
  const first = match?.[1]
  if (!first) return null
  const start = Number(first)
  const end = match?.[2] ? Number(match[2]) : start
  if (!isDayOfMonth(start) || !isDayOfMonth(end) || end < start) return null
  return { start, end }
}

function isDayOfMonth(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 31
}

/** Rejects `2026-02-30` instead of letting `Date` roll it into March. */
function isoDay(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day))
  const valid =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  if (!valid) return null
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** `Salvador - BA` -> both; `Online` -> neither; an unparsed tail keeps the city alone. */
export function parsePlace(raw: string): { city: string | null, state: string | null } {
  const value = raw.trim()
  if (!value || /^online$/i.test(value)) return { city: null, state: null }
  const match = /^(.+?)\s*[–-]\s*([A-Z]{2})$/.exec(value)
  const city = match?.[1]
  const state = match?.[2]
  if (city && state) return { city: city.trim(), state }
  return { city: value, state: null }
}

export interface DivulgaRow {
  externalId: string
  name: string
  detailUrl: string
  slug: string
  /** `YYYY-MM-DD`; the source publishes no time, so this is a whole day. */
  startDate: string
  endDate: string
  year: number
  yearSource: 'slug' | 'month-group'
  format: EventFormat
  city: string | null
  state: string | null
  /** Only true when the `Grátis` chip is printed; absent is not "paid". */
  isFree: boolean
  tags: string[]
  /** The provider truncates the tag strip and prints `+N` for the rest. */
  tagsTruncated: boolean
}

export interface DivulgaListing {
  /** `<a class="evento-row">` anchors found, before any of them was dropped. */
  scanned: number
  rows: DivulgaRow[]
  /** Rows the parser refused, with the reason a curator needs to re-check. */
  filtered: FilteredRecord[]
}

type DivulgaRowResult =
  | { kind: 'row', row: DivulgaRow }
  | { kind: 'filtered', filtered: FilteredRecord }

/**
 * One anchor -> one row or one recorded refusal. Pure: fixture tests call the
 * listing parser with a string and get the same answer without a network.
 */
function parseRow(anchor: string, headingYear: number | null): DivulgaRowResult {
  const href = /\bhref="([^"]+)"/.exec(anchor)?.[1]
  const name = text(/<h3[^>]*>([\s\S]*?)<\/h3>/.exec(anchor)?.[1] ?? '')
  const slug = href?.startsWith(DETAIL_PREFIX) ? href.slice(DETAIL_PREFIX.length) : null
  const label = name || (slug ?? '(linha sem título)')

  if (!href || !slug || slug.includes('/') || slug.includes('?') || slug.includes('#')) {
    return { kind: 'filtered', filtered: { name: label, reason: 'linha sem link /eventos/<slug>' } }
  }

  const externalId = `${ORIGIN}${href}`
  const detailUrl = externalId

  if (!name) {
    return { kind: 'filtered', filtered: { name: label, reason: 'linha sem <h3> com o nome' } }
  }

  const slugYear = yearFromSlug(slug)
  if (slugYear && headingYear && slugYear !== headingYear) {
    return {
      kind: 'filtered',
      filtered: {
        name,
        reason: `ano do link (${slugYear}) diverge do grupo de mês (${headingYear})`,
      },
    }
  }
  const year = slugYear ?? headingYear
  if (!year) {
    return {
      kind: 'filtered',
      filtered: { name, reason: 'sem ano no link nem no grupo de mês' },
    }
  }

  const days = parseDayRange(text(/<span class="dia">([\s\S]*?)<\/span>/.exec(anchor)?.[1] ?? ''))
  const monthLabel = text(/<span class="mes">([\s\S]*?)<\/span>/.exec(anchor)?.[1] ?? '')
  const month = MONTHS[monthLabel.toLowerCase().replace(/\.$/, '')]
  if (!days || !month) {
    return {
      kind: 'filtered',
      filtered: { name, reason: `bloco de data ilegível (dia "${days ? '' : '?'}", mês "${monthLabel}")` },
    }
  }

  const startDate = isoDay(year, month, days.start)
  const endDate = isoDay(year, month, days.end)
  if (!startDate || !endDate) {
    return { kind: 'filtered', filtered: { name, reason: `data inexistente no calendário: ${year}-${month}-${days.start}` } }
  }

  const chip = /\bclass="tag tag-(presencial|online|hibrido)"/.exec(anchor)?.[1]
  const format = chip ? FORMAT_BY_CHIP[chip] : undefined
  if (!format) {
    return {
      kind: 'filtered',
      filtered: { name, reason: 'sem chip de formato (Presencial|Online|Híbrido)' },
    }
  }

  const place = parsePlace(text(/<div class="evento-meta">\s*<span>([\s\S]*?)<\/span>/.exec(anchor)?.[1] ?? ''))
  const { tags, truncated } = parseTags(anchor)

  return {
    kind: 'row',
    row: {
      externalId,
      name,
      detailUrl,
      slug,
      startDate,
      endDate,
      year,
      yearSource: slugYear ? 'slug' : 'month-group',
      format,
      city: place.city,
      state: place.state,
      isFree: /\bclass="tag tag-gratis"/.test(anchor),
      tags,
      tagsTruncated: truncated,
    },
  }
}

function parseTags(anchor: string): { tags: string[], truncated: boolean } {
  const tags: string[] = []
  let truncated = false
  for (const match of anchor.matchAll(/<span class="(badge-tag[^"]*)">([\s\S]*?)<\/span>/g)) {
    const classes = match[1] ?? ''
    // `badge-tag badge-tag-mais` is the "+N" counter, not a tag.
    if (classes.includes('badge-tag-mais')) {
      truncated = true
      continue
    }
    const value = text(match[2] ?? '')
    if (value) tags.push(value)
  }
  return { tags, truncated }
}

/**
 * The whole listing in one pass, because the year lives on the heading that
 * wraps the rows: the scanner walks `mes-grupo` headings and `a.evento-row`
 * anchors in document order and remembers the last heading it saw.
 */
export function parseDivulgaListing(html: string): DivulgaListing {
  const entryPattern =
    /<div class="mes-grupo">[\s\S]*?<h2>([\s\S]*?)<\/h2>|<a\b[^>]*\bclass="[^"]*\bevento-row\b[^"]*"[^>]*>[\s\S]*?<\/a>/g

  const rows: DivulgaRow[] = []
  const filtered: FilteredRecord[] = []
  let scanned = 0
  let headingYear: number | null = null

  for (const match of html.matchAll(entryPattern)) {
    const heading = match[1]
    if (heading !== undefined) {
      const year = /\b((?:19|20)\d{2})\b/.exec(text(heading))?.[1]
      headingYear = year ? Number(year) : null
      continue
    }

    scanned += 1
    const parsed = parseRow(match[0], headingYear)
    if (parsed.kind === 'row') rows.push(parsed.row)
    else filtered.push(parsed.filtered)
  }

  return { scanned, rows, filtered }
}

export function toDivulgaCandidate(
  row: DivulgaRow,
  context: { fetchedAt: string, sourceUrl: string },
): CandidateEvent {
  const notes: string[] = []
  if (row.yearSource === 'month-group') {
    notes.push('ano lido do grupo de mês: o link de detalhe não traz o ano')
  }
  if (row.tagsTruncated) notes.push('a fonte mostra só parte das tags; "+N" indica as omitidas')

  return {
    externalId: row.externalId,
    name: row.name,
    startDate: row.startDate,
    endDate: row.endDate,
    status: 'confirmed',
    format: row.format,
    city: row.city,
    state: row.state,
    country: 'BR',
    venue: null,
    ...(row.isFree ? { isFree: true } : {}),
    // Their tech tags are free-form spellings; `normalize.ts` infers the slugs.
    categories: [],
    signals: [row.name, ...row.tags],
    links: [{ title: 'Página no divulga.dev', url: row.detailUrl }],
    sources: [{ provider: PROVIDER, url: context.sourceUrl, fetchedAt: context.fetchedAt }],
    notes,
  }
}

/**
 * One request to the upcoming list. A provider problem never throws: a refused
 * or reshaped page comes back as `warnings`, because a silent week is the one
 * outcome a discovery run must never report.
 */
export async function fetchDivulga(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const nowIso = stamp(now)
  const fetchImpl = http(options)
  const limit = options.limit ?? MAX_CANDIDATES
  // A backfill run also reads the archive listing; a normal run does not pay
  // for the extra request. Both pages share the same row markup.
  const listingUrls = options.includePast
    ? [{ url: LISTING_URL, label: 'próximos' }, { url: `${ORIGIN}/?quando=passados`, label: 'passados' }]
    : [{ url: LISTING_URL, label: 'próximos' }]

  const warnings: AdapterResult['warnings'] = []
  const notes: string[] = []
  const candidates: CandidateEvent[] = []
  const filtered: FilteredRecord[] = []
  let requests = 0

  const rows: Awaited<ReturnType<typeof parseDivulgaListing>>['rows'] = []
  let scanned = 0

  for (const listingUrl of listingUrls) {
    requests += 1
    let response: Response
    try {
      response = await fetchImpl(listingUrl.url, { headers: { accept: 'text/html' } })
    }
    catch (error) {
      warnings.push({
        code: 'blocked',
        url: listingUrl.url,
        message: `falha de rede: ${error instanceof Error ? error.message : String(error)}`,
      })
      continue
    }

    if (!response.ok) {
      warnings.push({ code: 'blocked', url: listingUrl.url, message: `HTTP ${response.status}` })
      continue
    }

    let html: string
    try {
      html = await response.text()
    }
    catch (error) {
      warnings.push({
        code: 'blocked',
        url: listingUrl.url,
        message: `leitura do corpo falhou: ${error instanceof Error ? error.message : String(error)}`,
      })
      continue
    }

    const listing = parseDivulgaListing(html)
    scanned += listing.scanned
    notes.push(`${listing.scanned} linha(s) a.evento-row na lista de ${listingUrl.label}`)

    if (listing.scanned === 0) {
      warnings.push({
        code: 'shape-changed',
        url: listingUrl.url,
        message: 'a página respondeu mas nenhuma linha a.evento-row foi encontrada; o markup da lista mudou',
      })
      continue
    }

    filtered.push(...listing.filtered)
    if (listing.filtered.length > 0) {
      const reasons = [...new Set(listing.filtered.map(record => record.reason))].join('; ')
      warnings.push({
        code: 'partial',
        url: listingUrl.url,
        message: `${listing.filtered.length} de ${listing.scanned} linha(s) descartada(s): ${reasons}`,
      })
    }

    for (const row of listing.rows) {
      if (candidates.length >= limit) {
        notes.push(`limite de ${limit} candidatos atingido`)
        break
      }
      candidates.push(toDivulgaCandidate(row, { fetchedAt: nowIso, sourceUrl: listingUrl.url }))
      rows.push(row)
    }
  }

  const fromHeading = rows.filter(row => row.yearSource === 'month-group').length
  if (fromHeading > 0) {
    notes.push(`${fromHeading} linha(s) com o ano vindo do grupo de mês, não do link`)
  }
  const truncated = rows.filter(row => row.tagsTruncated).length
  if (truncated > 0) {
    notes.push(`${truncated} linha(s) com a lista de tags truncada pela fonte`)
  }
  // The two chips that justify this adapter are counted, not assumed: a renamed
  // `tag-gratis` would quietly stop marking events free, and a renamed location
  // span would quietly empty every city. Both are visible here instead.
  if (rows.length > 0) {
    const free = rows.filter(row => row.isFree).length
    notes.push(`${free} de ${rows.length} linha(s) com o chip Grátis`)
    const placeless = rows.filter(row => row.format !== 'online' && !row.city).length
    if (placeless > 0) {
      notes.push(`${placeless} linha(s) presencial/híbrida sem cidade na linha — conferir o markup de evento-meta`)
    }
    notes.push('a fonte não publica horário: as datas entram como dia inteiro')
  }

  if (candidates.length === 0 && scanned > 0) {
    warnings.push({
      code: 'zero-results',
      url: LISTING_URL,
      message: `a lista trouxe ${scanned} linha(s) e nenhuma virou candidato`,
    })
  }

  return { source: 'divulga', fetchedAt: nowIso, candidates, filtered, warnings, requests, notes }
}

export const divulgaAdapter = {
  name: 'divulga',
  description: 'divulga.dev upcoming listing — format (in-person/online/hybrid) and free entry as a cross-check',
  fetch: fetchDivulga,
}
