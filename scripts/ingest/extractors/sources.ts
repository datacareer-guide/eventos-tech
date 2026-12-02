/**
 * The per-source extractors: sites whose dates a generic rule cannot read.
 *
 * Each source here was opened with curl and read by hand before it was written
 * down, and each one returns `null` rather than a plausible date it did not see.
 * The order they run in lives in `extractFacts`:
 *
 * 1. a schema.org `Event` JSON-LD block, the format pages publish to be read;
 * 2. a `__NEXT_DATA__` payload (Sympla) where the event object carries its own
 *    ISO dates;
 * 3. a host-specific extractor from the registry below;
 * 4. any other `application/json` block whose event object names this event
 *    and dates it under a start/end key;
 * 5. a Portuguese date in the visible text, then in the meta description.
 */

import {
  allStrings,
  asString,
  at,
  collectObjects,
  deaccent,
  isIsoDate,
  jsonBlocks,
  localDay,
  MONTHS,
  hostOf,
  namesMatch,
  textOf,
  type ExtractHint,
  type PageFacts,
} from './facts'

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body)
  }
  catch {
    return null
  }
}

/** `Jan`, `Feb`, … in the order the months run, for English-language pages. */
const ENGLISH_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** Key fragments that mean "this is when the event starts" (and ends). */
const START_WORDS = ['start', 'begin', 'inicio']
const END_WORDS = ['end', 'finish', 'fim']

function keyedDate(key: string, words: string[]): boolean {
  const flat = key.toLowerCase().replace(/[^a-z]/g, '')
  return words.some(word => flat.includes(word))
}

/**
 * `Dec 5, 2026` — the form the DevOpsDays welcome page uses, in a `Dates` row and
 * in the visible date on the event header. English order is month-first, so the
 * Portuguese parser never sees it.
 */
export function parseEnglishDates(line: string): { start: string | null, end: string | null } {
  const found = [...deaccent(line).matchAll(
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/gi,
  )]

  const dates: string[] = []
  for (const match of found) {
    const index = ENGLISH_MONTHS.indexOf((match[1] ?? '').toLowerCase())
    const day = Number(match[2])
    if (index < 0 || !day) continue
    dates.push(`${match[3]}-${String(index + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
  }

  const [start, end] = dates
  return { start: start ?? null, end: end ?? null }
}

/**
 * `4 a 7 de maio` and `30 de agosto a 2 de setembro`, read with the year the page
 * states for the edition — cards usually omit it and it is never invented here.
 * A line with no day (`Junho`) is a month, not a date, and returns nothing.
 */
export function monthsRange(line: string, year: number): { start: string | null, end: string | null } {
  const text = deaccent(line.toLowerCase())
  const day = (value: number, month: number, ofYear: number) =>
    `${ofYear}-${String(month).padStart(2, '0')}-${String(value).padStart(2, '0')}`

  const across = text.match(/(\d{1,2})\s*de\s*([a-z]+)\s*(?:a|e|-|ate)\s*(\d{1,2})\s*de\s*([a-z]+)/)
  if (across) {
    const [, from, first, to, second] = across
    const startMonth = MONTHS.indexOf(first ?? '')
    const endMonth = MONTHS.indexOf(second ?? '')
    if (startMonth >= 0 && endMonth >= 0) {
      return {
        start: day(Number(from), startMonth + 1, year),
        end: day(Number(to), endMonth + 1, endMonth < startMonth ? year + 1 : year),
      }
    }
  }

  const sameMonth = text.match(/(\d{1,2})\s*(?:a|e|-|ate)\s*(\d{1,2})\s*(?:de\s*)?([a-z]+)/)
  if (sameMonth) {
    const [, from, to, month] = sameMonth
    const index = MONTHS.indexOf(month ?? '')
    if (index >= 0) {
      return { start: day(Number(from), index + 1, year), end: day(Number(to), index + 1, year) }
    }
  }

  const single = text.match(/(\d{1,2})\s*de\s*([a-z]+)/)
  if (single) {
    const [, value, month] = single
    const index = MONTHS.indexOf(month ?? '')
    if (index >= 0) return { start: day(Number(value), index + 1, year), end: null }
  }

  return { start: null, end: null }
}

/**
 * Sympla renders the date with JavaScript but ships the event as a `__NEXT_DATA__`
 * payload, where the page has already formatted it: `startDateMultiFormat.ISO8601`
 * is `2026-12-05T09:00:00-03:00`.
 *
 * The city is deliberately left out. The payload's `eventsAddress` is the venue's
 * address, which for an online edition is wherever the organiser's office is, and
 * a city that disagrees with the provider's drops the lead entirely — too much to
 * pay for a field the date decision does not need.
 */
export function parseNextDataEvent(html: string): PageFacts | null {
  for (const block of jsonBlocks(html)) {
    if (block.id !== '__NEXT_DATA__') continue
    const parsed = parseJson(block.body)
    if (!parsed) continue

    const pageProps = at(parsed, 'props', 'pageProps')
    const event = at(pageProps, 'hydrationData', 'eventHydration', 'event')
      ?? at(pageProps, 'eventHydration', 'event')

    const start = localDay(asString(at(event, 'startDateMultiFormat', 'ISO8601')))
    if (!start) continue

    return {
      startDate: start,
      endDate: localDay(asString(at(event, 'endDateMultiFormat', 'ISO8601'))),
      city: null,
      name: asString(at(event, 'name')),
      source: 'next-data',
    }
  }

  return null
}

/**
 * The fallback for a site nobody has looked at yet: an `application/json` block
 * whose event object names this event and dates it under a start/end key.
 *
 * All three conditions matter. Latinoware's WordPress graph names the event and
 * dates it `datePublished: 2026-03-27`, so a name and any ISO date are not
 * enough — that reading would have rewritten the event to the day the page was
 * edited. A `start`/`inicio` key next to the name is a date the page states.
 */
export function parseJsonPayload(html: string, hint: ExtractHint = {}): PageFacts | null {
  if (!hint.name) return null

  for (const block of jsonBlocks(html)) {
    if (block.id === '__NEXT_DATA__' || block.type.includes('ld+json')) continue
    const parsed = parseJson(block.body)
    if (!parsed) continue

    for (const node of collectObjects(parsed)) {
      const entries = Object.entries(node)
      const start = entries.find(([key, value]) => keyedDate(key, START_WORDS) && isIsoDate(value))
      if (!start) continue

      const name = allStrings(node).find(value => namesMatch(value, hint.name))
      if (!name) continue

      const startDate = localDay(start[1] as string)
      if (!startDate) continue

      const end = entries.find(([key, value]) => keyedDate(key, END_WORDS) && isIsoDate(value))
      return {
        startDate,
        endDate: end ? localDay(end[1] as string) : null,
        city: null,
        name,
        source: 'json-payload',
      }
    }
  }

  return null
}

/**
 * DevOpsDays publishes every event as a microformats2 `h-event`:
 * `<time class=dt-start datetime=2026-12-05T08:00:00-0300>`. The older and
 * Portuguese pages state the same range as text in a `Dates` row
 * (`Saturday, Dec 5, 2026 - Saturday, Dec 5, 2026`), so that is the fallback.
 * A page whose date is still `A definir` (Florianópolis 2027) has neither.
 */
function devopsdays(html: string): PageFacts | null {
  const tags = [...html.matchAll(/<time\b[^>]*>/gi)].map(match => match[0])

  const datetime = (className: string): string | null => {
    for (const tag of tags) {
      if (!new RegExp(`class=["']?[^"'>]*\\b${className}\\b`, 'i').test(tag)) continue
      const value = tag.match(/datetime=["']?([^"'\s>]+)/i)?.[1]
      const day = localDay(value)
      if (day) return day
    }
    return null
  }

  const start = datetime('dt-start')
  if (start) {
    return {
      startDate: start,
      endDate: datetime('dt-end'),
      city: null,
      name: null,
      source: 'host:devopsdays.org',
    }
  }

  const row = html.match(
    /<strong>Dates?<\/strong>[\s\S]{0,80}?<\/div>\s*<div[^>]*>([\s\S]{0,200}?)<\/div>/i,
  )?.[1]
  const text = parseEnglishDates(textOf(row ?? ''))
  if (!text.start) return null

  return {
    startDate: text.start,
    endDate: text.end,
    city: null,
    name: null,
    source: 'host:devopsdays.org',
  }
}

/**
 * Agile Trends lists its whole season on the home page, one
 * `<article class="nh-ev-card">` per edition:
 *
 *     <h3 class="nh-ev-nome"><a …>Trends São Paulo 2027</a></h3>
 *     <p class="nh-ev-linha nh-ev-linha-data">4 a 7 de maio</p>
 *
 * So the card is matched by the event's name and the year is taken from that same
 * card's title. Reading the first date on the page instead would report another
 * edition's dates with full confidence.
 */
function trends(html: string, hint: ExtractHint): PageFacts | null {
  const cards = [...html.matchAll(/<article\b[^>]*nh-ev-card[^>]*>[\s\S]*?<\/article>/gi)]
    .map(match => match[0])

  for (const card of cards) {
    const title = textOf(card.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1] ?? '').trim()
    if (!namesMatch(title, hint.name)) continue

    const year = Number(deaccent(title).match(/\b(20\d{2})\b/)?.[1] ?? 0)
    if (!year) continue

    const line = textOf(card.match(/nh-ev-linha-data[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? '')
    const range = monthsRange(line, year)
    if (!range.start) continue

    return {
      startDate: range.start,
      endDate: range.end,
      city: null,
      name: title,
      source: 'host:agiletrendsbr.com',
    }
  }

  return null
}

interface HostSource {
  /** What this host publishes, in one line. Read it before trusting a `null`. */
  publishes: string
  extract?: (html: string, hint: ExtractHint) => PageFacts | null
}

/**
 * Site-specific extractors, keyed by host.
 *
 * `thedevconf.com` has no extractor on purpose. Probed 2026-12-02: `/tdc/2027/`
 * names the 2027 editions and writes no date for any of them (the only `2027`
 * dates in the page are a promo countdown in an inline script and a
 * `09 e 10/dez` card that belongs to Porto Alegre 2026, year and all). Edition
 * pages do write `23 a 25 de setembro`, without a year, and the calendar page
 * mixes editions of two years, so binding a year to those digits would be a
 * guess that silently rewrites a date. The step-5 Portuguese rule still reads an
 * explicit `… de setembro de 2027` if the site ever publishes one.
 */
/**
 * TDC's index page carries the editions as a JavaScript array, each with a name
 * and a day-and-month like "28 e 29/set". The year is not in the entry: it is
 * the year of the page (`/tdc/2027/`), which is the edition year the page is
 * about, so it is taken from the URL and not from a title.
 */
function thedevconf(html: string, hint: ExtractHint): PageFacts | null {
  const path = hint.url ?? ''
  const year = /\/tdc\/(\d{4})\//.exec(path)?.[1]
  if (!year) return null

  const index = html.indexOf('EDICOES')
  if (index < 0) return null
  const open = html.indexOf('[', index)
  if (open < 0) return null

  const array = sliceBalanced(html, open, '[', ']')
  if (!array) return null

  const editions = parseLooseArray(array)
  for (const edition of editions) {
    const name = typeof edition.nome === 'string' ? edition.nome : ''
    if (!name || !hint.name || !namesMatch(hint.name, name)) continue

    const span = dayMonthSpan(typeof edition.data === 'string' ? edition.data : '')
    if (!span) continue
    const month = String(span.month).padStart(2, '0')
    return {
      startDate: `${year}-${month}-${String(span.from).padStart(2, '0')}`,
      endDate: span.to ? `${year}-${month}-${String(span.to).padStart(2, '0')}` : null,
      city: typeof edition.local === 'string' ? edition.local.split(',')[0] ?? null : null,
      name,
      source: `host:${hostOf(path)}`,
    }
  }

  return null
}

/** `[`...`]` from `open`, respecting nesting and quotes. */
function sliceBalanced(html: string, open: number, start: string, end: string): string | null {
  let depth = 0
  let quote: string | null = null
  for (let index = open; index < html.length; index += 1) {
    const char = html[index]
    if (quote) {
      if (char === quote && html[index - 1] !== '\\') quote = null
      continue
    }
    if (char === '"' || char === "'" || char === '`') {
      quote = char
      continue
    }
    if (char === start) depth += 1
    else if (char === end) {
      depth -= 1
      if (depth === 0) return html.slice(open, index + 1)
    }
  }
  return null
}

/**
 * The array is a JavaScript object literal: bare keys, `//` comments, trailing
 * commas. Quoting the keys is enough to read it as JSON, and keeps this a
 * parser instead of an `eval` of somebody else's page.
 */
function parseLooseArray(array: string): Record<string, unknown>[] {
  const withoutComments = array
    .split('\n')
    .map(line => line.replace(/^\s*\/\/.*$/, '').replace(/^(\s+)([A-Za-z_$][\w$]*)\s*:/, '$1"$2":'))
    .join('\n')
    .replace(/,\s*([\]}])/g, '$1')

  try {
    const parsed: unknown = JSON.parse(withoutComments)
    return Array.isArray(parsed) ? (parsed as Record<string, unknown>[]) : []
  }
  catch {
    return []
  }
}

/** "3 a 5/ago", "28 e 29/set", "8 e 9/abr", "A Definir". */
export function dayMonthSpan(value: string): { from: number, to: number | null, month: number } | null {
  const text = value.toLowerCase()
  const match = /(\d{1,2})\s*(?:a|e|-|ate)\s*(\d{1,2})\s*\/\s*([a-z]{3,})/.exec(text)
  const single = /(^|\s)(\d{1,2})\s*\/\s*([a-z]{3,})/.exec(text)

  const digits = match ?? single
  if (!digits) return null

  const monthName = (match ? match[3] : single?.[3]) ?? ''
  const month = MONTHS.findIndex(month => monthName.startsWith(month.slice(0, 3)))
  if (month < 0) return null

  if (match) {
    return { from: Number(match[1]), to: Number(match[2]), month: month + 1 }
  }
  return { from: Number(single?.[2]), to: null, month: month + 1 }
}

export const HOST_EXTRACTORS: Record<string, HostSource> = {
  'devopsdays.org': {
    publishes: 'microformats2 h-event times, or an English `Dates` row',
    extract: devopsdays,
  },
  'agiletrendsbr.com': {
    publishes: 'one nh-ev-card per edition, dated day-and-month, edition year in its title',
    extract: trends,
  },
  'thedevconf.com': {
    publishes: 'the EDICOES array on /tdc/<year>/, dated day-and-month, year from the page path',
    extract: thedevconf,
  },
}

/** Facts from the extractor registered for this host, if there is one. */
export function extractByHost(
  host: string | null,
  html: string,
  hint: ExtractHint = {},
): PageFacts | null {
  if (!host) return null
  return HOST_EXTRACTORS[host]?.extract?.(html, hint) ?? null
}
