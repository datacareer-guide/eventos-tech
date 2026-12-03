/**
 * Sympla adapter tests. Offline by construction: every case injects a fake
 * `fetch` that answers from fixtures below, the clock is pinned, and throttling
 * and the response cache are off. A live call here would make the suite depend on
 * sympla.com.br answering 200, which is exactly what the adapter's own warnings
 * are for.
 */

import { describe, expect, it } from 'vitest'

import {
  fetchSympla,
  hasSymplaTechSignal,
  parseCardLocation,
  parseListingCards,
  parseNextData,
  recordFromCard,
  toSymplaCandidate,
  toSymplaRecord,
} from '../scripts/ingest/adapters/sympla'

const NOW = new Date('2026-12-02T12:00:00.000Z')
const FETCHED_AT = '2026-12-02T12:00:00.000Z'

/** Minimal Response stand-in; the adapter only reads `ok`, `status`, `text`. */
function response(body: string, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => body,
    json: async () => JSON.parse(body) as unknown,
  } as Response
}

function card(input: {
  id: string
  slug: string
  name: string
  location: string
  image?: string
}): string {
  const image = input.image ?? `https://images.sympla.com.br/${input.id}-xs.png`
  return `<div><a href="https://www.sympla.com.br/evento/${input.slug}/${input.id}?mp_rloc=Tecnologia&amp;mp_rtil=Todos+os+eventos" class="sympla-card pn67h10 pn67h12" data-bannerid="${input.id}" data-name="${input.name}" data-position="1" data-creative=".matriz-collection-tecnologia" id="${input.id}"><div class="pn67h13"><img class="pn67h1c" src="${image}" alt="Imagem do evento ${input.name}" loading="lazy"/></div><div class="pn67h18"><h3 class="pn67h1f">${input.name}</h3><p class="pn67h1h">${input.location}</p><div class="qtfy410"><div class="qtfy415">18 de Mar a 19 de Mar</div></div></div></a></div>`
}

function listing(cards: string[]): string {
  return `<html><body><div class="ig8y7h0" data-testid="search-eventlist-container">${cards.join('')}</div></body></html>`
}

const TROPICAL_CARD = card({
  id: '3609103',
  slug: 'tropical-on-rails-2027',
  name: 'Tropical on Rails 2027',
  location: 'São Paulo, SP',
})

const JAZZ_CARD = card({
  id: '3599999',
  slug: 'triplo-jazz-2027',
  name: 'Triplo Jazz 2027 | 14ª Edição',
  location: 'São Paulo, SP',
})

const DEVFEST_CARD = card({
  id: '3523450',
  slug: 'devfest-sao-jose-dos-campos-2026',
  name: 'DevFest São José dos Campos 2026',
  location: 'São José dos Campos, SP',
})

const TROPICAL_EVENT = {
  id: 3609103,
  name: 'Tropical on Rails 2027',
  slug: 'tropical-on-rails-2027',
  newUrl: 'https://www.sympla.com.br/evento/tropical-on-rails-2027/3609103',
  startDate: '2027-03-18 08:00:00',
  startDateMultiFormat: {
    ptBR: '18/03/2027 08:00:00',
    default: '2027-03-18 08:00:00',
    ISO8601: '2027-03-18T08:00:00-03:00',
  },
  endDateMultiFormat: { ISO8601: '2027-03-19T19:30:00-03:00' },
  onlineInfo: null,
  cancelled: false,
  published: true,
  visible: true,
  images: {
    logoUrl: 'https://images.sympla.com.br/6ae16fb927d02.png',
    logoLarge: 'https://images.sympla.com.br/6ae16fb927d02-lg.png',
  },
  eventsAddress: {
    name: 'Auditório Hotel Pullman - Vila Olímpia',
    address: 'Rua Olimpíadas',
    addressNum: '205',
    neighborhood: 'Vila Olímpia',
    city: 'São Paulo',
    state: 'SP',
    zipCode: '04551-000',
    country: 'BRASIL',
  },
  eventsCategory: { name: 'informatica-tecnologia-e-programacao' },
  eventsHost: { name: 'Tropical on Rails', organizerId: 14130704, organizerPageSlug: null },
}

const DEVFEST_EVENT = {
  ...TROPICAL_EVENT,
  id: 3523450,
  name: 'DevFest São José dos Campos 2026',
  slug: 'devfest-sao-jose-dos-campos-2026',
  newUrl: 'https://www.sympla.com.br/evento/devfest-sao-jose-dos-campos-2026/3523450',
  eventsAddress: {
    ...TROPICAL_EVENT.eventsAddress,
    name: 'Teatro Municipal de São José dos Campos',
    city: 'São José dos Campos',
  },
}

function detailPage(event: unknown): string {
  const payload = {
    props: { pageProps: { hydrationData: { eventHydration: { event } } } },
    page: '/evento/[slug]/[id]',
    query: {},
  }
  return `<html><head><title>evento</title></head><body><div id="__next"></div><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(payload)}</script></body></html>`
}

const OPTIONS = { now: NOW, throttleMs: 0, cacheTtlMs: 0 } as const

function isListing(url: string): boolean {
  return url.includes('/eventos/')
}

/** Routes by URL shape: listing pages answer `listingHtml`, event pages `detailHtml`. */
function routedFetch(route: (url: string) => Response): typeof fetch {
  return (async (input: string | URL | Request) => route(String(input))) as unknown as typeof fetch
}

describe('sympla listing parser', () => {
  it('reads id, name, city, UF and image from the card attributes', () => {
    const cards = parseListingCards(listing([TROPICAL_CARD, DEVFEST_CARD]))
    expect(cards).toHaveLength(2)

    const [first, second] = cards
    expect(first?.id).toBe('3609103')
    expect(first?.slug).toBe('tropical-on-rails-2027')
    expect(first?.name).toBe('Tropical on Rails 2027')
    // The tracking query string is dropped and the numeric id is kept.
    expect(first?.url).toBe('https://www.sympla.com.br/evento/tropical-on-rails-2027/3609103')
    expect(first?.city).toBe('São Paulo')
    expect(first?.state).toBe('SP')
    expect(first?.image).toBe('https://images.sympla.com.br/3609103-xs.png')
    expect(second?.city).toBe('São José dos Campos')
  })

  it('returns no cards for a page that no longer carries the card markup', () => {
    expect(parseListingCards('<html><body><div class="qtfy415">nada</div></body></html>')).toEqual([])
  })

  it('ignores anchors that are not event cards', () => {
    const html = `<a href="https://www.sympla.com.br/eventos/tecnologia?page=2" class="pager">2</a>`
    expect(parseListingCards(html)).toEqual([])
  })

  it('maps a card location to city and UF, and "Online" to an online card', () => {
    expect(parseCardLocation('São Paulo, SP')).toEqual({ city: 'São Paulo', state: 'SP', online: false })
    expect(parseCardLocation('Online')).toEqual({ city: null, state: null, online: true })
    expect(parseCardLocation(null)).toEqual({ city: null, state: null, online: false })
  })

  it('keeps a GDG brand name that the shared keyword list misses', () => {
    expect(hasSymplaTechSignal('DevFest São José dos Campos 2026')).toBe(true)
    expect(hasSymplaTechSignal('PyLadies São Paulo apresenta: Wokshop: Automatizando tarefas com Python')).toBe(true)
    expect(hasSymplaTechSignal('Triplo Jazz 2027| 14ª Edição')).toBe(false)
    expect(hasSymplaTechSignal('CRAB - OFICINA DE BISCUIT - 08/12/2026 - 09:00h')).toBe(false)
  })
})

describe('sympla detail payload', () => {
  it('extracts the __NEXT_DATA__ blob and nothing when the page has none', () => {
    const payload = parseNextData(detailPage(TROPICAL_EVENT))
    expect(payload).not.toBeNull()
    expect(parseNextData('<html><body><div id="__next"></div></body></html>')).toBeNull()
    expect(parseNextData('<script id="__NEXT_DATA__" type="application/json">{not json</script>')).toBeNull()
  })

  it('maps the blob to ISO dates with offset, address, image and category', () => {
    const record = toSymplaRecord(parseNextData(detailPage(TROPICAL_EVENT)))
    expect(record).not.toBeNull()
    if (!record) return

    expect(record.id).toBe('3609103')
    expect(record.startDate).toBe('2027-03-18T08:00:00-03:00')
    expect(record.endDate).toBe('2027-03-19T19:30:00-03:00')
    expect(record.city).toBe('São Paulo')
    expect(record.state).toBe('SP')
    expect(record.country).toBe('BRASIL')
    expect(record.venue).toBe('Auditório Hotel Pullman - Vila Olímpia')
    expect(record.image).toBe('https://images.sympla.com.br/6ae16fb927d02-lg.png')
    expect(record.category).toBe('informatica-tecnologia-e-programacao')
    expect(record.organizer).toBe('Tropical on Rails')
    expect(record.online).toBe(false)
    expect(record.hasBlob).toBe(true)
  })

  it('returns null instead of throwing when the blob changes shape', () => {
    expect(toSymplaRecord(null)).toBeNull()
    expect(toSymplaRecord({ props: { pageProps: {} } })).toBeNull()
    expect(toSymplaRecord({ props: { pageProps: { hydrationData: { eventHydration: {} } } } })).toBeNull()
  })

  it('leaves the date absent when only the offset-less field survives', () => {
    const record = toSymplaRecord(parseNextData(detailPage({ ...TROPICAL_EVENT, startDateMultiFormat: null })))
    expect(record?.startDate).toBeNull()
  })

  it('builds an offline candidate with provenance, no price and no timezone guess', () => {
    const record = toSymplaRecord(parseNextData(detailPage(TROPICAL_EVENT)))
    if (!record) throw new Error('expected a record')

    const candidate = toSymplaCandidate(record, {
      fetchedAt: FETCHED_AT,
      listingUrl: 'https://www.sympla.com.br/eventos/sao-paulo-sp/tecnologia?page=1&sort=date',
    })

    expect(candidate.externalId).toBe('3609103')
    expect(candidate.name).toBe('Tropical on Rails 2027')
    expect(candidate.startDate).toBe('2027-03-18T08:00:00-03:00')
    expect(candidate.status).toBe('confirmed')
    expect(candidate.format).toBe('in-person')
    expect(candidate.city).toBe('São Paulo')
    expect(candidate.state).toBe('SP')
    expect(candidate.country).toBe('BR')
    expect(candidate.venue).toBe('Auditório Hotel Pullman - Vila Olímpia')
    expect(candidate.timezone).toBeUndefined()
    // Sympla never publishes either of these on the public page.
    expect(candidate.isFree).toBeUndefined()
    expect(candidate.price).toBeUndefined()
    expect(candidate.c4p).toBeUndefined()
    expect(candidate.tickets?.url).toBe(TROPICAL_EVENT.newUrl)
    expect(candidate.categories).toEqual(['informatica-tecnologia-e-programacao'])
    expect(candidate.image?.src).toBe('https://images.sympla.com.br/6ae16fb927d02-lg.png')
    expect(candidate.image?.credit).toBe(TROPICAL_EVENT.newUrl)

    expect(candidate.sources.map(source => source.url)).toEqual([
      'https://www.sympla.com.br/eventos/sao-paulo-sp/tecnologia?page=1&sort=date',
      TROPICAL_EVENT.newUrl,
    ])
    expect(candidate.sources.every(source => source.fetchedAt === FETCHED_AT)).toBe(true)
    expect(candidate.sources.every(source => source.provider === 'sympla.com.br')).toBe(true)
    expect(candidate.notes?.join(' ')).toContain('preço')
  })

  it('drops city and venue when the page publishes an onlineInfo block', () => {
    const record = toSymplaRecord(parseNextData(detailPage({
      ...TROPICAL_EVENT,
      onlineInfo: { url: 'https://stream.example.test/tropical' },
      eventsAddress: { ...TROPICAL_EVENT.eventsAddress, city: null },
    })))
    if (!record) throw new Error('expected a record')

    const candidate = toSymplaCandidate(record, { fetchedAt: FETCHED_AT })
    expect(candidate.format).toBe('online')
    expect(candidate.city).toBeNull()
    expect(candidate.venue).toBeNull()
    expect(candidate.notes?.join(' ')).toContain('onlineInfo')
  })

  it('degrades a card without a readable page to an unknown date and tbd', () => {
    const [first] = parseListingCards(listing([TROPICAL_CARD]))
    const record = recordFromCard(first as NonNullable<typeof first>)
    const candidate = toSymplaCandidate(record, { fetchedAt: FETCHED_AT })

    expect(candidate.startDate).toBeNull()
    expect(candidate.status).toBe('tbd')
    expect(candidate.city).toBe('São Paulo')
    expect(candidate.notes?.join(' ')).toContain('__NEXT_DATA__')
  })
})

describe('fetchSympla', () => {
  it('walks both listing pairs, keeps the tech row and drops the concert', async () => {
    const requested: string[] = []
    const fetchImpl = routedFetch((url) => {
      requested.push(url)
      if (isListing(url)) {
        if (url.includes('page=1')) return response(listing([TROPICAL_CARD, JAZZ_CARD]))
        return response(listing([]))
      }
      return response(detailPage(TROPICAL_EVENT))
    })

    const result = await fetchSympla({ ...OPTIONS, fetchImpl })

    expect(result.source).toBe('sympla')
    expect(result.fetchedAt).toBe(FETCHED_AT)
    expect(result.candidates).toHaveLength(1)
    expect(result.candidates[0]?.name).toBe('Tropical on Rails 2027')
    expect(result.filtered.map(entry => entry.name)).toContain('Triplo Jazz 2027 | 14ª Edição')
    expect(result.filtered[0]?.reason).toContain('tecnologia')
    // Two listing pages answered with cards, plus one detail page.
    expect(result.requests).toBe(5)
    expect(requested.some(url => url.includes('/eventos/sao-paulo-sp/tecnologia'))).toBe(true)
    expect(requested.some(url => url.includes('/eventos/rio-de-janeiro-rj/tecnologia'))).toBe(true)
    // No browser, no API: only the two documented routes.
    expect(requested.every(url => url.startsWith('https://www.sympla.com.br/'))).toBe(true)
    expect(result.warnings.filter(warning => warning.code === 'shape-changed')).toHaveLength(0)
  })

  it('keeps a card whose page lost __NEXT_DATA__ as tbd and says so', async () => {
    const fetchImpl = routedFetch((url) => {
      if (isListing(url)) {
        return response(url.includes('sao-paulo') && url.includes('page=1')
          ? listing([TROPICAL_CARD])
          : listing([]))
      }
      return response('<html><body><div id="__next">sem blob</div></body></html>')
    })

    const result = await fetchSympla({ ...OPTIONS, fetchImpl })

    expect(result.candidates).toHaveLength(1)
    expect(result.candidates[0]?.startDate).toBeNull()
    expect(result.candidates[0]?.status).toBe('tbd')
    expect(result.warnings.some(warning => warning.code === 'partial')).toBe(true)
  })

  it('reports shape-changed when a listing answers but parses to zero cards', async () => {
    const fetchImpl = routedFetch(() => response('<html><body><div class="qtfy415">vazio</div></body></html>'))

    const result = await fetchSympla({ ...OPTIONS, fetchImpl })

    expect(result.candidates).toHaveLength(0)
    const warnings = result.warnings.filter(warning => warning.code === 'shape-changed')
    expect(warnings).toHaveLength(2)
    expect(warnings[0]?.url).toContain('/eventos/sao-paulo-sp/tecnologia')
    expect(warnings[0]?.message).toContain('card')
  })

  it('reports shape-changed when the blob survives without the event object', async () => {
    const fetchImpl = routedFetch((url) => {
      if (isListing(url)) {
        return response(url.includes('sao-paulo') && url.includes('page=1') ? listing([TROPICAL_CARD]) : listing([]))
      }
      return response('<script id="__NEXT_DATA__" type="application/json">{"props":{"pageProps":{}}}</script>')
    })

    const result = await fetchSympla({ ...OPTIONS, fetchImpl })

    expect(result.warnings.some(warning => warning.code === 'shape-changed' && warning.url?.includes('/evento/'))).toBe(true)
    expect(result.candidates[0]?.status).toBe('tbd')
  })

  it('stops on a refused host instead of retrying every listing', async () => {
    const requested: string[] = []
    const fetchImpl = routedFetch((url) => {
      requested.push(url)
      return response('403 Forbidden', 403)
    })

    const result = await fetchSympla({ ...OPTIONS, fetchImpl })

    expect(result.candidates).toHaveLength(0)
    expect(result.warnings.every(warning => warning.code === 'blocked')).toBe(true)
    expect(result.warnings[0]?.message).toContain('403')
    expect(requested).toHaveLength(1)
  })

  it('stops after a 429 on a detail page and keeps what it already had', async () => {
    let details = 0
    const fetchImpl = routedFetch((url) => {
      if (isListing(url)) {
        return response(url.includes('sao-paulo') && url.includes('page=1')
          ? listing([TROPICAL_CARD, DEVFEST_CARD])
          : listing([]))
      }
      details += 1
      if (details === 1) return response(detailPage(TROPICAL_EVENT))
      return response('slow down', 429)
    })
    const result = await fetchSympla({ ...OPTIONS, fetchImpl })

    expect(result.candidates).toHaveLength(1)
    expect(result.warnings.some(warning => warning.code === 'blocked' && warning.message.includes('429'))).toBe(true)
  })

  it('drops an event page that resolves to a different id', async () => {
    // /evento/<any-slug>/<id> resolves by id, so a page reporting another id is
    // another event and must not inherit the card's name.
    const fetchImpl = routedFetch((url) => {
      if (isListing(url)) {
        return response(url.includes('sao-paulo') && url.includes('page=1') ? listing([TROPICAL_CARD]) : listing([]))
      }
      return response(detailPage({ ...TROPICAL_EVENT, id: 3063113, name: 'Curso de Energia Solar em Maringá' }))
    })

    const result = await fetchSympla({ ...OPTIONS, fetchImpl })

    expect(result.candidates).toHaveLength(0)
    expect(result.filtered.some(entry => entry.reason.includes('3063113'))).toBe(true)
  })

  it('drops cancelled events and keeps one copy of an id seen twice', async () => {
    const fetchImpl = routedFetch((url) => {
      if (isListing(url)) {
        // The same card in both city listings: São José dos Campos is served by
        // the São Paulo filter and duplicates are real.
        return response(url.includes('page=1') ? listing([DEVFEST_CARD]) : listing([]))
      }
      return response(detailPage({ ...DEVFEST_EVENT, cancelled: true }))
    })

    const result = await fetchSympla({ ...OPTIONS, fetchImpl })

    expect(result.candidates).toHaveLength(0)
    expect(result.filtered.some(entry => entry.reason.includes('já visto'))).toBe(true)
    expect(result.filtered.some(entry => entry.reason.includes('cancelado'))).toBe(true)
  })

  it('reports a blob that kept the event but lost the ISO date as shape-changed', async () => {
    const fetchImpl = routedFetch((url) => {
      if (isListing(url)) {
        return response(url.includes('sao-paulo') && url.includes('page=1') ? listing([TROPICAL_CARD]) : listing([]))
      }
      return response(detailPage({ ...TROPICAL_EVENT, startDateMultiFormat: null }))
    })

    const result = await fetchSympla({ ...OPTIONS, fetchImpl })

    expect(result.warnings.some(warning => warning.code === 'shape-changed' && warning.message.includes('ISO8601'))).toBe(true)
    expect(result.candidates[0]?.status).toBe('tbd')
    expect(result.candidates[0]?.startDate).toBeNull()
  })

  it('warns when an in-person blob lost its city instead of dropping it downstream', async () => {
    const fetchImpl = routedFetch((url) => {
      if (isListing(url)) {
        return response(url.includes('sao-paulo') && url.includes('page=1') ? listing([TROPICAL_CARD]) : listing([]))
      }
      return response(detailPage({ ...TROPICAL_EVENT, eventsAddress: { state: 'SP' } }))
    })

    const result = await fetchSympla({ ...OPTIONS, fetchImpl })

    expect(result.candidates).toHaveLength(1)
    expect(result.candidates[0]?.city).toBeNull()
    expect(result.warnings.some(warning => warning.code === 'partial' && warning.message.includes('cidade'))).toBe(true)
  })

  it('honours the candidate limit without inventing rows', async () => {
    let details = 0
    const fetchImpl = routedFetch((url) => {
      if (isListing(url)) {
        return response(url.includes('sao-paulo') && url.includes('page=1')
          ? listing([TROPICAL_CARD, DEVFEST_CARD])
          : listing([]))
      }
      details += 1
      return response(detailPage(TROPICAL_EVENT))
    })

    const result = await fetchSympla({ ...OPTIONS, fetchImpl, limit: 1 })

    expect(result.candidates).toHaveLength(1)
    expect(result.notes?.join(' ')).toContain('limite')
    expect(details).toBe(1)
  })
})
