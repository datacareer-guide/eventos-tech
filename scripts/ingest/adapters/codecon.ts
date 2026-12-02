/**
 * Codecon (`eventos.codecon.dev`) — the organiser's own event platform.
 *
 * What the site publishes publicly, read today:
 *
 *   GET /                            -> "Próximos eventos": links to /eventos/<slug>
 *                                       (the featured summit plus the next meetups)
 *   GET /eventos/<slug>              -> the page, with a Next.js RSC payload that
 *                                       embeds the event document as JSON:
 *     self.__next_f.push([1,"5:[\"$\",…,{\"event\":{\"id\":169,\"name\":\"Codecon
 *       Summit 27\",\"slug\":\"codecon-summit-27\",\"startDate\":\"2027-07-23T12:00:00.000Z\",
 *       \"endDate\":\"2027-07-24T22:00:00.000Z\",\"location\":\"Expotrade Convention Center\",
 *       \"address\":\"Rod. Dep. João Leopoldo Jacomel, …\",\"city\":\"Pinhais\",\"state\":\"PR\",
 *       \"isOnline\":false,\"isPaid\":true,\"ticketTypes\":[{…,\"batches\":[{\"name\":\"Pré-lote\",
 *       \"price\":30900,…}]}]}…}}"])
 *
 * `ticketTypes` sits next to `event` in the same props object, not inside it, so
 * it is read separately and attached to the event document.
 *
 * What it does **not** publish publicly: the list. `GET /eventos` and
 * `GET /eventos/agenda` both answer `307 -> /sign-in?redirect_url=…` and render
 * `<title>Codecon - Login</title>`; every `/api/*` route answers `401
 * {"error":"Unauthorized"}`, and `/robots.txt` and `/sitemap.xml` redirect to
 * the sign-in page too. So the only crawlable discovery surface is the home
 * page's "Próximos eventos" block, whose "ver todos" link is that gated agenda.
 *
 * Consequences, all reported at run time instead of being papered over:
 *
 * - Discovery is what the home page links. It is a truncated view of the
 *   upcoming calendar, not the full list, so a `needs-curation` warning says so
 *   on every run. If the agenda ever answers publicly (no login page in the
 *   body), the same link parser walks it and the warning disappears.
 * - Past editions (`codecon-summit-25`, `codecon-summit-26`, …) are public by
 *   direct URL and carry the same payload, but nothing public links them. They
 *   are not enumerated: guessing slugs would be invented data. `includePast`
 *   therefore only adds a warning, not requests.
 * - The dates are stored as UTC instants (`2027-07-23T12:00:00.000Z` = 09:00 in
 *   Brasília, which is what the page prints). They are kept verbatim; the site
 *   is Brazil-only, so `timezone` is `America/Sao_Paulo`.
 * - `isPaid` is stated, so `isFree` is stated, and the cheapest ticket batch
 *   open at run time gives `price`. A batch window that is already closed never
 *   becomes the price.
 */

import {
  type AdapterOptions,
  type AdapterResult,
  type CandidateEvent,
  type CandidateImage,
  type CandidatePrice,
  type FilteredRecord,
  clock,
  http,
  stamp,
} from '../types'

import { ISO_DATE_PATTERN } from '../../../shared/event-schema'

const ORIGIN = 'https://eventos.codecon.dev'
const PROVIDER = 'eventos.codecon.dev'
const HOME_URL = `${ORIGIN}/`
const AGENDA_URL = `${ORIGIN}/eventos/agenda`
const MAX_CANDIDATES = 40

/** Every `/eventos/<slug>` anchor, in page order. `agenda` is a route, not an event. */
const EVENT_HREF = /href="\/eventos\/([a-z0-9]+(?:-[a-z0-9]+)*)"/g
const NOT_AN_EVENT = new Set(['agenda', 'anteriores', 'passados', 'galeria', 'lista', 'todos'])
/** The RSC payload is pushed as JS string literals; this is one complete push. */
const RSC_PUSH = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g

export interface CodeconBatch {
  name?: string | null
  price?: number | null
  startDate?: string | null
  endDate?: string | null
  isActive?: boolean | null
}

export interface CodeconTicketType {
  name?: string | null
  isActive?: boolean | null
  batches?: CodeconBatch[] | null
}

/** The `event` document the detail page embeds, as far as this adapter reads it. */
export interface CodeconEventPayload {
  id?: number | string | null
  name?: string | null
  slug?: string | null
  description?: string | null
  image?: string | null
  startDate?: string | null
  endDate?: string | null
  location?: string | null
  address?: string | null
  city?: string | null
  state?: string | null
  isOnline?: boolean | null
  isPaid?: boolean | null
  ticketTypes?: CodeconTicketType[] | null
}

/**
 * The site puts every crawlable route except `/` and `/eventos/<slug>` behind
 * login, and the login page is served with `200`, so a status code alone cannot
 * tell "gated" from "there". The title can.
 */
export function isSignInPage(html: string): boolean {
  return /<title[^>]*>\s*Codecon\s*-\s*Login\s*<\/title>/i.test(html)
    || /og:url"\s+content="[^"]*\/sign-in/i.test(html)
}

/** `/eventos/<slug>` anchors on a listing page, deduped, in page order. */
export function parseEventSlugs(html: string): string[] {
  const slugs: string[] = []
  for (const match of html.matchAll(EVENT_HREF)) {
    const slug = match[1]
    if (!slug || NOT_AN_EVENT.has(slug)) continue
    if (!slugs.includes(slug)) slugs.push(slug)
  }
  return slugs
}

/**
 * Index just past the `{…}` / `[…]` balanced at `start`, or `-1`. A structural
 * scan (not a regex) keeps nested objects and `<p>` inside `description` intact.
 */
function balancedEnd(source: string, start: number): number {
  const open = source[start]
  const close = open === '{' ? '}' : open === '[' ? ']' : null
  if (!close) return -1

  let depth = 0
  let inString = false
  let escaped = false
  for (let index = start; index < source.length; index += 1) {
    const char = source[index]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') inString = true
    else if (char === open) depth += 1
    else if (char === close) {
      depth -= 1
      if (depth === 0) return index + 1
    }
  }
  return -1
}

/**
 * Decodes the RSC flight payload, then pulls the `"event":{…}` object out of it.
 * `ticketTypes` is a sibling of `event` in the same props object, so it is
 * matched separately and attached — otherwise every paid edition would lose its
 * price.
 */
export function parseCodeconEventPage(html: string): CodeconEventPayload | null {
  let flight = ''
  for (const match of html.matchAll(RSC_PUSH)) {
    const literal = match[1]
    if (!literal) continue
    try {
      flight += JSON.parse(literal) as string
    }
    catch {
      // One unreadable chunk is not fatal: the event object lives in a single one.
    }
  }

  const marker = '"event":'
  const at = flight.indexOf(marker)
  if (at < 0) return null
  const start = flight.indexOf('{', at + marker.length)
  if (start < 0) return null
  const end = balancedEnd(flight, start)
  if (end < 0) return null

  let payload: CodeconEventPayload
  try {
    payload = JSON.parse(flight.slice(start, end)) as CodeconEventPayload
  }
  catch {
    return null
  }

  if (payload.ticketTypes === undefined) {
    const ticketsAt = flight.indexOf('"ticketTypes":', end)
    if (ticketsAt >= 0) {
      const arrayStart = flight.indexOf('[', ticketsAt)
      const arrayEnd = arrayStart >= 0 ? balancedEnd(flight, arrayStart) : -1
      if (arrayEnd > 0) {
        try {
          payload.ticketTypes = JSON.parse(flight.slice(arrayStart, arrayEnd)) as CodeconTicketType[]
        }
        catch {
          // No ticket data is not fatal: the event still has a date and a place.
        }
      }
    }
  }

  return payload
}

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function iso(value: unknown): string | null {
  const raw = text(value)
  if (!raw || !ISO_DATE_PATTERN.test(raw)) return null
  return Number.isNaN(Date.parse(raw)) ? null : raw
}

/** `"<p>Um festival…</p>"` -> `"Um festival…"`, for category signals only. */
export function plainText(html: string | null | undefined): string {
  if (!html) return ''
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * The cheapest batch that is open right now. The site prices in cents
 * (`30900` = R$ 309,00) and keeps every batch it ever opened, so a closed or
 * future window must not become the headline price.
 */
export function activePrice(
  payload: CodeconEventPayload,
  now: Date,
): CandidatePrice | null {
  if (payload.isPaid !== true) return null
  const nowMs = now.getTime()
  let best: { cents: number, batch: string } | null = null

  for (const type of payload.ticketTypes ?? []) {
    if (type?.isActive === false) continue
    for (const batch of type?.batches ?? []) {
      if (batch?.isActive === false) continue
      const cents = typeof batch?.price === 'number' ? batch.price : null
      if (cents === null || !Number.isFinite(cents) || cents <= 0) continue
      const from = iso(batch?.startDate)
      const to = iso(batch?.endDate)
      if (from && Date.parse(from) > nowMs) continue
      if (to && Date.parse(to) < nowMs) continue
      if (best === null || cents < best.cents) {
        best = { cents, batch: text(batch.name) ?? text(type.name) ?? 'lote atual' }
      }
    }
  }

  if (!best) return null
  return {
    from: Math.round(best.cents) / 100,
    currency: 'BRL',
    note: best.batch,
  }
}

/** Summit (`codecon-summit-<yy>`) or a city meetup (`<cidade>-meetup-codecon-<n>`). */
export function editionKind(slug: string, name: string): 'summit' | 'meetup' | 'unknown' {
  if (/summit/i.test(name) || /^codecon-summit-/.test(slug)) return 'summit'
  if (/meetup/i.test(name) || /-meetup-codecon-/.test(slug)) return 'meetup'
  return 'unknown'
}

export interface CodeconCandidateContext {
  fetchedAt: string
  pageUrl: string
  now: Date
}

export function toCodeconCandidate(
  payload: CodeconEventPayload,
  context: CodeconCandidateContext,
): CandidateEvent | null {
  const slug = text(payload.slug)
  const name = text(payload.name)
  if (!slug || !name) return null

  const startDate = iso(payload.startDate)
  const endDate = iso(payload.endDate)
  const description = plainText(payload.description)
  const kind = editionKind(slug, name)
  const notes: string[] = []

  if (!startDate) notes.push('a fonte não publicou data para esta edição; entra como tbd')
  if (endDate === null && startDate) notes.push('a fonte não publicou data de término')

  const imageUrl = text(payload.image)
  const image: CandidateImage | null =
    imageUrl && /^https?:\/\//i.test(imageUrl)
      ? { src: imageUrl, alt: `Banner do ${name}`, credit: context.pageUrl }
      : null

  return {
    externalId: slug,
    name,
    startDate,
    endDate,
    editionYear: startDate ? Number(startDate.slice(0, 4)) : undefined,
    status: startDate ? 'confirmed' : 'tbd',
    format: payload.isOnline === true ? 'online' : 'in-person',
    city: text(payload.city),
    state: text(payload.state),
    country: 'BR',
    // `location` is the venue name the page prints (Expotrade, Oracle, Impact Hub);
    // the street stays in the page's `address` and is not a schema field.
    venue: text(payload.location),
    ...(payload.isPaid === null || payload.isPaid === undefined ? {} : { isFree: payload.isPaid === false }),
    price: activePrice(payload, context.now),
    // The organiser publishes no taxonomy; `normalize.ts` infers the slugs from these.
    categories: [],
    signals: [name, description, kind === 'unknown' ? '' : kind].filter(Boolean),
    image,
    links: [{ title: 'Página do evento na Codecon', url: context.pageUrl }],
    sources: [{ provider: PROVIDER, url: context.pageUrl, fetchedAt: context.fetchedAt }],
    notes,
  }
}

async function readPage(
  fetchImpl: typeof fetch,
  url: string,
  requests: { count: number },
  warnings: AdapterResult['warnings'],
  code: 'blocked' | 'partial',
): Promise<string | null> {
  requests.count += 1
  let response: Response
  try {
    response = await fetchImpl(url, { headers: { accept: 'text/html' } })
  }
  catch (error) {
    warnings.push({
      code,
      url,
      message: `falha de rede: ${error instanceof Error ? error.message : String(error)}`,
    })
    return null
  }
  if (!response.ok) {
    warnings.push({ code, url, message: `HTTP ${response.status}` })
    return null
  }
  try {
    return await response.text()
  }
  catch (error) {
    warnings.push({
      code,
      url,
      message: `leitura do corpo falhou: ${error instanceof Error ? error.message : String(error)}`,
    })
    return null
  }
}

/**
 * Runs the adapter. A gated listing is a documented `needs-curation` warning, not
 * an exception: the pages it can read are still exported.
 */
export async function fetchCodecon(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const nowIso = stamp(now)
  const fetchImpl = http(options)
  const limit = options.limit ?? MAX_CANDIDATES
  const requests = { count: 0 }
  const warnings: AdapterResult['warnings'] = []
  const filtered: FilteredRecord[] = []
  const candidates: CandidateEvent[] = []
  const notes: string[] = []

  const slugs: string[] = []
  const remember = (found: string[]): void => {
    for (const slug of found) if (!slugs.includes(slug)) slugs.push(slug)
  }

  const home = await readPage(fetchImpl, HOME_URL, requests, warnings, 'blocked')
  if (home === null) {
    warnings.push({
      code: 'needs-curation',
      url: HOME_URL,
      message: 'a home não respondeu; sem ela não há como descobrir os eventos publicados',
    })
  }
  else if (isSignInPage(home)) {
    warnings.push({
      code: 'needs-curation',
      url: HOME_URL,
      message: 'a home respondeu com a página de login; nada a enumerar sem curadoria de URLs',
    })
  }
  else {
    remember(parseEventSlugs(home))
    notes.push(`${slugs.length} link(s) /eventos/<slug> na home ("Próximos eventos")`)
  }

  // The canonical list ("ver todos" -> /eventos/agenda) is login-gated today. It
  // is still asked once per run: if the gate ever opens, the same parser picks
  // the extra editions up and the warning stops firing.
  const agenda = await readPage(fetchImpl, AGENDA_URL, requests, warnings, 'partial')
  if (agenda === null) {
    warnings.push({
      code: 'needs-curation',
      url: AGENDA_URL,
      message: 'a agenda não respondeu; a descoberta fica restrita à home',
    })
  }
  else if (isSignInPage(agenda)) {
    warnings.push({
      code: 'needs-curation',
      url: AGENDA_URL,
      message: 'a lista completa (/eventos, /eventos/agenda) exige login: só os eventos linkados na home são alcançáveis; edições antigas existem por URL direta mas nada público as lista',
    })
  }
  else {
    const before = slugs.length
    remember(parseEventSlugs(agenda))
    notes.push(`agenda pública: ${slugs.length - before} link(s) novo(s) em ${AGENDA_URL}`)
  }

  if (options.includePast) {
    notes.push('includePast não acrescenta requisições: a fonte não tem arquivo público enumerável')
  }

  // A listing that answered with the login page already reported the gate; only
  // a readable listing that yielded no anchor is a markup change.
  const readListing = [home, agenda].some(html => html !== null && !isSignInPage(html))

  if (slugs.length === 0) {
    if (readListing) {
      warnings.push({
        code: 'shape-changed',
        url: HOME_URL,
        message: 'as páginas responderam mas nenhum href="/eventos/<slug>" foi encontrado; o markup da listagem mudou',
      })
    }
  }

  for (const slug of slugs) {
    if (candidates.length >= limit) {
      notes.push(`limite de ${limit} candidatos atingido; ${slugs.length - candidates.length} página(s) não lidas`)
      break
    }
    const pageUrl = `${ORIGIN}/eventos/${slug}`
    const html = await readPage(fetchImpl, pageUrl, requests, warnings, 'partial')
    if (html === null) continue

    if (isSignInPage(html)) {
      warnings.push({
        code: 'needs-curation',
        url: pageUrl,
        message: 'a página do evento respondeu com o login; curadoria necessária',
      })
      continue
    }

    const payload = parseCodeconEventPage(html)
    if (!payload) {
      warnings.push({
        code: 'shape-changed',
        url: pageUrl,
        message: 'a página respondeu mas o payload RSC não trouxe um objeto "event"; o formato mudou',
      })
      continue
    }

    const candidate = toCodeconCandidate(payload, { fetchedAt: nowIso, pageUrl, now })
    if (!candidate) {
      warnings.push({
        code: 'partial',
        url: pageUrl,
        message: 'o objeto "event" veio sem name/slug; página descartada',
      })
      continue
    }
    candidates.push(candidate)
  }

  if (candidates.length === 0 && slugs.length > 0) {
    warnings.push({
      code: 'zero-results',
      url: HOME_URL,
      message: `${slugs.length} link(s) encontrados e nenhum virou candidato`,
    })
  }

  if (candidates.length > 0) {
    const summits = candidates.filter(candidate => editionKind(candidate.externalId, candidate.name) === 'summit').length
    notes.push(`${candidates.length} candidato(s): ${summits} summit(s), ${candidates.length - summits} meetup(s)`)
    notes.push('a fonte guarda as datas em UTC; a página as exibe em horário de Brasília')
    const priced = candidates.filter(candidate => candidate.price).length
    if (priced > 0) notes.push(`${priced} candidato(s) com preço do lote aberto no momento da leitura`)
  }

  return { source: 'codecon', fetchedAt: nowIso, candidates, filtered, warnings, requests: requests.count, notes }
}

export interface CodeconAdapter {
  name: 'codecon'
  description: string
  fetch: typeof fetchCodecon
}

export const codeconAdapter: CodeconAdapter = {
  name: 'codecon',
  description: 'Codecon summits and meetups from the organiser\'s platform, eventos.codecon.dev',
  fetch: fetchCodecon,
}
