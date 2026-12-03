/**
 * gdg adapter tests. Offline and deterministic: the chapter listing pages and the
 * sparse detail records are fixtures shaped like the live API payloads, `fetch`
 * is injected, and the clock is pinned.
 *
 * The detail records below are cut down from what
 * `GET /api/event/<id>/?fields=…` actually answered on 2026-12-02, including the
 * contradiction this adapter exists to survive: `is_virtual_event: true` on a
 * DevFest held in a convention centre, `false` on an online-only workshop.
 */

import { describe, expect, it } from 'vitest'

import { eventFrontmatterStrictSchema } from '../shared/event-schema'
import {
  BR_CHAPTER_IDS,
  chapterPageUrl,
  detailUrl,
  fetchGdg,
  formatOf,
  isBrazilianChapter,
  isFreeOf,
  isUpcoming,
  parseChapterPage,
  stateCodeOf,
  ticketsOf,
  toGdgCandidate,
  type GdgEventDetail,
  type GdgListRow,
} from '../scripts/ingest/adapters/gdg'
import { buildFrontmatterInput } from '../scripts/ingest/normalize'

const NOW = new Date('2026-12-02T12:00:00.000Z')
const FETCHED_AT = '2026-12-02T12:00:00.000Z'
const TODAY = '2026-12-02'

function jsonResponse(body: unknown): Response {
  return {
    ok: true,
    status: 200,
    headers: { get: () => 'application/json' },
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response
}

function errorResponse(status: number): Response {
  return {
    ok: false,
    status,
    headers: { get: () => null },
    json: async () => ({ detail: 'erro' }),
    text: async () => 'erro',
  } as unknown as Response
}

/**
 * Every chapter in `BR_CHAPTER_IDS` is asked for; only the routes a test cares
 * about answer rows, the rest answer an empty listing (which is what a chapter
 * with no published event returns).
 */
function fakeFetch(routes: Record<string, () => Response>) {
  const seen: string[] = []
  const fetchImpl = (async (input: string | URL) => {
    const url = String(input)
    seen.push(url)
    const route = routes[url]
    return route ? route() : jsonResponse({ count: 0, links: { next: null }, results: [] })
  }) as unknown as typeof fetch
  return { fetchImpl, seen }
}

const SAO_PAULO: GdgListRow['chapter'] = {
  id: 521,
  title: 'GDG São Paulo',
  city: 'São Paulo',
  state: 'São Paulo',
  country: 'BR',
  country_name: 'Brazil',
  timezone: 'America/Sao_Paulo',
  url: 'https://gdg.community.dev/gdg-sao-paulo/',
  relative_url: '/gdg-sao-paulo/',
}

const BRASILIA: GdgListRow['chapter'] = {
  id: 647,
  title: 'GDG Brasília',
  city: 'Brasília',
  state: 'Federal District',
  country: 'BR',
  country_name: 'Brazil',
  timezone: 'America/Sao_Paulo',
  url: 'https://gdg.community.dev/gdg-brasilia/',
  relative_url: '/gdg-brasilia/',
}

const BLUMENAU: GdgListRow['chapter'] = {
  id: 3485,
  title: 'GDG Blumenau',
  city: 'Blumenau',
  state: 'SC',
  country: 'BR',
  country_name: 'Brazil',
  timezone: 'America/Sao_Paulo',
  url: 'https://gdg.community.dev/gdg-blumenau/',
  relative_url: '/gdg-blumenau/',
}

/** One `results[]` row: the list endpoint carries no venue, format or tickets. */
function listRow(overrides: Partial<GdgListRow> & { id: number, title: string, start_date: string }): GdgListRow {
  return {
    end_date: overrides.start_date,
    status: 'Published',
    url: `https://gdg.community.dev/events/details/evento-${overrides.id}/`,
    is_hidden: false,
    is_test: false,
    allows_cohosting: false,
    cohost_registration_url: null,
    title_translated: null,
    ...overrides,
  }
}

const MEETUP = listRow({
  id: 137105,
  title: 'Encontro de dezembro: confiança em IA',
  start_date: '2026-12-10T19:15:00-03:00',
  end_date: '2026-12-10T21:15:00-03:00',
})

const DEVFEST = listRow({
  id: 130119,
  title: 'DevFest Brasília 2026',
  start_date: '2026-12-05T08:00:00-03:00',
  end_date: '2026-12-05T18:00:00-03:00',
})

const ONLINE_WORKSHOP = listRow({
  id: 136524,
  title: 'Workshop online: ferramentas gratuitas do Gemini',
  start_date: '2026-12-04T20:00:00-03:00',
  end_date: '2026-12-04T22:00:00-03:00',
})

const OLD_MEETUP = listRow({
  id: 90001,
  title: 'Meetup de 2019',
  start_date: '2019-08-13T08:00:00-03:00',
  end_date: '2019-08-13T20:00:00-03:00',
})

const HIDDEN_ROW = listRow({
  id: 90002,
  title: 'Rascunho não publicado',
  start_date: '2026-12-20T19:00:00-03:00',
  is_hidden: true,
})

const MEETUP_DETAIL: GdgEventDetail = {
  id: 137105,
  slug: 'encontro-de-dezembro-confianca-em-ia',
  url: MEETUP.url,
  start_date: MEETUP.start_date,
  end_date: MEETUP.end_date,
  event_timezone: 'America/Sao_Paulo',
  is_virtual_event: false,
  event_type_title: 'Free registration',
  tags: ['AI', 'Tech Talk / Meetup'],
  tickets: [
    {
      title: 'Inscrever',
      price: 0,
      currency: 'USD',
      available: 4,
      visible: true,
      sale_start_date: '2026-11-01T10:00:00-03:00',
      sale_end_date: '2026-12-10T19:00:00-03:00',
    },
  ],
  description_short: 'Conversa sobre confiança no uso de IA no dia a dia.',
  chapter: SAO_PAULO,
  venue_name: 'Moinho - Sala 1, quinto andar',
  venue_city: 'Juiz de Fora',
  venue_state: 'MG',
  venue_country: 'BR',
  hide_location: false,
  banner: { url: 'https://res.cloudinary.com/startup-grind/image/upload/v1/gcs/banner-meetup' },
}

/** The DevFest the platform marks `is_virtual_event: true` while the page says
 * "In-person Event - CEUB - Campus Taguatinga DF". */
const DEVFEST_DETAIL: GdgEventDetail = {
  id: 130119,
  slug: 'devfest-brasilia-2026',
  url: DEVFEST.url,
  start_date: DEVFEST.start_date,
  end_date: DEVFEST.end_date,
  event_timezone: 'America/Sao_Paulo',
  is_virtual_event: true,
  event_type_title: 'External registration',
  tags: ['DevFest', 'Conference', 'AI - Gemini'],
  tickets: [],
  description_short: 'O maior encontro de desenvolvedores do Centro-Oeste.',
  chapter: BRASILIA,
  venue_name: 'CEUB - Campus Taguatinga DF',
  venue_city: 'Brasília',
  venue_state: 'DF',
  venue_country: 'BR',
  hide_location: false,
  custom_tickets_url: 'https://sympla.com.br/devfest-brasilia-2026',
  banner: { url: 'https://res.cloudinary.com/startup-grind/image/upload/v1/gcs/banner-devfest' },
}

/** `is_virtual_event: false` on the record, "Virtual Event" on its page. */
const ONLINE_DETAIL: GdgEventDetail = {
  id: 136524,
  slug: 'workshop-online-ferramentas-gratuitas-do-gemini',
  url: ONLINE_WORKSHOP.url,
  start_date: ONLINE_WORKSHOP.start_date,
  end_date: ONLINE_WORKSHOP.end_date,
  event_timezone: 'America/Sao_Paulo',
  is_virtual_event: false,
  event_type_title: 'Free registration with Bevy Virtual Conference',
  tags: ['Workshop / hands-on session'],
  tickets: [{ title: 'General Admission', price: 0, currency: 'USD', available: 1, visible: true }],
  description_short: 'Workshop prático, sem sair de casa.',
  chapter: BLUMENAU,
  venue_name: null,
  venue_city: null,
  venue_address: null,
  hide_location: false,
}

const OLD_DETAIL: GdgEventDetail = {
  id: 90001,
  slug: 'meetup-de-2019',
  url: OLD_MEETUP.url,
  start_date: OLD_MEETUP.start_date,
  end_date: OLD_MEETUP.end_date,
  event_timezone: 'America/Sao_Paulo',
  event_type_title: 'Paid registration',
  tags: ['Tech Talk / Meetup'],
  tickets: [
    { title: 'Lote 1', price: 45.5, currency: 'BRL', available: 0, visible: true, sale_end_date: '2019-08-12T23:59:00-03:00' },
    { title: 'Lote 2', price: 30, currency: 'BRL', available: 0, visible: true },
  ],
  chapter: SAO_PAULO,
  venue_name: 'Auditório da faculdade',
  venue_city: 'São Paulo',
  venue_state: 'SP',
  hide_location: false,
}

describe('stateCodeOf', () => {
  it('reads the UF whether the chapter spells the state or abbreviates it', () => {
    expect(stateCodeOf(SAO_PAULO)).toBe('SP')
    expect(stateCodeOf(BLUMENAU)).toBe('SC')
    expect(stateCodeOf(BRASILIA)).toBe('DF')
    expect(stateCodeOf({ state: 'Minas Gerais' })).toBe('MG')
    expect(stateCodeOf({ state: 'Rio Grande do Sul' })).toBe('RS')
    expect(stateCodeOf({ state: 'Mato Grosso do Sul' })).toBe('MS')
  })

  it('never invents a state it cannot map', () => {
    expect(stateCodeOf({ state: null })).toBeNull()
    expect(stateCodeOf({ state: 'Kentucky' })).toBeNull()
    expect(stateCodeOf(null)).toBeNull()
  })

  it('confirms Brazil only from the chapter country', () => {
    expect(isBrazilianChapter(SAO_PAULO)).toBe(true)
    expect(isBrazilianChapter({ ...SAO_PAULO, country: 'PT' })).toBe(false)
    expect(isBrazilianChapter(null)).toBe(false)
  })
})

describe('formatOf', () => {
  it('is in-person when the record publishes a venue, whatever is_virtual_event says', () => {
    expect(DEVFEST_DETAIL.is_virtual_event).toBe(true)
    expect(formatOf(DEVFEST_DETAIL)).toBe('in-person')
    expect(formatOf(MEETUP_DETAIL)).toBe('in-person')
  })

  it('is online when the record publishes no venue, whatever is_virtual_event says', () => {
    expect(ONLINE_DETAIL.is_virtual_event).toBe(false)
    expect(formatOf(ONLINE_DETAIL)).toBe('online')
  })

  it('keeps a hidden venue in-person instead of turning it online', () => {
    expect(formatOf({ hide_location: true })).toBe('in-person')
    expect(formatOf({ hide_location: false })).toBe('online')
    expect(formatOf(null)).toBe('online')
  })
})

describe('isFreeOf', () => {
  it('reads only what the platform states', () => {
    expect(isFreeOf({ event_type_title: 'Free registration' })).toBe(true)
    expect(isFreeOf({ event_type_title: 'Free registration with Bevy Virtual Conference' })).toBe(true)
    expect(isFreeOf({ event_type_title: 'Paid registration' })).toBe(false)
    expect(isFreeOf({ event_type_title: 'External registration' })).toBeUndefined()
    expect(isFreeOf({})).toBeUndefined()
  })
})

describe('ticketsOf', () => {
  it('treats a zero-price ticket as no price and keeps the sale window', () => {
    const { price, tickets } = ticketsOf(MEETUP_DETAIL)
    expect(price).toBeNull()
    expect(tickets?.available).toBe(true)
    expect(tickets?.startDate).toBe('2026-11-01T10:00:00-03:00')
    expect(tickets?.endDate).toBe('2026-12-10T19:00:00-03:00')
    expect(tickets?.price).toBeNull()
    expect(tickets?.url).toBe(MEETUP_DETAIL.url)
  })

  it('takes the cheapest published price and its currency', () => {
    const { price } = ticketsOf(OLD_DETAIL)
    expect(price).toEqual({ from: 30, currency: 'BRL' })
  })

  it('keeps the external seller link even when the platform publishes no ticket', () => {
    expect(ticketsOf(DEVFEST_DETAIL).tickets?.url).toBe('https://sympla.com.br/devfest-brasilia-2026')
    // No ticket record on the page: the external seller owns availability, so
    // the adapter states nothing about it.
    expect(ticketsOf(DEVFEST_DETAIL).tickets?.available).toBeUndefined()
    expect(ticketsOf({ ...DEVFEST_DETAIL, tickets: [{ title: 'Entrada', price: 80, currency: 'BRL', available: 3 }] })
      .price).toEqual({ from: 80, currency: 'BRL' })
  })

  it('reports no ticket block when the record publishes none', () => {
    expect(ticketsOf({})).toEqual({ price: null, tickets: null })
  })
})

describe('parseChapterPage', () => {
  it('reads results[] and whether the provider announces another page', () => {
    expect(parseChapterPage({ results: [MEETUP], links: { next: null } }))
      .toEqual({ rows: [MEETUP], hasNext: false })
    expect(parseChapterPage({ results: [], links: { next: 'https://gdg.community.dev/api/event/?page=2' } }))
      .toEqual({ rows: [], hasNext: true })
  })

  it('reports a shape it cannot read', () => {
    expect(parseChapterPage({ rows: [] })).toBeNull()
    expect(parseChapterPage('erro')).toBeNull()
    expect(parseChapterPage(null)).toBeNull()
  })
})

describe('isUpcoming', () => {
  it('keeps an event that ends today or later', () => {
    expect(isUpcoming(MEETUP, TODAY)).toBe(true)
    expect(isUpcoming({ ...MEETUP, start_date: '2026-12-01T19:00:00-03:00', end_date: '2026-12-02T22:00:00-03:00' }, TODAY)).toBe(true)
    expect(isUpcoming({ ...MEETUP, start_date: '2026-12-01T19:00:00-03:00', end_date: '2026-12-01T22:00:00-03:00' }, TODAY)).toBe(false)
    expect(isUpcoming(OLD_MEETUP, TODAY)).toBe(false)
  })
})

describe('toGdgCandidate', () => {
  it('builds a candidate that passes the strict schema', () => {
    const parsed = toGdgCandidate(MEETUP, { fetchedAt: FETCHED_AT, detail: MEETUP_DETAIL })
    expect(parsed.kind).toBe('candidate')
    if (parsed.kind !== 'candidate') throw new Error('expected a candidate')
    const { candidate } = parsed

    expect(candidate.externalId).toBe('encontro-de-dezembro-confianca-em-ia')
    expect(candidate.startDate).toBe('2026-12-10T19:15:00-03:00')
    expect(candidate.endDate).toBe('2026-12-10T21:15:00-03:00')
    expect(candidate.timezone).toBe('America/Sao_Paulo')
    expect(candidate.status).toBe('confirmed')
    expect(candidate.format).toBe('in-person')
    expect(candidate.city).toBe('São Paulo')
    expect(candidate.state).toBe('SP')
    expect(candidate.country).toBe('BR')
    expect(candidate.venue).toBe('Moinho - Sala 1, quinto andar')
    expect(candidate.isFree).toBe(true)
    expect(candidate.price).toBeNull()
    expect(candidate.image?.src).toContain('banner-meetup')
    expect(candidate.links[0]?.url).toBe(MEETUP.url)
    expect(candidate.sources[0]?.provider).toBe('gdg.community.dev')
    expect(candidate.signals).toContain('Tech Talk / Meetup')

    const frontmatter = buildFrontmatterInput(candidate, {
      slug: 'encontro-de-dezembro-confianca-em-ia',
      verifiedAt: FETCHED_AT,
    })
    const checked = eventFrontmatterStrictSchema.safeParse(frontmatter)
    expect(checked.success, JSON.stringify(checked.error?.issues)).toBe(true)
  })

  it('takes the city from the chapter and says when the venue sits elsewhere', () => {
    const parsed = toGdgCandidate(MEETUP, { fetchedAt: FETCHED_AT, detail: MEETUP_DETAIL })
    if (parsed.kind !== 'candidate') throw new Error('expected a candidate')
    expect(parsed.candidate.city).toBe('São Paulo')
    expect(parsed.candidate.notes?.join(' ')).toContain('Juiz de Fora')
  })

  it('keeps the DevFest as in-person with the chapter UF', () => {
    const parsed = toGdgCandidate(DEVFEST, { fetchedAt: FETCHED_AT, detail: DEVFEST_DETAIL })
    if (parsed.kind !== 'candidate') throw new Error('expected a candidate')
    expect(parsed.candidate.format).toBe('in-person')
    expect(parsed.candidate.city).toBe('Brasília')
    expect(parsed.candidate.state).toBe('DF')
    expect(parsed.candidate.isFree).toBeUndefined()
    expect(parsed.candidate.tickets?.url).toBe('https://sympla.com.br/devfest-brasilia-2026')
  })

  it('marks the online workshop online and keeps its city from the chapter', () => {
    const parsed = toGdgCandidate(ONLINE_WORKSHOP, { fetchedAt: FETCHED_AT, detail: ONLINE_DETAIL })
    if (parsed.kind !== 'candidate') throw new Error('expected a candidate')
    expect(parsed.candidate.format).toBe('online')
    expect(parsed.candidate.city).toBe('Blumenau')
    expect(parsed.candidate.venue).toBeNull()
  })

  it('leaves a city the chapter never published null, with a note', () => {
    const parsed = toGdgCandidate(ONLINE_WORKSHOP, {
      fetchedAt: FETCHED_AT,
      detail: { ...ONLINE_DETAIL, chapter: { ...BLUMENAU, city: null }, venue_city: 'Santos' },
    })
    if (parsed.kind !== 'candidate') throw new Error('expected a candidate')
    expect(parsed.candidate.city).toBeNull()
    expect(parsed.candidate.notes?.join(' ')).toContain('sem cidade')
  })

  it('keeps dates verbatim in the event timezone', () => {
    const parsed = toGdgCandidate(OLD_MEETUP, { fetchedAt: FETCHED_AT, detail: OLD_DETAIL })
    if (parsed.kind !== 'candidate') throw new Error('expected a candidate')
    expect(parsed.candidate.startDate).toBe('2019-08-13T08:00:00-03:00')
    expect(parsed.candidate.timezone).toBe('America/Sao_Paulo')
    expect(parsed.candidate.isFree).toBe(false)
    expect(parsed.candidate.price).toEqual({ from: 30, currency: 'BRL' })
  })

  it('drops a row without a name or without a URL', () => {
    expect(toGdgCandidate({ id: 1, url: 'https://x.test/' }, { fetchedAt: FETCHED_AT, detail: null }).kind)
      .toBe('filtered')
    expect(toGdgCandidate({ id: 1, title: 'Sem URL' }, { fetchedAt: FETCHED_AT, detail: null }).kind)
      .toBe('filtered')
  })

  it('emits an undated event as tbd instead of inventing a date', () => {
    const row = listRow({ id: 4242, title: 'DevFest em breve', start_date: null })
    const parsed = toGdgCandidate(row, { fetchedAt: FETCHED_AT, detail: null })
    if (parsed.kind !== 'candidate') throw new Error('expected a candidate')
    expect(parsed.candidate.startDate).toBeNull()
    expect(parsed.candidate.status).toBe('tbd')
    expect(parsed.candidate.notes?.join(' ')).toContain('não publicou data')
  })
})

describe('fetchGdg', () => {
  const saoPauloPage = chapterPageUrl(521)
  const brasiliaPage = chapterPageUrl(647)
  const blumenauPage = chapterPageUrl(3485)

  const routes = (): Record<string, () => Response> => ({
    [saoPauloPage]: () => jsonResponse({
      count: 3,
      links: { next: null },
      results: [HIDDEN_ROW, OLD_MEETUP, MEETUP],
    }),
    [brasiliaPage]: () => jsonResponse({ count: 1, links: { next: null }, results: [DEVFEST] }),
    [blumenauPage]: () => jsonResponse({ count: 1, links: { next: null }, results: [ONLINE_WORKSHOP] }),
    [detailUrl(137105)]: () => jsonResponse(MEETUP_DETAIL),
    [detailUrl(130119)]: () => jsonResponse(DEVFEST_DETAIL),
    [detailUrl(136524)]: () => jsonResponse(ONLINE_DETAIL),
    [detailUrl(90001)]: () => jsonResponse(OLD_DETAIL),
  })

  it('asks every curated chapter once and one detail per upcoming event', async () => {
    const { fetchImpl, seen } = fakeFetch(routes())
    const result = await fetchGdg({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })

    expect(result.source).toBe('gdg')
    // The listing has no date filter: the whole archive comes back and the
    // window is applied locally, so `includePast` changes no listing request.
    expect(result.candidates.map(candidate => candidate.externalId)).toEqual([
      'workshop-online-ferramentas-gratuitas-do-gemini',
      'devfest-brasilia-2026',
      'encontro-de-dezembro-confianca-em-ia',
    ])
    expect(result.requests).toBe(BR_CHAPTER_IDS.length + 3)
    expect(seen).toHaveLength(BR_CHAPTER_IDS.length + 3)
    expect(seen).toContain(detailUrl(137105))
    expect(seen).not.toContain(detailUrl(90001))
    expect(result.filtered).toHaveLength(0)

    const hidden = result.notes.find(note => note.includes('oculta'))
    expect(hidden).toContain('1')
    expect(result.notes.some(note => note.includes('passado(s) ignorado'))).toBe(true)
    expect(result.warnings).toHaveLength(0)
  })

  it('adds the past editions when asked, most recent first', async () => {
    const { fetchImpl } = fakeFetch(routes())
    const result = await fetchGdg({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0, includePast: true })

    expect(result.candidates.map(candidate => candidate.externalId)).toEqual([
      'workshop-online-ferramentas-gratuitas-do-gemini',
      'devfest-brasilia-2026',
      'encontro-de-dezembro-confianca-em-ia',
      'meetup-de-2019',
    ])
    expect(result.requests).toBe(BR_CHAPTER_IDS.length + 4)
  })

  it('caps the candidates and reports the cap as a warning', async () => {
    const { fetchImpl } = fakeFetch(routes())
    const result = await fetchGdg({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0, limit: 1 })
    expect(result.candidates).toHaveLength(1)
    expect(result.requests).toBe(BR_CHAPTER_IDS.length + 1)
    expect(result.warnings.some(warning => warning.message.includes('limite de 1'))).toBe(true)
  })

  it('shouts instead of pretending Brazil has no events when a chapter is closed', async () => {
    const { fetchImpl } = fakeFetch({ ...routes(), [saoPauloPage]: () => errorResponse(403) })
    const result = await fetchGdg({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })
    expect(result.warnings.some(warning => warning.code === 'partial' && warning.url === saoPauloPage)).toBe(true)
    // The other chapters still answered.
    expect(result.candidates.map(candidate => candidate.externalId)).toContain('devfest-brasilia-2026')
  })

  it('reports a shape change when the listing loses results[]', async () => {
    const { fetchImpl } = fakeFetch({ [saoPauloPage]: () => jsonResponse({ count: 3, rows: [] }) })
    const result = await fetchGdg({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })
    expect(result.candidates).toHaveLength(0)
    expect(result.warnings.some(warning => warning.code === 'shape-changed')).toBe(true)
    expect(result.warnings.some(warning => warning.code === 'zero-results')).toBe(true)
  })

  it('drops an event whose detail record cannot be read, and says so', async () => {
    const { fetchImpl } = fakeFetch({ ...routes(), [detailUrl(130119)]: () => errorResponse(500) })
    const result = await fetchGdg({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })
    expect(result.candidates.map(candidate => candidate.externalId)).not.toContain('devfest-brasilia-2026')
    expect(result.warnings.some(warning => warning.message.includes('não puderam ser lidas'))).toBe(true)
  })

  it('drops an event whose detail says its chapter is not in Brazil', async () => {
    const foreign = listRow({
      id: 55555,
      title: 'GDG Lisbon meetup',
      start_date: '2026-12-15T19:00:00+00:00',
    })
    const { fetchImpl } = fakeFetch({
      ...routes(),
      [saoPauloPage]: () => jsonResponse({ count: 2, links: { next: null }, results: [MEETUP, foreign] }),
      [detailUrl(55555)]: () => jsonResponse({
        ...MEETUP_DETAIL,
        id: 55555,
        slug: 'gdg-lisbon-meetup',
        url: foreign.url,
        start_date: foreign.start_date,
        chapter: { id: 9999, title: 'GDG Lisbon', city: 'Lisboa', state: null, country: 'PT', country_name: 'Portugal' },
      }),
    })
    const result = await fetchGdg({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })
    expect(result.candidates.map(candidate => candidate.externalId)).not.toContain('gdg-lisbon-meetup')
    expect(result.filtered.some(entry => entry.reason.includes('fora do Brasil'))).toBe(true)
    expect(result.warnings.some(warning => warning.message.includes('fora do Brasil'))).toBe(true)
  })

  it('walks a chapter that announces a second page', async () => {
    const { fetchImpl, seen } = fakeFetch({
      ...routes(),
      [chapterPageUrl(521, 1)]: () => jsonResponse({
        count: 501,
        links: { next: chapterPageUrl(521, 2) },
        results: [MEETUP],
      }),
      [chapterPageUrl(521, 2)]: () => jsonResponse({ count: 501, links: { next: null }, results: [OLD_MEETUP] }),
    })
    const result = await fetchGdg({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0, includePast: true })
    expect(seen).toContain(chapterPageUrl(521, 2))
    expect(result.candidates.map(candidate => candidate.externalId)).toContain('meetup-de-2019')
  })
})
