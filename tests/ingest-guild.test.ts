/**
 * guild.host adapter tests. Offline by construction: a fake `fetch` serves the
 * payloads the live API returned on 2026-12-02 (`/api/next/<guild>/events`), the
 * clock is pinned and the HTTP cache is disabled. Nothing here needs the provider
 * to be up — that is what the blocked case is for.
 */

import { describe, expect, it } from 'vitest'

import {
  BR_GUILD_SLUGS,
  fetchGuild,
  formatOf,
  isBrazilianEvent,
  parseGuildCoordinates,
  parseGuildEvent,
  parseGuildListing,
  toIsoTimestamp,
} from '../scripts/ingest/adapters/guild'

const NOW = new Date('2026-12-02T18:00:00.000Z')
const FETCHED_AT = '2026-12-02T18:00:00.000Z'
const OPTIONS = { now: NOW, throttleMs: 0, cacheTtlMs: 0 }

/** `techinrio/dados-in-rio-kubkdu`, exactly as `/api/next/techinrio/events` served it. */
const IN_PERSON = {
  id: 'WyJldmVudHMiLCIwMjExMzUzM2RjODQwIl0=',
  slug: 'kubkdu',
  prettyUrl: 'dados-in-rio-kubkdu',
  fullUrl: 'https://guild.host/events/dados-in-rio-kubkdu',
  shortUrl: 'https://guild.host/e-kubkdu',
  name: 'Dados In Rio',
  startAt: '2025-05-17T03:00:00+00:00',
  endAt: '2025-05-17T20:00:00+00:00',
  timeZone: 'America/Sao_Paulo',
  visibility: 'LISTED',
  hasVenue: true,
  hasExternalUrl: false,
  owner: { __typename: 'Guild', id: 'WyJndWlsZHMiLCIxNGQ0YzY3Ni02Y2NhLTRmNTItOTBjYS01ZWI0M2VmMWQ3MTIiXQ==', name: 'Tech In Rio' },
  venue: { address: { location: { geojson: { type: 'Point', coordinates: [-43.1965649, -22.9838443] } } } },
  uploadedSocialCard: { url: 'https://guild.host/i/6dbe1685-f4a0-4f4e-a18c-461dbd07d0e9/png' },
  generatedSocialCardURL: 'https://guild.host/social/event/dados-in-rio-kubkdu/card.svg',
}

/** `nodebr/esquenta-jsconf-brasil-xdl0fn`: an online event with an external URL. */
const ONLINE = {
  id: 'WyJldmVudHMiLCI1OWNmNjUwYy0yODhlLTRlY2MtYTAxZS01MmZiMzY2YjhiMTAiXQ==',
  slug: 'xdl0fn',
  prettyUrl: 'esquenta-jsconf-brasil-xdl0fn',
  fullUrl: 'https://guild.host/events/esquenta-jsconf-brasil-xdl0fn',
  shortUrl: 'https://guild.host/e-xdl0fn',
  name: '[Esquenta JSConf Brasil] Os impactos por trás do código que nós construímos',
  startAt: '2026-09-29T22:00:00+00:00',
  endAt: '2026-09-29T23:00:00+00:00',
  timeZone: 'America/Sao_Paulo',
  visibility: 'UNLISTED',
  hasVenue: false,
  hasExternalUrl: true,
  owner: { __typename: 'Guild', name: 'NodeBR ' },
  venue: null,
  uploadedSocialCard: null,
  generatedSocialCardURL: 'https://guild.host/social/event/esquenta-jsconf-brasil-xdl0fn/card.svg',
}

/** The first node of the global feed: Toronto, `hasVenue` with a local point. */
const FOREIGN = {
  id: 'WyJldmVudHMiLCJjOGM0NWMyZC05MTYwLTRmYTktODFjNi0zNmU0NmViZDFhNTAiXQ==',
  slug: 'ch0gmn',
  prettyUrl: 'crafters-mtl-dec-2026-ch0gmn',
  fullUrl: 'https://guild.host/events/crafters-mtl-dec-2026-ch0gmn',
  shortUrl: 'https://guild.host/e-ch0gmn',
  name: 'Crafters MTL - Dec 2026',
  startAt: '2026-12-02T23:00:00+00:00',
  endAt: '2026-12-03T02:00:00+00:00',
  timeZone: 'America/Toronto',
  visibility: 'LISTED',
  hasVenue: true,
  hasExternalUrl: false,
  owner: { __typename: 'Guild', name: 'Montréal Tech' },
  venue: { address: { location: { geojson: { type: 'Point', coordinates: [-73.5798865, 45.4755824] } } } },
}

/** A Guild listing as `/api/next/<slug>/events?first=5` wraps it. */
function listing(nodes: unknown[]): string {
  return JSON.stringify({
    __typename: 'Guild',
    events: {
      edges: nodes.map((node, index) => ({ cursor: `cursor-${index}`, node })),
      pageInfo: { hasPreviousPage: false, hasNextPage: false, startCursor: null, endCursor: null },
    },
  })
}

/** Routes by URL; every request answers JSON unless the URL is in `status`. */
function serving(routes: Record<string, string>, status: Record<string, number> = {}): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const key = Object.keys(routes).find(fragment => url.includes(fragment))
    const failing = Object.keys(status).find(fragment => url.includes(fragment))
    if (failing) {
      return { ok: false, status: status[failing], json: async () => ({}) } as Response
    }
    if (!key) {
      return { ok: false, status: 404, json: async () => ({}) } as Response
    }
    return { ok: true, status: 200, json: async () => JSON.parse(routes[key]!) } as Response
  }) as typeof fetch
}

describe('parseGuildCoordinates', () => {
  it('reads the GeoJSON point as [lng, lat]', () => {
    expect(parseGuildCoordinates(IN_PERSON.venue)).toEqual({ latitude: -22.9838443, longitude: -43.1965649 })
  })

  it('returns null when the venue or its point is absent', () => {
    expect(parseGuildCoordinates(null)).toBeNull()
    expect(parseGuildCoordinates({})).toBeNull()
    expect(parseGuildCoordinates({ address: { location: { geojson: { coordinates: [-43] } } } })).toBeNull()
  })
})

describe('isBrazilianEvent', () => {
  it('accepts a Brazilian time zone when no point was published', () => {
    expect(isBrazilianEvent('America/Sao_Paulo', null)).toBe(true)
    expect(isBrazilianEvent('America/Recife', null)).toBe(true)
  })

  it('rejects a foreign event by its time zone and by its point', () => {
    expect(isBrazilianEvent('America/Toronto', null)).toBe(false)
    expect(isBrazilianEvent('America/Toronto', { latitude: 45.4755824, longitude: -73.5798865 })).toBe(false)
  })

  it('accepts a Brazilian point even when the time zone disagrees', () => {
    expect(isBrazilianEvent('America/Toronto', { latitude: -22.9838443, longitude: -43.1965649 })).toBe(true)
  })

  it('keeps a Brazilian-zone event whose venue point is a placeholder', () => {
    // SouJava's 13/5 meetup carries `[0, 0]` in São Paulo; the zone is the truth.
    expect(isBrazilianEvent('America/Sao_Paulo', { latitude: 0, longitude: 0 })).toBe(true)
  })
})

describe('formatOf', () => {
  it('maps the provider flags to the site vocabulary', () => {
    expect(formatOf({ hasVenue: true, hasExternalUrl: false })).toBe('in-person')
    expect(formatOf({ hasVenue: false, hasExternalUrl: true })).toBe('online')
    expect(formatOf({ hasVenue: true, hasExternalUrl: true })).toBe('hybrid')
    // No venue and no external link: the platform renders it as an online event.
    expect(formatOf({ hasVenue: false, hasExternalUrl: false })).toBe('online')
  })
})

describe('toIsoTimestamp', () => {
  it('keeps the published offset and normalises anything else', () => {
    expect(toIsoTimestamp('2026-11-28T11:00:00+00:00')).toBe('2026-11-28T11:00:00+00:00')
    expect(toIsoTimestamp('2026-08-19T22:00:00.000Z')).toBe('2026-08-19T22:00:00.000Z')
    expect(toIsoTimestamp('2026-11-28')).toBe('2026-11-28')
    expect(toIsoTimestamp('28/11/2026')).toBeNull()
    expect(toIsoTimestamp(undefined)).toBeNull()
  })
})

describe('parseGuildEvent', () => {
  it('turns an in-person Brazilian event into a candidate without inventing a city', () => {
    const parsed = parseGuildEvent(IN_PERSON, { fetchedAt: FETCHED_AT })
    expect(parsed.kind).toBe('candidate')
    if (parsed.kind !== 'candidate') return

    const { candidate } = parsed
    expect(candidate).toMatchObject({
      externalId: 'dados-in-rio-kubkdu',
      name: 'Dados In Rio',
      startDate: '2025-05-17T03:00:00+00:00',
      endDate: '2025-05-17T20:00:00+00:00',
      timezone: 'America/Sao_Paulo',
      status: 'confirmed',
      format: 'in-person',
      city: null,
      state: null,
      country: 'BR',
      venue: null,
    })
    // "the event page as sourceUrl and as links[0]"
    expect(candidate.links?.[0]).toEqual({
      title: 'Evento no Guild',
      url: 'https://guild.host/events/dados-in-rio-kubkdu',
    })
    // "the community as source"
    expect(candidate.sources).toEqual([
      {
        provider: 'Tech In Rio',
        url: 'https://guild.host/events/dados-in-rio-kubkdu',
        fetchedAt: FETCHED_AT,
      },
    ])
    expect(candidate.image?.src).toBe('https://guild.host/i/6dbe1685-f4a0-4f4e-a18c-461dbd07d0e9/png')
    expect(candidate.notes?.join(' ')).toContain('cidade e venue não são públicos')
  })

  it('marks an online event online and omits the city caveat', () => {
    const parsed = parseGuildEvent(ONLINE, { fetchedAt: FETCHED_AT })
    expect(parsed.kind).toBe('candidate')
    if (parsed.kind !== 'candidate') return

    expect(parsed.candidate.format).toBe('online')
    expect(parsed.candidate.city).toBeNull()
    expect(parsed.candidate.notes).toEqual([])
    expect(parsed.candidate.sources[0]?.provider).toBe('NodeBR')
  })

  it('drops a foreign event with a reason', () => {
    const parsed = parseGuildEvent(FOREIGN, { fetchedAt: FETCHED_AT })
    expect(parsed.kind).toBe('filtered')
    if (parsed.kind !== 'filtered') return
    expect(parsed.filtered.name).toBe('Crafters MTL - Dec 2026')
    expect(parsed.filtered.reason).toContain('fora do Brasil')
  })

  it('treats a payload without startAt as tbd instead of guessing a date', () => {
    const parsed = parseGuildEvent({ ...ONLINE, startAt: undefined }, { fetchedAt: FETCHED_AT })
    expect(parsed.kind).toBe('candidate')
    if (parsed.kind !== 'candidate') return
    expect(parsed.candidate.startDate).toBeNull()
    expect(parsed.candidate.status).toBe('tbd')
    expect(parsed.candidate.notes?.join(' ')).toContain('sem startAt')
  })
})

describe('parseGuildListing', () => {
  it('unwraps events.edges and tolerates a bare edges array', () => {
    expect(parseGuildListing(JSON.parse(listing([IN_PERSON])))).toHaveLength(1)
    expect(parseGuildListing({ edges: [{ node: IN_PERSON }] })).toHaveLength(1)
    expect(parseGuildListing({ events: {} })).toBeNull()
    expect(parseGuildListing('nope')).toBeNull()
  })
})

describe('fetchGuild', () => {
  it('reads one upcoming listing per curated guild and keeps only Brazilian events', async () => {
    const fetchImpl = serving(
      {
        'nodebr/events/upcoming': listing([ONLINE, FOREIGN]),
        'techinrio/events/upcoming': listing([IN_PERSON]),
      },
      { '/api/next/unicorn-tech/events/upcoming': 500 },
    )

    const result = await fetchGuild({ ...OPTIONS, fetchImpl })

    expect(result.candidates.map(candidate => candidate.name)).toEqual([
      '[Esquenta JSConf Brasil] Os impactos por trás do código que nós construímos',
      'Dados In Rio',
    ])
    expect(result.filtered).toHaveLength(1)
    // One request per curated guild, and no zero-results while a candidate exists.
    expect(result.requests).toBe(BR_GUILD_SLUGS.length)
    expect(result.warnings.some(warning => warning.code === 'zero-results')).toBe(false)
    expect(result.warnings.some(warning => warning.code === 'blocked' && warning.url?.includes('unicorn-tech'))).toBe(true)
    expect(result.warnings.some(warning => warning.code === 'partial' && warning.message.includes('sem cidade'))).toBe(true)
  })

  it('asks for both listings per guild when the run is a backfill', async () => {
    const fetchImpl = serving({
      'nodebr/events/upcoming': listing([ONLINE]),
      'nodebr/events?': listing([ONLINE, IN_PERSON]),
    })

    const result = await fetchGuild({ ...OPTIONS, fetchImpl, includePast: true })

    expect(result.requests).toBe(BR_GUILD_SLUGS.length * 2)
    // The same event in both listings is emitted once.
    expect(result.candidates.map(candidate => candidate.externalId)).toEqual([
      'esquenta-jsconf-brasil-xdl0fn',
      'dados-in-rio-kubkdu',
    ])
  })

  it('reports a silent zero instead of pretending there are no Brazilian events', async () => {
    const fetchImpl = serving({})

    const result = await fetchGuild({ ...OPTIONS, fetchImpl })

    expect(result.candidates).toEqual([])
    expect(result.warnings.some(warning => warning.code === 'zero-results')).toBe(true)
  })

  it('reports a network failure as blocked instead of throwing', async () => {
    const failing: typeof fetch = async () => {
      throw new Error('ECONNRESET')
    }

    const result = await fetchGuild({ ...OPTIONS, fetchImpl: failing })

    expect(result.candidates).toEqual([])
    expect(result.warnings[0]?.code).toBe('blocked')
    expect(result.warnings[0]?.message).toContain('ECONNRESET')
    expect(result.requests).toBe(BR_GUILD_SLUGS.length)
  })
})
