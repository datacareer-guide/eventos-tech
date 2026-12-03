/**
 * Front in Floripa discovery adapter.
 *
 * `https://frontin.floripa.br` is a single-event Astro site: one page per
 * edition, replaced in place when the next one is announced. It publishes the
 * edition, the day and the venue in plain markup and nothing else — zero
 * `application/ld+json`, zero `<time datetime>`, no feed:
 *
 *   <span class="header-edition">12ª Edição • 2026</span>
 *   <span class="header-content__info--date-text">28 Novembro 2026</span>
 *   <span class="header-content__info--date-text text-location">ACM
 *     <span>• Florianópolis</span></span>
 *   <div class="location-name"><h2>ACM</h2></div>
 *   <address class="location-address"><span>Rod. José Carlos Daux, 3854 – SC 401</span>
 *     <span>Bairro Saco Grande</span><span>Florianópolis – SC – Brasil</span></address>
 *
 * The archive lives in the footer as a `<select id="editions">` of subdomains
 * (2022–2025 on `NNNN.frontin.floripa.br`, 2013–2019 on the old
 * `frontinfloripa.com.br`), which is why past editions are one request each
 * rather than one listing page. Each survives with the design of its year, so
 * the date is read from three selector families, newest first:
 *
 *   .header-content__info--date-text   2026 (this design)
 *   .header-subtitle--date             2023, 2024, 2025
 *   .header-date                       2022 (`19.Novembro.2022`)
 *
 * 2013–2019 predate all three (`30/Novembro` with the year only in the header
 * ordinal), so they are reported in `filtered[]` instead of being guessed at.
 *
 * Consequences that shape the parser:
 *
 * - The date is free text in pt-BR, never an attribute. Two copies exist on the
 *   current page — the hero span and the FAQ answer ("no dia 28 de novembro de
 *   2026 … das 8h às 19h") — and the FAQ is used only when the span is missing.
 * - Time is deliberately not emitted: the FAQ says "das 8h às 19h" while the
 *   programme opens credenciamento at 8:10. A whole day is honest; choosing one
 *   of two published clocks is not.
 * - The ticket CTA is a disabled `<button>` while an edition is sold out
 *   (`aria-label="Ingressos esgotados"`), so `tickets.url` stays `null` and
 *   `available` is `false`. A `a.button-ticket` — or, on 2022, `a.button-off`
 *   pointing at the Sympla sales page — is read when present.
 * - `includePast` walks the archive; a normal run reads the current edition
 *   only, matching how `divulga` treats its `?quando=passados` listing.
 */

import {
  type AdapterOptions,
  type AdapterResult,
  type CandidateEvent,
  type CandidateLink,
  type CandidatePrice,
  type FilteredRecord,
  clock,
  http,
  stamp,
} from '../types'

const ORIGIN = 'https://frontin.floripa.br'
const PAGE_URL = `${ORIGIN}/`
const PROVIDER = 'frontin.floripa.br'
const TIMEZONE = 'America/Sao_Paulo'
const MAX_CANDIDATES = 20
/** The sales page every edition points at while it is live (2022 links it). */
const TICKET_HOST = 'sympla.com.br'

/** Full and abbreviated month spellings the pages have used, unaccented. */
const MONTHS: Record<string, number> = {
  jan: 1,
  janeiro: 1,
  fev: 2,
  fevereiro: 2,
  mar: 3,
  marco: 3,
  abr: 4,
  abril: 4,
  mai: 5,
  maio: 5,
  jun: 6,
  junho: 6,
  jul: 7,
  julho: 7,
  ago: 8,
  agosto: 8,
  set: 9,
  setembro: 9,
  out: 10,
  outubro: 10,
  nov: 11,
  novembro: 11,
  dez: 12,
  dezembro: 12,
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
  hellip: '…',
  ordm: 'º',
  ordf: 'ª',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  raquo: '»',
  laquo: '«',
  bull: '•',
}

function decodeEntities(value: string): string {
  return value.replace(/&(#x[\da-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const code = Number.parseInt(body.slice(2), 16)
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    if (body.startsWith('#')) {
      const code = Number.parseInt(body.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    return ENTITIES[body] ?? match
  })
}

/** Element text as a browser reads it: comments and tags dropped, spaces collapsed. */
function text(value: string): string {
  return decodeEntities(value.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

function escapeRe(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Inner HTML of the element that opens at `start` (end of its opening tag),
 * found by counting same-name tags. Depth-aware because a non-greedy match
 * would stop at a nested `<div>` and swallow the page around it.
 */
function innerOfElement(html: string, start: number, tag: string): string | null {
  const pattern = new RegExp(`<(/?)${escapeRe(tag)}\\b[^>]*?(/?)>`, 'gi')
  pattern.lastIndex = start
  let depth = 1
  for (let match = pattern.exec(html); match !== null; match = pattern.exec(html)) {
    if (match[2] === '/') continue
    depth += match[1] === '/' ? -1 : 1
    if (depth === 0) return html.slice(start, match.index)
  }
  return null
}

/**
 * Every element carrying `className`, as its tag attributes plus inner HTML.
 *
 * Walks opening tags only: matching whole elements with one regex would let the
 * outer `<html>` element consume the document and hide every inner match.
 */
function elementsOfClass(
  html: string,
  className: string,
): Array<{ tag: string, attrs: string, inner: string }> {
  const openTag = /<([a-zA-Z][\w-]*)\b([^>]*)>/g
  const classPattern = /class="([^"]*)"/i
  const wanted = new RegExp(`(?<![\\w-])${escapeRe(className)}(?![\\w-])`)
  const out: Array<{ tag: string, attrs: string, inner: string }> = []
  for (const match of html.matchAll(openTag)) {
    const attrs = match[2] ?? ''
    const classValue = classPattern.exec(attrs)?.[1]
    if (!classValue || !wanted.test(classValue)) continue
    if (attrs.trimEnd().endsWith('/')) continue
    const inner = innerOfElement(html, match.index + match[0].length, match[1]!)
    if (inner !== null) out.push({ tag: match[1]!.toLowerCase(), attrs, inner })
  }
  return out
}

/** Inner HTML of every element carrying `className`, in document order. */
export function elementsWithClass(html: string, className: string): string[] {
  return elementsOfClass(html, className).map(element => element.inner)
}

/** Inner HTML of the first `className` element whose attributes do not match `exclude`. */
export function findByClass(html: string, className: string, exclude?: RegExp): string | null {
  const hit = elementsOfClass(html, className).find(element => !exclude || !exclude.test(element.attrs))
  return hit?.inner ?? null
}

/** Text of the first element carrying `className`, or `null` when absent. */
export function textOfClass(html: string, className: string): string | null {
  const first = elementsWithClass(html, className)[0]
  if (first === undefined) return null
  const value = text(first)
  return value === '' ? null : value
}

/** `2026-11-28`, validated against the real calendar, or `null`. */
function isoDay(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    return null
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function unaccent(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

export interface ParsedDateText {
  /** `YYYY-MM-DD` of the first published day, or `null` when nothing parsed. */
  startDate: string | null
  /** Second published day of a one-month range, `null` for a single day. */
  endDate: string | null
  /** Four-digit year the text states, `null` when it does not. */
  year: number | null
  /** The text as published, trimmed — kept so a curator can see what was read. */
  text: string
}

/**
 * `28 Novembro 2026`, `28 de novembro de 2026`, `27 e 28 de novembro de 2026`,
 * `27 a 29 de novembro de 2026`, `28 NOV 2026`, `19.Novembro.2022`.
 *
 * A range that crosses a month (`28 de novembro a 2 de dezembro`) is refused
 * rather than collapsed onto the first month: the page never printed one, and a
 * half-parsed range would put the event on the wrong day.
 */
export function parseDateText(raw: string): ParsedDateText {
  const label = text(raw)
  const normalized = unaccent(label.toLowerCase())
  const empty: ParsedDateText = { startDate: null, endDate: null, year: null, text: label }

  const yearMatch = /\b(20\d{2}|19\d{2})\b/.exec(normalized)
  const year = yearMatch?.[1] ? Number(yearMatch[1]) : null

  const monthHits: number[] = []
  for (const word of normalized.replace(/\d+/g, ' ').split(/[^a-z]+/)) {
    if (!word) continue
    const month = MONTHS[word]
    if (month !== undefined && !monthHits.includes(month)) monthHits.push(month)
  }
  if (monthHits.length !== 1) return { ...empty, year }
  const month = monthHits[0]!

  // Days are the remaining 1-2 digit numbers; the year and any ordinal suffix
  // (`12ª`, `12º`) are stripped first so `12ª Edição` never becomes a day.
  const dayText = normalized
    .replace(/\b(?:19|20)\d{2}\b/g, ' ')
    .replace(/\d+\s*[ªº°]/g, ' ')
  const days = [...dayText.matchAll(/\b(\d{1,2})\b/g)]
    .map(match => Number(match[1]))
    .filter(day => day >= 1 && day <= 31)
  if (year === null || days.length === 0) return { ...empty, year }

  const startDate = isoDay(year, month, days[0]!)
  if (!startDate) return { ...empty, year }
  const secondDay = days[1]
  const endDate = secondDay === undefined ? null : isoDay(year, month, secondDay)
  return { startDate, endDate: endDate === startDate ? null : endDate, year, text: label }
}

/**
 * `12ª Edição • 2026`, `2023 • Edição #9`, `8ª Edição – 2022`.
 *
 * An edition number is read only when it sits *before* the word "edição"; a
 * design that prints `Edição #9` reports no ordinal instead of inventing one.
 */
export function parseEditionLabel(raw: string | null): { edition: number | null, year: number | null } {
  if (!raw) return { edition: null, year: null }
  const label = unaccent(text(raw))
  const edition = /(\d{1,3})\s*(?:ª|a|º|o)?\s*[-–—:]?\s*(?:edicao|edition)/i.exec(label)
  const year = /\b(?:19|20)\d{2}\b/.exec(label)
  return {
    edition: edition?.[1] ? Number(edition[1]) : null,
    year: year ? Number(year[0]) : null,
  }
}

/** `R$ 199` -> `199`; anything else is not a price. */
export function parseBrl(raw: string): number | null {
  const match = /R\$\s*([\d.]+)(?:,(\d{2}))?/.exec(text(raw))
  if (!match?.[1]) return null
  const whole = Number(match[1].replace(/\./g, ''))
  if (!Number.isFinite(whole)) return null
  const cents = match[2] ? Number(`0.${match[2]}`) : 0
  return whole + cents
}

/**
 * The ticket table, in each of the three designs the site has used.
 *
 *   2026     `<li class="tickets-lot sold-out">` + `.tickets-lot-value` `R$ 249`
 *   2024–25  `<div class="ticket-item">` + `.ticket-item-price` `R$ 190`,
 *            availability in the CTA text (`SOLD OUT`) and its `disabled` class
 *   2022–23  `<div class="ticket-item ticket-item--soldout">` + `.ticket-value`
 *            `R$ 99`, availability in the class and the `Esgotado` message
 */
export function parseTicketLots(html: string): FrontinTicketLot[] {
  const modern = elementsOfClass(html, 'tickets-lot').filter(element => element.tag === 'li')
  if (modern.length > 0) {
    return modern.map(({ inner }) => {
      // The name cell also carries the `Esgotado` label; the lot name is its <strong>.
      const nameCell = elementsWithClass(inner, 'tickets-lot-name')[0] ?? ''
      const strong = /<strong\b[^>]*>([\s\S]*?)<\/strong>/i.exec(nameCell)?.[1]
      return {
        name: text(strong ?? nameCell),
        price: parseBrl(textOfClass(inner, 'tickets-lot-value') ?? ''),
        soldOut: elementsWithClass(inner, 'sold-out-label').length > 0,
      }
    })
  }

  return elementsOfClass(html, 'ticket-item').map(({ attrs, inner }) => {
    const priceText = textOfClass(inner, 'ticket-item-price') ?? textOfClass(inner, 'ticket-value')
    const cta = /<a\b([^>]*)>([\s\S]*?)<\/a>/i.exec(inner)
    const ctaAttributes = cta?.[1] ?? ''
    const ctaText = cta ? text(cta[2] ?? '') : ''
    const unavailable = /ticket-item--sold-?out/i.test(attrs)
      || elementsWithClass(inner, 'ticket-item-soldout-message').length > 0
      || /\b(?:disabled|inactive|off)\b/i.test(ctaAttributes)
      || /sold\s*out|esgotado/i.test(ctaText)
      || /sold\s*out|esgotado/i.test(priceText ?? '')
    return {
      name: textOfClass(inner, 'ticket-item-title') ?? textOfClass(inner, 'ticket-title') ?? '',
      price: parseBrl(priceText ?? ''),
      soldOut: unavailable,
    }
  })
}

export interface FrontinTicketLot {
  name: string
  price: number | null
  soldOut: boolean
}

export interface FrontinEdition {
  /** Four-digit edition year the page states. */
  year: number
  /** Ordinal edition number (`12` for `12ª Edição`), when printed. */
  edition: number | null
  name: string
  startDate: string | null
  endDate: string | null
  /** Where the date came from, so the run report can say when it degraded. */
  dateSource: FrontinDateSource | null
  dateText: string | null
  venue: string | null
  address: string | null
  city: string | null
  state: string | null
  ticketUrl: string | null
  soldOut: boolean
  lots: FrontinTicketLot[]
  image: string | null
  description: string | null
  /** Sentences the page uses about that edition's focus, for category inference. */
  signals: string[]
}

export type FrontinDateSource = 'hero' | 'subtitle' | 'dotted' | 'lanyard' | 'faq'

/** Date selectors, newest design first. */
const DATE_SELECTORS: Array<{ className: string, source: FrontinDateSource, exclude?: RegExp }> = [
  { className: 'header-content__info--date-text', source: 'hero', exclude: /text-location/ },
  { className: 'header-subtitle--date', source: 'subtitle' },
  { className: 'header-date', source: 'dotted' },
]

function absoluteUrl(href: string, base: string): string | null {
  try {
    return new URL(href, base).href
  }
  catch {
    return null
  }
}

function isTicketHost(url: string): boolean {
  try {
    const host = new URL(url).host
    return host === TICKET_HOST || host.endsWith(`.${TICKET_HOST}`)
  }
  catch {
    return false
  }
}

/** The sales link: an explicit CTA first, then the known ticket host. */
export function findTicketUrl(html: string, base: string): string | null {
  const links = [...html.matchAll(/<a\b([^>]*)>/gi)].map(match => match[1] ?? '')
  for (const attributes of links) {
    if (!/class="[^"]*(?<![\w-])(?:button-ticket|button-off)(?![\w-])[^"]*"/i.test(attributes)) continue
    const href = /href="([^"]+)"/i.exec(attributes)?.[1]
    const url = href ? absoluteUrl(href, base) : null
    if (url) return url
  }
  for (const attributes of links) {
    const href = /href="([^"]+)"/i.exec(attributes)?.[1]
    const url = href ? absoluteUrl(href, base) : null
    if (url && isTicketHost(url)) return url
  }
  return null
}

function metaContent(html: string, property: string): string | null {
  for (const match of html.matchAll(/<meta\b([^>]*)>/gi)) {
    const attributes = match[1] ?? ''
    if (!new RegExp(`(?:property|name)="${escapeRe(property)}"`, 'i').test(attributes)) continue
    const content = /content="([^"]*)"/i.exec(attributes)?.[1]
    if (content) return decodeEntities(content).trim()
  }
  return null
}

/** `Florianópolis – SC – Brasil` -> city + state; both stay absent when unsure. */
export function parseAddressLines(lines: string[]): { city: string | null, state: string | null } {
  for (const line of [...lines].reverse()) {
    const match = /^(.*?)\s*[–-]\s*([A-Z]{2})\s*(?:[–-]\s*(?:Brasil|Brazil))?\s*$/i.exec(line.trim())
    if (!match?.[1] || !match[2]) continue
    return { city: match[1].trim(), state: match[2].toUpperCase() }
  }
  return { city: null, state: null }
}

/** `ACM • Florianópolis` -> venue `ACM`, city `Florianópolis`. */
export function splitVenue(text: string | null): { venue: string | null, city: string | null } {
  if (!text) return { venue: null, city: null }
  const [venue, ...rest] = text.split('•').map(part => part.trim())
  return {
    venue: venue && venue !== '' ? venue : null,
    city: rest.join(' • ').trim() || null,
  }
}

/**
 * The footer `<select id="editions">` of past-edition subdomains. This is the
 * site's whole archive: values are absolute URLs on `NNNN.frontin.floripa.br`
 * (2022–2025) or the old `frontinfloripa.com.br` (2013–2019).
 */
export function parseEditionArchives(html: string, base: string): Array<{ year: number, url: string }> {
  const select = findByClass(html, 'footer-editions') ?? html
  const start = select.indexOf('<select')
  const end = start === -1 ? -1 : select.indexOf('</select>', start)
  if (start === -1 || end === -1) return []

  const out: Array<{ year: number, url: string }> = []
  for (const match of select.slice(start, end).matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/gi)) {
    const value = /value="([^"]*)"/i.exec(match[1] ?? '')?.[1]
    const label = /(\d{4})/.exec(text(match[2] ?? ''))
    if (!value || !label?.[1]) continue
    if (value === 'none' || !value.startsWith('http')) continue
    const url = absoluteUrl(value, base)
    if (!url) continue
    out.push({ year: Number(label[1]), url })
  }
  return out
}

export interface FrontinParseContext {
  fetchedAt: string
  /** URL the markup came from; becomes `sources[]` and `links[0]`. */
  pageUrl?: string
}

/** The page's own sentence about that edition's agenda, bounded to one line. */
function focusSentence(html: string): string | null {
  const match = /E em (?:19|20)\d{2} vamos focar[^<]{0,220}/i.exec(html)
  if (!match) return null
  const value = text(match[0])
  return value === '' ? null : value
}

/**
 * One page -> one edition, or `null` when the page no longer states a year at
 * all (that is a redesign, reported as `shape-changed`, not a dateless event).
 */
export function parseFrontinPage(html: string, context: FrontinParseContext): FrontinEdition | null {
  const pageUrl = context.pageUrl ?? PAGE_URL
  const title = metaContent(html, 'og:title')
  const editionLabel = parseEditionLabel(textOfClass(html, 'header-edition'))
  const titleYear = title ? Number(/\b(20\d{2})\b/.exec(title)?.[1] ?? Number.NaN) : null

  const dateCandidates: Array<{ source: FrontinDateSource, parsed: ParsedDateText }> = []
  for (const selector of DATE_SELECTORS) {
    const raw = findByClass(html, selector.className, selector.exclude)
    if (raw === null) continue
    const parsed = parseDateText(raw)
    dateCandidates.push({ source: selector.source, parsed })
  }

  const lanyard = elementsWithClass(html, 'lanyard-meta')[0]
  if (lanyard !== undefined) {
    const quando = /<dt[^>]*>\s*Quando\s*<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/i.exec(lanyard)?.[1]
    if (quando) dateCandidates.push({ source: 'lanyard', parsed: parseDateText(quando) })
  }

  const faqAnswer = elementsWithClass(html, 'faq-item')
    .map(inner => text(inner))
    .find(value => /acontecer[aá]/i.test(value) && /\b20\d{2}\b/.test(value))
  if (faqAnswer) {
    const sentence = /(?:no dia|dia)\s+([^.,]+?20\d{2})/i.exec(faqAnswer)?.[1]
    if (sentence) dateCandidates.push({ source: 'faq', parsed: parseDateText(sentence) })
  }

  const withDate = dateCandidates.find(candidate => candidate.parsed.startDate !== null)
  const best = withDate ?? dateCandidates[0]

  const year = editionLabel.year ?? best?.parsed.year ?? titleYear
  if (year === null || !Number.isFinite(year)) return null

  const locationSpan = splitVenue(textOfClass(html, 'header-subtitle--location'))
  const addressLines = elementsWithClass(html, 'location-address')
    .flatMap(inner => [...inner.matchAll(/<span\b[^>]*>([\s\S]*?)<\/span>/gi)].map(match => text(match[1] ?? '')))
    .filter(line => line !== '')
  const place = parseAddressLines(addressLines)

  // The 2022 design keeps the venue as plain text beside the date inside the
  // same subtitle; stripping the date the parser already read leaves it alone.
  const subtitle = textOfClass(html, 'header-subtitle')
  const subtitleVenue = subtitle && best?.parsed.text
    ? subtitle.replace(best.parsed.text, '').replace(/^[\s–—-]+|[\s–—-]+$/g, '').trim()
    : ''

  const venue = textOfClass(html, 'location-name') ?? locationSpan.venue
    ?? (subtitleVenue !== '' ? subtitleVenue : null)

  const lots = parseTicketLots(html)

  const pageText = text(html)
  const soldOut = lots.length > 0
    ? lots.every(lot => lot.soldOut)
    // Only reached when the page shows no lot list; the marketing copy that says
    // "tivemos SOLD OUT" everywhere is followed by lots on the pages that have them.
    : /ingressos esgotados?|sold\s*out/i.test(pageText)

  const city = place.city ?? locationSpan.city
    ?? splitVenue(textOfClass(html, 'text-location')).city

  return {
    year,
    edition: editionLabel.edition,
    name: `Front in Floripa ${year}`,
    startDate: best?.parsed.startDate ?? null,
    endDate: best?.parsed.endDate ?? null,
    dateSource: best?.source ?? null,
    dateText: best?.parsed.text ?? null,
    venue,
    address: addressLines.length > 0 ? addressLines.join(' – ') : null,
    city,
    state: place.state,
    ticketUrl: findTicketUrl(html, pageUrl),
    soldOut,
    lots,
    image: metaContent(html, 'og:image'),
    description: metaContent(html, 'description'),
    signals: [focusSentence(html)].filter((value): value is string => value !== null),
  }
}

export interface FrontinCandidateContext {
  fetchedAt: string
  pageUrl: string
}

/** One edition -> one candidate. Absent facts stay absent. */
export function toFrontinCandidate(
  edition: FrontinEdition,
  context: FrontinCandidateContext,
): CandidateEvent {
  const prices = edition.lots
    .map(lot => lot.price)
    .filter((value): value is number => value !== null)
  const lowest = prices.length > 0 ? Math.min(...prices) : null
  const highest = prices.length > 0 ? Math.max(...prices) : null
  const price: CandidatePrice | null =
    lowest === null
      ? null
      : {
          from: lowest,
          currency: 'BRL',
          ...(highest !== null && highest !== lowest
            ? {
                note: `ingressos de ${edition.year}: R$ ${lowest}–${highest}${edition.soldOut ? ', todos esgotados' : ''}`,
              }
            : {}),
        }

  const links: CandidateLink[] = [{ title: 'Site do evento', url: context.pageUrl }]
  if (edition.ticketUrl) links.push({ title: 'Ingressos', url: edition.ticketUrl })

  const notes: string[] = []
  if (!edition.startDate) {
    notes.push('a página anuncia a edição mas não trouxe uma data legível; entra sem data')
  }
  notes.push(
    'a fonte não publica hora de início em formato de data: o FAQ cita uma janela (8h–19h) e a programação abre o credenciamento às 8:10, então a data entra como dia inteiro',
  )
  if (edition.dateSource === 'faq' || edition.dateSource === 'lanyard') {
    notes.push(
      `data lida de ${edition.dateSource === 'faq' ? 'uma resposta do FAQ' : 'um cartão do site'}, não do cabeçalho`,
    )
  }
  if (edition.edition !== null) notes.push(`edição ${edition.edition}ª, conforme o cabeçalho`)
  if (!edition.city) notes.push('a fonte não publica a cidade nesta edição; o local ficou só como nome')

  return {
    externalId: `frontin-${edition.year}`,
    name: edition.name,
    startDate: edition.startDate,
    ...(edition.endDate ? { endDate: edition.endDate } : {}),
    editionYear: edition.year,
    timezone: TIMEZONE,
    status: edition.startDate ? 'confirmed' : 'announced',
    format: 'in-person',
    city: edition.city,
    state: edition.state,
    country: 'BR',
    venue: edition.venue,
    tickets: {
      url: edition.ticketUrl,
      available: !edition.soldOut,
      price,
    },
    links,
    image: edition.image
      ? { src: edition.image, alt: `Front in Floripa ${edition.year}`, credit: context.pageUrl }
      : null,
    categories: ['frontend'],
    signals: edition.signals,
    sources: [{ provider: PROVIDER, url: context.pageUrl, fetchedAt: context.fetchedAt }],
    notes,
  }
}

interface PageRead {
  url: string
  html: string | null
}

async function readPage(
  fetchImpl: typeof fetch,
  url: string,
  warnings: AdapterResult['warnings'],
): Promise<PageRead> {
  try {
    const response = await fetchImpl(url, { headers: { accept: 'text/html' } })
    if (!response.ok) {
      warnings.push({ code: 'blocked', url, message: `HTTP ${response.status}` })
      return { url, html: null }
    }
    return { url, html: await response.text() }
  }
  catch (error) {
    warnings.push({
      code: 'blocked',
      url,
      message: `falha de rede: ${error instanceof Error ? error.message : String(error)}`,
    })
    return { url, html: null }
  }
}

/**
 * Reads the homepage, plus the archived editions when `includePast` is set. A
 * provider problem never throws: it becomes a warning so a run cannot mistake
 * "the site is down" for "there is no event".
 */
export async function fetchFrontin(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const nowIso = stamp(now)
  const fetchImpl = http(options)
  const limit = options.limit ?? MAX_CANDIDATES

  const warnings: AdapterResult['warnings'] = []
  const notes: string[] = []
  const filtered: FilteredRecord[] = []
  const candidates: CandidateEvent[] = []

  let requests = 1
  const home = await readPage(fetchImpl, PAGE_URL, warnings)
  if (home.html === null) {
    return { source: 'frontin', fetchedAt: nowIso, candidates: [], filtered: [], warnings, requests, notes }
  }

  const current = parseFrontinPage(home.html, { fetchedAt: nowIso, pageUrl: PAGE_URL })
  if (!current) {
    warnings.push({
      code: 'shape-changed',
      url: PAGE_URL,
      message: 'a página respondeu mas não trouxe o ano da edição em .header-edition/og:title; o markup do cabeçalho mudou',
    })
    return { source: 'frontin', fetchedAt: nowIso, candidates: [], filtered: [], warnings, requests, notes }
  }

  if (!current.startDate) {
    warnings.push({
      code: 'partial',
      url: PAGE_URL,
      message: 'edição encontrada sem data legível: o cabeçalho e o FAQ não trouxeram um dia no formato esperado',
    })
  }
  if (!current.venue) {
    notes.push('sem nome de local no cabeçalho nem em .location-name — conferir a seção "Local do evento"')
  }
  if (!current.ticketUrl) {
    notes.push(
      current.soldOut
        ? 'ingressos esgotados: a fonte publica um botão desativado, sem link de compra'
        : 'a fonte não publicou link de ingresso',
    )
  }
  candidates.push(toFrontinCandidate(current, { fetchedAt: nowIso, pageUrl: PAGE_URL }))

  const archives = parseEditionArchives(home.html, PAGE_URL)
    .filter(archive => archive.year !== current.year)
  notes.push(
    archives.length > 0
      ? `o rodapé publica ${archives.length} edição(ões) anterior(es) em select#editions (${archives.map(a => a.year).join(', ')})`
      : 'o rodapé não publicou nenhuma edição anterior em select#editions',
  )

  if (options.includePast) {
    for (const archive of archives) {
      if (candidates.length >= limit) {
        notes.push(`limite de ${limit} candidatos atingido; ${archive.year} e anteriores ignoradas`)
        break
      }
      requests += 1
      const page = await readPage(fetchImpl, archive.url, warnings)
      if (page.html === null) continue
      const edition = parseFrontinPage(page.html, { fetchedAt: nowIso, pageUrl: archive.url })
      if (!edition || !edition.startDate) {
        filtered.push({
          name: `Front in Floripa ${archive.year}`,
          reason: edition
            ? 'edição anterior sem data no markup atual (design antigo)'
            : 'edição anterior sem ano identificável no markup atual (design antigo)',
        })
        continue
      }
      candidates.push(toFrontinCandidate(edition, { fetchedAt: nowIso, pageUrl: archive.url }))
    }
  }
  else if (archives.length > 0) {
    notes.push('edição anterior só é lida com --include-past; o rodapé é a fonte da lista')
  }

  return { source: 'frontin', fetchedAt: nowIso, candidates, filtered, warnings, requests, notes }
}

export const frontinAdapter = {
  name: 'frontin',
  description: 'Front in Floripa (Florianópolis) — single-event site, one page per edition, archive in the footer',
  fetch: fetchFrontin,
}
