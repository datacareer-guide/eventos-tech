/**
 * Codecon adapter tests. Offline by construction: the fixtures below are the
 * bytes the site served on 2026-12-02 — the home page's "Próximos eventos"
 * anchors, the login page head, and the whole `self.__next_f.push([1,"…"])`
 * script of `/eventos/codecon-summit-27`. The meetup fixture keeps the site's
 * nesting and every event field verbatim and drops the `talks` array that the
 * real capture carries (it holds no field this adapter reads).
 */

import { describe, expect, it } from 'vitest'

import {
  activePrice,
  editionKind,
  fetchCodecon,
  isSignInPage,
  parseCodeconEventPage,
  parseEventSlugs,
  plainText,
  toCodeconCandidate,
} from '../scripts/ingest/adapters/codecon'

const NOW = new Date('2026-12-02T12:00:00.000Z')
const FETCHED_AT = '2026-12-02T12:00:00.000Z'
const OPTIONS = { now: NOW, throttleMs: 0, cacheTtlMs: 0 }
const ORIGIN = 'https://eventos.codecon.dev'
const HOME_URL = `${ORIGIN}/`
const AGENDA_URL = `${ORIGIN}/eventos/agenda`
const SUMMIT_URL = `${ORIGIN}/eventos/codecon-summit-27`
const MEETUP_URL = `${ORIGIN}/eventos/sao-paulo-meetup-codecon-17`

/** Verbatim from https://eventos.codecon.dev/ (the "Próximos eventos" block, svg icons elided). */
const HOME_HTML = `<h1 class="rt-Heading rt-r-size-5">Próximos eventos</h1><a class="rt-Text rt-reset rt-Link rt-r-size-2 rt-underline-auto" href="/eventos/agenda?tab=more">ver todos</a><div class="rt-Flex rt-r-fd-column rt-r-gap-5 timeline_timeline__5mJ0S undefined"><div class="rt-Flex rt-r-fd-column rt-r-gap-2 timeline_entry__lKWGq"><span class="rt-Text rt-r-size-2"><span class="rt-Text rt-r-weight-bold">8 de dez.</span> <span data-accent-color="gray" class="rt-Text">terça-feira</span></span><a class="rt-reset rt-BaseCard rt-Card rt-r-size-1 rt-variant-surface UpcomingEvents_card__Q2vTD" href="/eventos/sao-paulo-meetup-codecon-17"><div class="rt-Flex"><span data-accent-color="gray" class="rt-Text rt-r-size-2">19:00</span><span class="rt-Text rt-r-size-3 rt-r-weight-bold">São Paulo - Meetup Codecon - #17</span><span data-accent-color="gray" class="rt-Text rt-r-size-2">Oracle</span></div></a></div><div class="rt-Flex rt-r-fd-column rt-r-gap-2 timeline_entry__lKWGq"><span class="rt-Text rt-r-size-2">9 de dez. quarta-feira</span><a class="rt-reset rt-BaseCard rt-Card UpcomingEvents_card__Q2vTD" href="/eventos/belo-horizonte-meetup-codecon-5"><span class="rt-Text rt-r-size-3 rt-r-weight-bold">Belo Horizonte - Meetup Codecon - #5</span><span class="rt-Text rt-r-size-2">Impact Hub Belo Horizonte</span></a></div><div class="rt-Flex rt-r-fd-column rt-r-gap-2 timeline_entry__lKWGq"><span class="rt-Text rt-r-size-2">10 de dez. quinta-feira</span><a class="rt-reset rt-BaseCard rt-Card UpcomingEvents_card__Q2vTD" href="/eventos/joinville-meetup-codecon-29"><span class="rt-Text rt-r-size-3 rt-r-weight-bold">Joinville - Meetup Codecon - #29</span><span class="rt-Text rt-r-size-2">XYZ Coworking</span></a></div><div class="rt-Flex rt-r-fd-column rt-r-gap-2 timeline_entry__lKWGq"><span class="rt-Text rt-r-size-2">23 e 24 de jul. de 2027</span><a class="rt-reset rt-BaseCard rt-Card UpcomingEvents_card__Q2vTD" href="/eventos/codecon-summit-27"><span class="rt-Text rt-r-size-3 rt-r-weight-bold">Codecon Summit 27</span><span class="rt-Text rt-r-size-2">Expotrade Convention Center</span></a></div></div>`

/** Verbatim head of the page `/eventos/agenda` answers after its 307 to /sign-in. */
const LOGIN_HTML = '<!DOCTYPE html><html lang="pt-BR"><head><meta charSet="utf-8"/><title data-next-head="">Codecon - Login</title><meta property="og:title" content="Codecon - Login" data-next-head=""/><meta property="og:url" content="https://app.codecon.dev/sign-in/[[...index]]" data-next-head=""/></head><body></body></html>'

/** Verbatim `self.__next_f.push` call of /eventos/codecon-summit-27, script tag included. */
const SUMMIT_SCRIPT = String.raw`<script>self.__next_f.push([1,"5:[\"$\",\"$L12\",null,{\"meta\":{\"title\":\"Codecon Summit 27 - Codecon\",\"image\":\"https://res.cloudinary.com/dmslsrxjq/image/upload/v1786388391/codecon-events/events/lj74dn5ldwljhszv1ucx.png\"},\"children\":[\"$\",\"$L19\",null,{\"event\":{\"id\":169,\"name\":\"Codecon Summit 27\",\"description\":\"\u003cp\u003eA Codecon Summit é um festival que reunirá inovação, tecnologia, código e diversão. O evento conta com conteúdos direcionados à carreira de pessoas desenvolvedoras, tanto para quem está começando na área, quanto para quem já está no mercado ou com a carreira estabilizada.\u003c/p\u003e\",\"slug\":\"codecon-summit-27\",\"image\":\"https://res.cloudinary.com/dmslsrxjq/image/upload/v1786388391/codecon-events/events/lj74dn5ldwljhszv1ucx.png\",\"startDate\":\"2027-07-23T12:00:00.000Z\",\"endDate\":\"2027-07-24T22:00:00.000Z\",\"location\":\"Expotrade Convention Center\",\"address\":\"Rod. Dep. João Leopoldo Jacomel, 10454 - Vila Amelia\",\"city\":\"Pinhais\",\"state\":\"PR\",\"ticketSystemUrl\":null,\"datoId\":null,\"totalAttendees\":110,\"meetupToken\":null,\"hasEven3Integration\":false,\"isOnline\":false,\"onlineUrl\":null,\"showMediaGallery\":false,\"showSchedule\":true,\"showFaq\":true,\"showStore\":false,\"foodInfo\":null,\"codeconProDiscount\":0,\"codeconProDiscountType\":\"PERCENTAGE\",\"showProCombo\":false,\"proComboPrice\":0,\"facebookPixelId\":\"2427489167784360\",\"isPaid\":true},\"talks\":[],\"isAttending\":false,\"likesData\":{},\"attendeeUuid\":null,\"attendeeTicketInfo\":\"$undefined\",\"certificateCode\":null,\"faqs\":[],\"hasTicketing\":true,\"ticketTypes\":[{\"id\":98,\"name\":\"Passaporte\",\"description\":\"Acesso aos dois dias do evento.\",\"minQuantity\":1,\"maxQuantity\":30,\"isActive\":true,\"isFeatured\":false,\"hiddenInCorporate\":false,\"proFrozenPrice\":\"$undefined\",\"batches\":[{\"id\":107,\"name\":\"Pré-lote\",\"description\":null,\"price\":30900,\"quantity\":400,\"soldCount\":12,\"reservedCount\":0,\"startDate\":\"2026-08-17T02:59:59.999Z\",\"endDate\":\"2026-12-19T02:59:59.999Z\",\"isActive\":true},{\"id\":109,\"name\":\"Zero day pass\",\"description\":null,\"price\":21900,\"quantity\":200,\"soldCount\":98,\"reservedCount\":0,\"startDate\":\"2026-08-15T03:00:00.000Z\",\"endDate\":\"2026-08-17T02:59:59.999Z\",\"isActive\":true},{\"id\":108,\"name\":\"1º Lote\",\"description\":null,\"price\":35900,\"quantity\":400,\"soldCount\":0,\"reservedCount\":0,\"startDate\":\"2026-12-19T02:59:59.999Z\",\"endDate\":\"2027-02-19T02:59:59.999Z\",\"isActive\":true},{\"id\":110,\"name\":\"2º Lote\",\"description\":null,\"price\":40900,\"quantity\":400,\"soldCount\":0,\"reservedCount\":0,\"startDate\":\"2027-02-19T02:59:59.999Z\",\"endDate\":\"2027-04-16T02:59:59.999Z\",\"isActive\":true},{\"id\":111,\"name\":\"3º Lote\",\"description\":null,\"price\":45900,\"quantity\":400,\"soldCount\":0,\"reservedCount\":0,\"startDate\":\"2027-04-16T02:59:59.999Z\",\"endDate\":\"2027-06-16T02:59:59.999Z\",\"isActive\":true},{\"id\":123,\"name\":\"4º Lote\",\"description\":null,\"price\":50900,\"quantity\":400,\"soldCount\":0,\"reservedCount\":0,\"startDate\":\"2027-06-16T02:59:59.999Z\",\"endDate\":\"2027-07-25T02:59:59.999Z\",\"isActive\":true}]}],\"remainingCapacity\":null,\"showMediaGallery\":false,\"mayor\":null,\"organizers\":[],\"referralNotice\":null}]}]\n"])</script>`

/** `/eventos/codecon-summit-27`, trimmed to the RSC script the parser reads. */
const SUMMIT_HTML = `<!DOCTYPE html><html lang="pt-BR"><head><title>Codecon Summit 27 - Codecon</title></head><body><div id="__next"></div>${SUMMIT_SCRIPT}</body></html>`

/** The `event` fields of /eventos/sao-paulo-meetup-codecon-17, verbatim. */
const MEETUP_EVENT = {
  id: 191,
  name: 'São Paulo - Meetup Codecon - #17',
  description: null,
  slug: 'sao-paulo-meetup-codecon-17',
  image: 'https://res.cloudinary.com/dmslsrxjq/image/upload/v1795460641/codecon-events/events/v4dhydde8jzll0inyltu.jpg',
  startDate: '2026-12-08T22:00:00.000Z',
  endDate: '2026-12-09T00:30:00.000Z',
  location: 'Oracle',
  address: 'Rua Dr. José Áureo Bustamante, 455 - Chácara Santo Antônio (Zona Sul)',
  city: 'São Paulo',
  state: 'SP',
  isOnline: false,
  onlineUrl: null,
  isPaid: false,
}

/** Wraps a flight string the way the site does: one `self.__next_f.push([1,"…"])`. */
function pageWithFlight(flight: string): string {
  return `<!DOCTYPE html><html lang="pt-BR"><head><title>Codecon</title></head><body><script>self.__next_f.push([1,${JSON.stringify(flight)}])</script></body></html>`
}

const MEETUP_HTML = pageWithFlight(
  `5:["$","$L12",null,{"meta":{"title":"São Paulo - Meetup Codecon - #17 - Codecon"}},"children":["$","$L19",null,{"event":${JSON.stringify(MEETUP_EVENT)},"talks":[],"hasTicketing":false}]}]`,
)

function responding(body: string, status = 200): typeof fetch {
  return async () => ({ ok: status >= 200 && status < 300, status, text: async () => body } as Response)
}

/** Routes each URL to a canned body; anything unlisted answers 404. */
function routedFetch(routes: Record<string, { body: string, status?: number }>): typeof fetch {
  return async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const route = routes[url]
    if (!route) return { ok: false, status: 404, text: async () => 'not found' } as Response
    const status = route.status ?? 200
    return { ok: status >= 200 && status < 300, status, text: async () => route.body } as Response
  }
}

describe('parseEventSlugs', () => {
  it('reads the home page anchors in page order and drops the agenda route', () => {
    expect(parseEventSlugs(HOME_HTML)).toEqual([
      'sao-paulo-meetup-codecon-17',
      'belo-horizonte-meetup-codecon-5',
      'joinville-meetup-codecon-29',
      'codecon-summit-27',
    ])
  })

  it('keeps one entry per page when the carousel repeats a link', () => {
    const html = '<a href="/eventos/codecon-summit-27">a</a><a href="/eventos/codecon-summit-27">b</a>'
    expect(parseEventSlugs(html)).toEqual(['codecon-summit-27'])
  })

  it('returns nothing for a listing without event anchors', () => {
    expect(parseEventSlugs(LOGIN_HTML)).toEqual([])
  })
})

describe('isSignInPage', () => {
  it('recognises the login page the gated routes answer with', () => {
    expect(isSignInPage(LOGIN_HTML)).toBe(true)
  })

  it('does not mistake a public page for the wall', () => {
    expect(isSignInPage(HOME_HTML)).toBe(false)
    expect(isSignInPage(SUMMIT_HTML)).toBe(false)
  })
})

describe('parseCodeconEventPage', () => {
  it('decodes the RSC payload into the event document', () => {
    const event = parseCodeconEventPage(SUMMIT_HTML)
    expect(event).not.toBeNull()
    expect(event?.id).toBe(169)
    expect(event?.name).toBe('Codecon Summit 27')
    expect(event?.slug).toBe('codecon-summit-27')
    expect(event?.startDate).toBe('2027-07-23T12:00:00.000Z')
    expect(event?.endDate).toBe('2027-07-24T22:00:00.000Z')
    expect(event?.location).toBe('Expotrade Convention Center')
    expect(event?.city).toBe('Pinhais')
    expect(event?.state).toBe('PR')
    expect(event?.isPaid).toBe(true)
    expect(event?.ticketTypes?.[0]?.batches?.[0]?.price).toBe(30900)
  })

  it('reads a page whose event has no description and no ticketing', () => {
    const event = parseCodeconEventPage(MEETUP_HTML)
    expect(event?.name).toBe('São Paulo - Meetup Codecon - #17')
    expect(event?.isPaid).toBe(false)
    expect(event?.description).toBeNull()
  })

  it('returns null when the markup no longer carries the payload', () => {
    expect(parseCodeconEventPage('<html><body>nada</body></html>')).toBeNull()
  })
})

describe('plainText', () => {
  it('strips the HTML description for category signals', () => {
    expect(plainText('<p>A Codecon Summit é um festival</p>')).toBe('A Codecon Summit é um festival')
    expect(plainText(null)).toBe('')
  })
})

describe('activePrice', () => {
  const event = parseCodeconEventPage(SUMMIT_HTML)!

  it('takes the cheapest batch open at the moment of the read', () => {
    // 2026-12-02 falls inside "Pré-lote" (2026-08-17 -> 2026-12-19).
    expect(activePrice(event, NOW)).toEqual({ from: 309, currency: 'BRL', note: 'Pré-lote' })
  })

  it('moves to the batch that is open later in the cycle', () => {
    expect(activePrice(event, new Date('2027-07-01T12:00:00.000Z'))).toEqual({
      from: 509,
      currency: 'BRL',
      note: '4º Lote',
    })
  })

  it('does not resurrect a closed batch once the cycle is over', () => {
    expect(activePrice(event, new Date('2028-01-01T00:00:00.000Z'))).toBeNull()
  })

  it('has no price for a free edition', () => {
    expect(activePrice(parseCodeconEventPage(MEETUP_HTML)!, NOW)).toBeNull()
  })
})

describe('editionKind', () => {
  it('separates the summit from the city meetups', () => {
    expect(editionKind('codecon-summit-27', 'Codecon Summit 27')).toBe('summit')
    expect(editionKind('sao-paulo-meetup-codecon-17', 'São Paulo - Meetup Codecon - #17')).toBe('meetup')
    expect(editionKind('codecon-select', 'Codecon Select Experience')).toBe('unknown')
  })
})

describe('toCodeconCandidate', () => {
  const summit = toCodeconCandidate(parseCodeconEventPage(SUMMIT_HTML)!, {
    fetchedAt: FETCHED_AT,
    pageUrl: SUMMIT_URL,
    now: NOW,
  })!

  it('maps a summit page to one candidate', () => {
    expect(summit).toMatchObject({
      externalId: 'codecon-summit-27',
      name: 'Codecon Summit 27',
      startDate: '2027-07-23T12:00:00.000Z',
      endDate: '2027-07-24T22:00:00.000Z',
      editionYear: 2027,
      status: 'confirmed',
      format: 'in-person',
      city: 'Pinhais',
      state: 'PR',
      country: 'BR',
      venue: 'Expotrade Convention Center',
      isFree: false,
      price: { from: 309, currency: 'BRL', note: 'Pré-lote' },
    })
  })

  it('points sourceUrl and links[0] at the event page', () => {
    expect(summit.sources).toEqual([{ provider: 'eventos.codecon.dev', url: SUMMIT_URL, fetchedAt: FETCHED_AT }])
    expect(summit.links?.[0]).toEqual({ title: 'Página do evento na Codecon', url: SUMMIT_URL })
    expect(summit.image).toMatchObject({ src: expect.stringContaining('cloudinary.com'), credit: SUMMIT_URL })
  })

  it('leaves the categories to normalize.ts but keeps the kind as a signal', () => {
    expect(summit.categories).toEqual([])
    expect(summit.signals).toEqual(expect.arrayContaining(['summit']))
    expect(summit.signals?.[1]).toContain('festival')
  })

  it('marks a free meetup and keeps no price', () => {
    const meetup = toCodeconCandidate(parseCodeconEventPage(MEETUP_HTML)!, {
      fetchedAt: FETCHED_AT,
      pageUrl: MEETUP_URL,
      now: NOW,
    })!
    expect(meetup.isFree).toBe(true)
    expect(meetup.price).toBeNull()
    expect(meetup.venue).toBe('Oracle')
    expect(meetup.city).toBe('São Paulo')
  })

  it('refuses a payload with no name or slug instead of emitting an unnamed event', () => {
    expect(toCodeconCandidate({ id: 7 }, { fetchedAt: FETCHED_AT, pageUrl: MEETUP_URL, now: NOW })).toBeNull()
  })

  it('drops an edgeless event to tbd rather than inventing a date', () => {
    const dateless = toCodeconCandidate(
      { name: 'Codecon Summit 28', slug: 'codecon-summit-28', city: 'Pinhais' },
      { fetchedAt: FETCHED_AT, pageUrl: `${ORIGIN}/eventos/codecon-summit-28`, now: NOW },
    )!
    expect(dateless.startDate).toBeNull()
    expect(dateless.status).toBe('tbd')
    expect(dateless.notes).toContain('a fonte não publicou data para esta edição; entra como tbd')
  })
})

describe('fetchCodecon', () => {
  it('walks the public home page, reports the gated agenda and skips a dead page', async () => {
    const result = await fetchCodecon({
      ...OPTIONS,
      includePast: true,
      fetchImpl: routedFetch({
        [HOME_URL]: { body: HOME_HTML },
        [AGENDA_URL]: { body: LOGIN_HTML },
        [SUMMIT_URL]: { body: SUMMIT_HTML },
        [MEETUP_URL]: { body: MEETUP_HTML },
      }),
    })

    expect(result.source).toBe('codecon')
    expect(result.candidates.map(candidate => candidate.externalId).sort()).toEqual([
      'codecon-summit-27',
      'sao-paulo-meetup-codecon-17',
    ])
    // home + agenda + four event pages; the two missing pages 404 and are warned.
    expect(result.requests).toBe(6)
    expect(result.warnings.map(warning => warning.code)).toContain('needs-curation')
    expect(result.warnings.filter(warning => warning.code === 'partial')).toHaveLength(2)
    expect(result.notes?.join(' ')).toContain('includePast não acrescenta requisições')
  })

  it('reports a gate instead of an empty success when nothing is public', async () => {
    const result = await fetchCodecon({
      ...OPTIONS,
      fetchImpl: routedFetch({ [HOME_URL]: { body: LOGIN_HTML }, [AGENDA_URL]: { body: LOGIN_HTML } }),
    })

    expect(result.candidates).toEqual([])
    expect(result.warnings.map(warning => warning.code)).toEqual(['needs-curation', 'needs-curation'])
    expect(result.warnings.some(warning => warning.code === 'shape-changed')).toBe(false)
  })

  it('alarms when a page answers but the payload is gone', async () => {
    const result = await fetchCodecon({
      ...OPTIONS,
      fetchImpl: routedFetch({
        [HOME_URL]: { body: '<a href="/eventos/codecon-summit-27">x</a>' },
        [AGENDA_URL]: { body: LOGIN_HTML },
        [SUMMIT_URL]: { body: '<html><body>novo layout</body></html>' },
      }),
    })

    expect(result.candidates).toEqual([])
    expect(result.warnings.map(warning => warning.code)).toContain('shape-changed')
    expect(result.warnings.map(warning => warning.code)).toContain('zero-results')
  })

  it('never throws when the home page refuses', async () => {
    const result = await fetchCodecon({
      ...OPTIONS,
      fetchImpl: responding('boom', 503),
    })

    expect(result.candidates).toEqual([])
    expect(result.warnings.map(warning => warning.code)).toContain('blocked')
    expect(result.warnings.map(warning => warning.code)).not.toContain('shape-changed')
  })
})
