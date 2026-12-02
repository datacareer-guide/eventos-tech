/**
 * Campus Party Brasil, read from the WordPress REST API of brasil.campus-party.org.
 *
 * The site is Elementor pages and its REST index hides `wp/v2`, so the calendar
 * has to be found another way:
 *
 * - `/wp-json/pys/v1/events` is PixelYourSite's analytics collector (POST only,
 *   401 anonymous; the homepage config calls `serverEventsUrl` it with
 *   `useSendBeacon`), not an event feed. `/wp-json/listdom/v1/public/listings`
 *   answers 403.
 * - `/wp-json/wp/v2/pages` is *not* listed in `/wp-json/` but answers 200, and it
 *   is the only structured surface: every edition has a landing page whose
 *   parent is either the site root or one of the two hub pages (`/cpweekend/`,
 *   `/cpday/`). The listing gives the edition tree; the page content carries the
 *   edition's hero block, and that hero is where the source states the dates.
 *
 * Dates are prose, not fields: "De 19 a 23 de Novembro, 2025", "21 e 22 de
 * novembro de 2026", "09 - 14 Julho, 2024", "27 de Novembro - 1 de Dezembro,
 * 2024". `parseEditionDates` reads those shapes and nothing else; when no shape
 * matches, the candidate keeps `startDate: null` and the run report says so. A
 * year missing from the hero is taken from the page title ("CPBR17 | Campus
 * Party Brasil 2025"), which is the source's own statement — never inferred.
 */

import {
  type AdapterOptions,
  type AdapterResult,
  type CandidateEvent,
  type FilteredRecord,
  clock,
  http,
  stamp,
} from '../types'

const SITE = 'https://brasil.campus-party.org'
const API = `${SITE}/wp-json/wp/v2/pages`
const PROVIDER = 'brasil.campus-party.org'
const LIST_FIELDS = 'id,slug,link,parent,title'
const CONTENT_FIELDS = 'id,slug,link,title,content'
const PER_PAGE = 100
const CONTENT_BATCH = 20
const MAX_CANDIDATES = 40

/** Hub pages: they only group editions and state no date of their own. */
const FAMILY_SLUGS = new Set(['cpweekend', 'cpday'])

/** Brazilian states, used to confirm the `| UF` tail of the hero block. */
const UF_CODES = new Set([
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT',
  'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
])

/**
 * Cities the source itself prints on edition pages, longest first. Used only to
 * cut the city out of the hero blob ("Passeio das Águas Shopping Goiânia"); a
 * city that is not on this list stays unknown instead of being guessed.
 */
const CITY_HINTS: readonly string[] = [
  'sao lourenco da mata',
  'sao bernardo do campo',
  'ribeirao preto',
  'feira de santana',
  'juiz de fora',
  'caxias do sul',
  'santa maria',
  'belo horizonte',
  'rio de janeiro',
  'porto alegre',
  'florianopolis',
  'joao pessoa',
  'campo grande',
  'boa vista',
  'sao paulo',
  'brasilia',
  'goiania',
  'teresina',
  'aracaju',
  'manaus',
  'caruaru',
  'petrolina',
  'recife',
  'salvador',
  'fortaleza',
  'belem',
  'curitiba',
  'natal',
  'maceio',
  'vitoria',
  'campinas',
  'uberlandia',
  'santos',
  'londrina',
  'cuiaba',
  'palmas',
]

const MONTHS: Readonly<Record<string, number>> = {
  janeiro: 1,
  fevereiro: 2,
  marco: 3,
  abril: 4,
  maio: 5,
  junho: 6,
  julho: 7,
  agosto: 8,
  setembro: 9,
  outubro: 10,
  novembro: 11,
  dezembro: 12,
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

const MONTH_NAMES = Object.keys(MONTHS)
  .sort((a, b) => b.length - a.length)
  .join('|')

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  ordm: 'º',
  ordf: 'ª',
  aacute: 'á',
  eacute: 'é',
  iacute: 'í',
  oacute: 'ó',
  uacute: 'ú',
  atilde: 'ã',
  otilde: 'õ',
  ccedil: 'ç',
  acirc: 'â',
  ecirc: 'ê',
  ocirc: 'ô',
  agrave: 'à',
  uuml: 'ü',
}

const ACCENT_FOLD: Readonly<Record<string, string>> = {
  á: 'a', à: 'a', â: 'a', ã: 'a', ä: 'a',
  é: 'e', è: 'e', ê: 'e', ë: 'e',
  í: 'i', ì: 'i', î: 'i', ï: 'i',
  ó: 'o', ò: 'o', ô: 'o', õ: 'o', ö: 'o',
  ú: 'u', ù: 'u', û: 'u', ü: 'u',
  ç: 'c', ñ: 'n',
  Á: 'A', À: 'A', Â: 'A', Ã: 'A', Ä: 'A',
  É: 'E', È: 'E', Ê: 'E', Ë: 'E',
  Í: 'I', Ì: 'I', Î: 'I', Ï: 'I',
  Ó: 'O', Ò: 'O', Ô: 'O', Õ: 'O', Ö: 'O',
  Ú: 'U', Ù: 'U', Û: 'U', Ü: 'U',
  Ç: 'C', Ñ: 'N',
}

/**
 * Lowercase and accent-free, one character for one character so offsets in the
 * folded string still address the original text (used to slice the hero block
 * without losing "São Lourenço da Mata"'s spelling).
 */
function fold(raw: string): string {
  let out = ''
  for (const char of raw) out += ACCENT_FOLD[char] ?? char
  return out.toLowerCase()
}

/** Text of an Elementor page body: no scripts, no styles, no tags. */
export function pageText(html: string): string {
  const withoutBlocks = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  const decoded = withoutBlocks.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const code = Number.parseInt(body.slice(2), 16)
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole
    }
    if (body.startsWith('#')) {
      const code = Number.parseInt(body.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? whole
  })
  return decoded.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

/** `YYYY-MM-DD` when the calendar has that day, `null` otherwise (never a rollover). */
function isoDay(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(month) || month < 1 || month > 12) return null
  if (!Number.isInteger(day) || day < 1) return null
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  if (day > daysInMonth) return null
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${year}-${pad(month)}-${pad(day)}`
}

export interface ParsedDates {
  startDate: string
  endDate: string | null
  /** The hero carried no year and the title's year was used. */
  yearFromTitle: boolean
  /** Folded-text offsets of the chosen match, for `parseEditionPlace`. */
  end: number
}

interface DateMatch {
  startMonth: number
  startDay: number
  endMonth: number | null
  endDay: number | null
  year: number | null
  end: number
}

function collectMatches(text: string): DateMatch[] {
  const folded = fold(text)
  const matches: DateMatch[] = []
  const yearTail = String.raw`\s*,?\s*(?:de\s+|,\s*)?(\d{4})?`

  // "27 de novembro - 1 de dezembro, 2024" (a range that crosses months).
  const crossMonth = new RegExp(
    String.raw`(?:de\s+)?(\d{1,2})\s*(?:de\s+)?(${MONTH_NAMES})\s*(?:a|ate|-|–)\s*(\d{1,2})\s*(?:de\s+)?(${MONTH_NAMES})${yearTail}`,
    'g',
  )
  for (const match of folded.matchAll(crossMonth)) {
    const startMonth = MONTHS[match[2] ?? '']
    const endMonth = MONTHS[match[4] ?? '']
    if (!startMonth || !endMonth) continue
    matches.push({
      startMonth,
      startDay: Number(match[1]),
      endMonth,
      endDay: Number(match[3]),
      year: match[5] ? Number(match[5]) : null,
      end: (match.index ?? 0) + match[0].length,
    })
  }

  // "05-09 Abril, 2023", "21 e 22 de novembro de 2026", "23-27, Março, 2022".
  const sameMonth = new RegExp(
    String.raw`(?:de\s+)?(\d{1,2})\s*(?:a|e|ate|-|–)\s*(\d{1,2})\s*,?\s*(?:de\s+)?(${MONTH_NAMES})${yearTail}`,
    'g',
  )
  for (const match of folded.matchAll(sameMonth)) {
    const month = MONTHS[match[3] ?? '']
    if (!month) continue
    matches.push({
      startMonth: month,
      startDay: Number(match[1]),
      endMonth: month,
      endDay: Number(match[2]),
      year: match[4] ? Number(match[4]) : null,
      end: (match.index ?? 0) + match[0].length,
    })
  }

  // "11 de outubro de 2023" (one day).
  const single = new RegExp(
    String.raw`(\d{1,2})\s*(?:de\s+)?(${MONTH_NAMES})\s*,?\s*(?:de\s+|,\s*)?(\d{4})`,
    'g',
  )
  for (const match of folded.matchAll(single)) {
    const month = MONTHS[match[2] ?? '']
    if (!month) continue
    matches.push({
      startMonth: month,
      startDay: Number(match[1]),
      endMonth: null,
      endDay: null,
      year: Number(match[3]),
      end: (match.index ?? 0) + match[0].length,
    })
  }

  return matches
}

/**
 * Reads the edition's date from the hero prose. `fallbackYear` is the year the
 * page title declares; it only fills a year the hero omitted.
 *
 * Among several matches the hero is chosen: the one followed by the `| UF`
 * marker, then one that carries its own year.
 */
export function parseEditionDates(text: string, fallbackYear: number | null = null): ParsedDates | null {
  const folded = fold(text)
  const candidates = collectMatches(text)
  if (candidates.length === 0) return null

  const scored = candidates
    .map((match, order) => {
      const after = folded.slice(match.end, match.end + 90)
      return {
        match,
        order,
        score: (after.includes('|') ? 2 : 0) + (match.year ? 1 : 0),
        year: match.year ?? fallbackYear,
      }
    })
    .sort((a, b) => b.score - a.score || a.order - b.order)

  for (const entry of scored) {
    if (entry.year === null) continue
    const start = isoDay(entry.year, entry.match.startMonth, entry.match.startDay)
    if (!start) continue
    const endDay = entry.match.endDay
    const endMonth = entry.match.endMonth ?? entry.match.startMonth
    const end = endDay === null ? null : isoDay(entry.year, endMonth, endDay)
    if (end && end < start) continue
    return {
      startDate: start,
      endDate: end,
      yearFromTitle: entry.match.year === null,
      end: entry.match.end,
    }
  }

  return null
}

export interface ParsedPlace {
  city: string | null
  state: string | null
  venue: string | null
}

/** Trims separators and stray digits left over by slicing the hero blob. */
function tidy(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .replace(/^[\s,|–-]+|[\s,|–-]+$/g, '')
    .trim()
}

/** The last place name in a segment (`<venue> <city>`) or the first one (`<city> – <UF>`). */
function findCity(
  haystackRaw: string,
  mode: 'first' | 'last',
): { city: string, start: number, end: number } | null {
  const folded = fold(haystackRaw)
  for (const hint of CITY_HINTS) {
    const index = mode === 'first' ? folded.indexOf(hint) : folded.lastIndexOf(hint)
    if (index < 0) continue
    const before = folded[index - 1]
    const after = folded[index + hint.length]
    if (before !== undefined && /[a-z0-9]/.test(before)) continue
    if (after !== undefined && /[a-z0-9]/.test(after)) continue
    return {
      city: haystackRaw.slice(index, index + hint.length),
      start: index,
      end: index + hint.length,
    }
  }
  return null
}

/**
 * Venue text as it bleeds into the rest of the page: cut at footer headings and
 * at sentence punctuation, so "Centro de Convenções de Teresina Apoio
 * Institucional Patrocinador GOLD" keeps only the venue.
 */
const VENUE_STOP = /\s(?:apoio|patrocinad|parceir|realizac|realizaç|confira|fotos|menu|inscreva|ingressos|programac|programaç|localizac|localizaç|horarios|horários|saiba|garanta)\b/i

function cutProse(value: string): string {
  const base = tidy(value)
  const stop = base.search(VENUE_STOP)
  const head = stop >= 0 ? base.slice(0, stop) : base
  const sentence = head.search(/[!?]/)
  return tidy(sentence > 0 ? head.slice(0, sentence) : head)
}

function looksLikeVenue(value: string | null): value is string {
  if (!value) return false
  if (value.length < 3 || value.length > 70) return false
  if (value.split(' ').length > 8) return false
  return !/[!?]/.test(value)
}

/**
 * City, state and venue from the hero block around the matched date.
 *
 * Two shapes are published: `<date> <venue> <city> | <UF>` (most editions) and
 * `<date> | <city> – <UF> <venue>` (the weekend pages).
 */
export function parseEditionPlace(text: string, dateEnd: number): ParsedPlace {
  const window = text.slice(dateEnd, dateEnd + 220)
  const pipe = window.indexOf('|')
  const beforePipe = tidy(pipe >= 0 ? window.slice(0, pipe) : window)
  const afterPipe = pipe >= 0 ? window.slice(pipe + 1, pipe + 200) : ''

  // The `| UF` marker closes the hero block: read the state from it, whatever
  // order the city and venue came in.
  let state: string | null = null
  const ufAfter = /(?:^|[\s–-])([A-Z]{2})\b/.exec(afterPipe.slice(0, 80))
  if (ufAfter?.[1] && UF_CODES.has(ufAfter[1])) state = ufAfter[1]
  if (!state) {
    const ufBefore = [...beforePipe.matchAll(/\b([A-Z]{2})\b/g)]
      .map(match => match[1] ?? '')
      .filter(code => UF_CODES.has(code))
    state = ufBefore.length > 0 ? ufBefore[ufBefore.length - 1]! : null
  }

  let city: string | null = null
  let venue: string | null = null

  // Without the `| UF` marker there is no hero block: a city is still worth
  // reading from the opening words, a venue is not (the prose follows it).
  if (pipe < 0) {
    const first = findCity(beforePipe, 'first')
    return { city: first ? tidy(first.city) : null, state: null, venue: null }
  }

  // Shape 1: `<date> <venue> <city> | <UF>`.
  const fromBefore = findCity(beforePipe, 'last')
  if (fromBefore) {
    city = tidy(fromBefore.city)
    const candidate = cutProse(beforePipe.slice(0, fromBefore.start))
    if (looksLikeVenue(candidate) && fold(candidate) !== fold(city)) venue = candidate
  }

  // Shape 2: `<date> | <city> – <UF> <venue>`.
  if (!city) {
    const fromAfter = findCity(afterPipe, 'first')
    if (fromAfter) {
      city = tidy(fromAfter.city)
      const candidate = cutProse(
        afterPipe.slice(fromAfter.end).replace(/^[\s–-]*(?:[A-Z]{2}|BRASIL|BRA)\b/, ''),
      )
      if (looksLikeVenue(candidate) && fold(candidate) !== fold(city)) venue = candidate
    }
  }

  // Shape 1 with the venue published after the marker ("Aracaju | SE
  // Universidade Tiradentes - Unit").
  if (!venue && state) {
    const candidate = cutProse(
      afterPipe.replace(/^[\s–-]*(?:[A-Z]{2}|BRASIL|BRA)\b/, ''),
    )
    if (looksLikeVenue(candidate) && (!city || fold(candidate) !== fold(city))) venue = candidate
  }

  return { city: city || null, state, venue }
}

export interface EditionPage {
  id: number
  slug: string
  link: string
  parent: number
  title: string
}

/** `https://brasil.campus-party.org/cpweekend/piaui3/` -> `['cpweekend','piaui3']`. */
export function linkSegments(link: string): string[] {
  return link
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/^\/|\/$/g, '')
    .split('/')
    .filter(Boolean)
}

/**
 * An edition landing page: the root of a `cp*` tree, or a child of one of the
 * two hub pages. Section pages (`/cpbr18/programacao/`) have the edition as
 * their parent and are therefore left out.
 */
export function isEditionRoot(page: EditionPage, byId: ReadonlyMap<number, EditionPage>): boolean {
  const segments = linkSegments(page.link)
  if (segments.length === 0 || segments.length > 2) return false
  if (!/^cp[a-z0-9]*$/.test(segments[0]!)) return false
  if (FAMILY_SLUGS.has(page.slug)) return false
  if (segments.length === 1) return page.parent === 0
  const parent = byId.get(page.parent)
  return page.parent === 0 || (parent !== undefined && FAMILY_SLUGS.has(parent.slug))
}

/** Edition year the title declares, e.g. `CPBR17 | Campus Party Brasil 2025`. */
export function yearFromTitle(title: string): number | null {
  const years = [...title.matchAll(/\b(20\d{2})\b/g)].map(match => Number(match[1]))
  return years.length > 0 ? years[years.length - 1]! : null
}

/** Title as published, entity-decoded; the year is inserted only when missing. */
export function editionName(title: string, year: number | null): string {
  const name = tidy(pageText(title))
  if (!name) return year ? `Campus Party ${year}` : 'Campus Party'
  if (!year || /\b20\d{2}\b/.test(name)) return name
  // "CPWPiauí3 – Campus Weekend Piauí 3" reads better as "CPWPiauí3 2026 – ...".
  const parts = name.split(/\s+[–—|]\s+/)
  if (parts.length > 1) return [parts[0] + ' ' + year, ...parts.slice(1)].join(' – ')
  return `${name} ${year}`
}

export function listUrl(page: number): string {
  return `${API}?per_page=${PER_PAGE}&page=${page}&orderby=id&order=asc&_fields=${LIST_FIELDS}`
}

export function contentUrl(ids: readonly number[]): string {
  return `${API}?per_page=${CONTENT_BATCH}&include=${ids.join(',')}&_fields=${CONTENT_FIELDS}`
}

function asEditionPage(value: unknown): EditionPage | null {
  if (typeof value !== 'object' || value === null) return null
  const record = value as Record<string, unknown>
  const title = record.title as { rendered?: unknown } | undefined
  if (typeof record.id !== 'number' || typeof record.link !== 'string') return null
  return {
    id: record.id,
    slug: typeof record.slug === 'string' ? record.slug : '',
    link: record.link,
    parent: typeof record.parent === 'number' ? record.parent : 0,
    title: typeof title?.rendered === 'string' ? title.rendered : '',
  }
}

interface EditionContent {
  id: number
  title: string
  text: string
}

export interface CampuspartyParseContext {
  fetchedAt: string
  now: Date
  includePast: boolean
}

export type CampuspartyParseResult =
  | { kind: 'candidate'; candidate: CandidateEvent }
  | { kind: 'filtered'; filtered: FilteredRecord }

/**
 * One edition landing page -> one candidate, or a recorded reason to drop it.
 * Pure: the fixture tests call this with saved page content.
 */
export function parseEdition(
  page: EditionPage,
  content: EditionContent | null,
  context: CampuspartyParseContext,
): CampuspartyParseResult {
  const title = content?.title ?? page.title
  const text = content?.text ?? pageText(title)
  const declaredYear = yearFromTitle(tidy(pageText(title)))
  const dates = parseEditionDates(text, declaredYear)
  const place = dates
    ? parseEditionPlace(text, dates.end)
    : { city: null, state: null, venue: null }
  const year = dates ? Number(dates.startDate.slice(0, 4)) : declaredYear
  const name = editionName(title, year)

  if (!context.includePast) {
    if (dates) {
      const lastDay = dates.endDate ?? dates.startDate
      if (lastDay < context.now.toISOString().slice(0, 10)) {
        return { kind: 'filtered', filtered: { name, reason: 'edição já realizada' } }
      }
    }
    else if (declaredYear !== null && declaredYear < context.now.getUTCFullYear()) {
      return { kind: 'filtered', filtered: { name, reason: 'edição passada e sem data publicada' } }
    }
  }

  const candidate: CandidateEvent = {
    externalId: linkSegments(page.link).join('-'),
    name,
    startDate: dates?.startDate ?? null,
    endDate: dates?.endDate ?? null,
    // With a date the year is already in `startDate`; without one it places the
    // edition in the right archive.
    editionYear: dates ? undefined : declaredYear ?? undefined,
    timezone: 'America/Sao_Paulo',
    status: dates ? 'confirmed' : 'tbd',
    format: 'in-person',
    city: place.city,
    state: place.state,
    country: 'BR',
    venue: place.venue,
    links: [{ title: 'Website', url: page.link }],
    categories: ['community'],
    signals: [name],
    sources: [{ provider: PROVIDER, url: page.link, fetchedAt: context.fetchedAt }],
    notes: dates
      ? (dates.yearFromTitle ? ['ano da edição veio do título da página'] : [])
      : ['sem data publicada na página da edição; entra como tbd'],
  }

  return { kind: 'candidate', candidate }
}

/**
 * Runs the adapter. Never throws for a provider problem: a hidden or empty
 * surface comes back as `warnings` so `run.ts` can shout instead of pretending
 * Campus Party has no editions.
 */
export async function fetchCampusparty(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const nowIso = stamp(now)
  const fetchImpl = http(options)
  const limit = options.limit ?? MAX_CANDIDATES
  const includePast = options.includePast === true

  const requests = { count: 0 }
  const warnings: AdapterResult['warnings'] = []
  const filtered: FilteredRecord[] = []
  const notes: string[] = []

  const pages: EditionPage[] = []
  let totalPages = 1
  for (let page = 1; page <= totalPages; page += 1) {
    const url = listUrl(page)
    requests.count += 1
    let response: Response
    try {
      response = await fetchImpl(url)
    }
    catch (error) {
      warnings.push({
        code: 'blocked',
        url,
        message: `listing failed: ${error instanceof Error ? error.message : String(error)}`,
      })
      break
    }
    if (!response.ok) {
      warnings.push({
        code: 'blocked',
        url,
        message: `listing answered ${response.status}; the site hides wp/v2 from /wp-json/ but the route must still answer`,
      })
      break
    }
    const declared = Number.parseInt(response.headers?.get?.('x-wp-totalpages') ?? '', 10)
    if (Number.isFinite(declared) && declared > 0) totalPages = declared
    const payload = (await response.json()) as unknown
    if (!Array.isArray(payload)) {
      warnings.push({ code: 'shape-changed', url, message: 'listing was not a JSON array' })
      break
    }
    const batch = payload.map(asEditionPage).filter((entry): entry is EditionPage => entry !== null)
    if (batch.length === 0 && payload.length > 0) {
      warnings.push({ code: 'shape-changed', url, message: 'listing rows lost id/link' })
      break
    }
    pages.push(...batch)
    if (payload.length < PER_PAGE) break
  }

  const byId = new Map(pages.map(page => [page.id, page]))
  const editions = pages.filter(page => isEditionRoot(page, byId))
  notes.push(`${pages.length} páginas no site, ${editions.length} página(s) de edição`)

  if (pages.length > 0 && editions.length === 0) {
    warnings.push({
      code: 'shape-changed',
      url: listUrl(1),
      message: 'no edition landing page matched the cp*/family layout',
    })
  }

  const candidates: CandidateEvent[] = []
  const contents = new Map<number, EditionContent>()

  for (let index = 0; index < editions.length; index += CONTENT_BATCH) {
    const batch = editions.slice(index, index + CONTENT_BATCH)
    const url = contentUrl(batch.map(page => page.id))
    requests.count += 1
    let response: Response
    try {
      response = await fetchImpl(url)
    }
    catch (error) {
      warnings.push({
        code: 'partial',
        url,
        message: `edition content failed: ${error instanceof Error ? error.message : String(error)}`,
      })
      continue
    }
    if (!response.ok) {
      warnings.push({ code: 'partial', url, message: `edition content answered ${response.status}` })
      continue
    }
    const payload = (await response.json()) as unknown
    if (!Array.isArray(payload)) {
      warnings.push({ code: 'shape-changed', url, message: 'edition content was not a JSON array' })
      continue
    }
    for (const row of payload) {
      if (typeof row !== 'object' || row === null) continue
      const record = row as Record<string, unknown>
      const content = record.content as { rendered?: unknown } | undefined
      if (typeof record.id !== 'number' || typeof content?.rendered !== 'string') continue
      const title = record.title as { rendered?: unknown } | undefined
      contents.set(record.id, {
        id: record.id,
        title: typeof title?.rendered === 'string' ? title.rendered : '',
        text: pageText(content.rendered),
      })
    }
  }

  for (const page of editions) {
    if (candidates.length >= limit) {
      notes.push(`limite de ${limit} candidatos atingido; ${editions.length - candidates.length} edição(ões) ignorada(s)`)
      break
    }
    const parsed = parseEdition(page, contents.get(page.id) ?? null, {
      fetchedAt: nowIso,
      now,
      includePast,
    })
    if (parsed.kind === 'filtered') {
      filtered.push(parsed.filtered)
      continue
    }
    candidates.push(parsed.candidate)
    if (!parsed.candidate.startDate) {
      warnings.push({
        code: 'partial',
        url: page.link,
        message: `${parsed.candidate.name}: a página da edição não publica data; entrou como tbd`,
      })
    }
  }

  if (candidates.length === 0 && filtered.length === 0) {
    warnings.push({
      code: 'zero-results',
      url: listUrl(1),
      message: 'no Campus Party edition kept; the page tree or the hero markup changed',
    })
  }

  return {
    source: 'campusparty',
    fetchedAt: nowIso,
    candidates,
    filtered,
    warnings,
    requests: requests.count,
    notes,
  }
}

export interface CampuspartyAdapter {
  name: 'campusparty'
  description: string
  fetch: typeof fetchCampusparty
}

export const campuspartyAdapter: CampuspartyAdapter = {
  name: 'campusparty',
  description: 'Campus Party Brasil editions from brasil.campus-party.org WordPress pages',
  fetch: fetchCampusparty,
}
