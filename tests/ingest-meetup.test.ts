/**
 * Meetup adapter tests. Offline and deterministic: the network is a fake `fetch`
 * that answers from the fixtures below, and `throttleMs`/`cacheTtlMs` are zero so
 * no test waits or shares a cache entry.
 *
 * The fixtures are the shapes recorded in
 * `docs/research/sources-luma-meetup.md` for `fiapmeetups` on 2026-12-02: a
 * VCALENDAR with `DTSTART;TZID`, and an event page with four JSON-LD blocks, an
 * empty `addressRegion` and a `VirtualLocation` beside the physical place.
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

import {
  discoverGroupsFromContent,
  extractJsonLdBlocks,
  extractMeetupGroups,
  fetchMeetup,
  icalDateToIso,
  parseEventPage,
  parseIcalCalendar,
  parseUfFromStreet,
  toFormat,
  toMeetupCandidate,
} from '../scripts/ingest/adapters/meetup'

const NOW = new Date('2026-12-02T12:00:00.000Z')
const FETCHED_AT = '2026-12-02T12:00:00.000Z'
const GROUP = 'fiapmeetups'
const FEED_URL = `https://www.meetup.com/${GROUP}/events/ical/`
const HYBRID_URL = `https://www.meetup.com/${GROUP}/events/317298463/`
const ONLINE_URL = `https://www.meetup.com/${GROUP}/events/317400001/`

/** A real VCALENDAR: VTIMEZONE, a folded DESCRIPTION, escaped comma, two VEVENTs. */
const ICAL = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Meetup//Meetup Calendar 1.0//EN',
  'CALSCALE:GREGORIAN',
  'METHOD:PUBLISH',
  'NAME:FIAP',
  'BEGIN:VTIMEZONE',
  'TZID:America/Sao_Paulo',
  'BEGIN:STANDARD',
  'DTSTART:19700101T000000',
  'TZOFFSETFROM:-0300',
  'TZOFFSETTO:-0300',
  'TZNAME:-03',
  'END:STANDARD',
  'END:VTIMEZONE',
  'BEGIN:VEVENT',
  'UID:317298463',
  'SEQUENCE:0',
  'DTSTAMP:20261120T120000Z',
  'DTSTART;TZID=America/Sao_Paulo:20261203T190000',
  'DTEND;TZID=America/Sao_Paulo:20261203T203000',
  'SUMMARY:FIAP Meetup | Cybersecurity + AI: a nova engenharia da defesa',
  'DESCRIPTION:Venha conversar sobre defesa cibernética\\, IA e carreira. O encontro',
  '  é gratuito e acontece no 6º andar.',
  `URL:${HYBRID_URL}`,
  'STATUS:CONFIRMED',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:317400001',
  'DTSTAMP:20261121T120000Z',
  'DTSTART;TZID=America/Sao_Paulo:20261210T190000',
  'DTEND;TZID=America/Sao_Paulo:20261210T203000',
  'SUMMARY:FIAP Meetup | Carreira em dados\\, só online',
  `URL:${ONLINE_URL}`,
  'END:VEVENT',
  'END:VCALENDAR',
  '',
].join('\r\n')

const HYBRID_PAGE = `
<!doctype html><html><head>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Meetup"}</script>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Artificial Intelligence","item":"https://www.meetup.com/topics/artificial-intelligence/"},{"@type":"ListItem","position":2,"name":"Cybersecurity","item":{"@id":"https://www.meetup.com/topics/cybersecurity/"}}]}</script>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Event","name":"FIAP Meetup | Cybersecurity + AI: a nova engenharia da defesa","startDate":"2026-12-03T19:00:00-03:00","endDate":"2026-12-03T20:30:00-03:00","eventStatus":"https://schema.org/EventScheduled","eventAttendanceMode":"https://schema.org/MixedEventAttendanceMode","url":"${HYBRID_URL}","image":["https://secure-content.meetupstatic.com/images/classic-events/536989974/676x676.jpg"],"location":[{"@type":"Place","name":"FIAP Paulista - 6º andar","address":{"@type":"PostalAddress","streetAddress":"Av. Paulista, nº 1.106 - 6º andar / Edifício Paulista, nº 1.100 · São Paulo, São Paulo","addressLocality":"São Paulo","addressRegion":"","addressCountry":"br"}},{"@type":"VirtualLocation","url":"${HYBRID_URL}"}]}</script>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"RsvpAction"}</script>
</head><body></body></html>
`

/** A page where the organiser typed the UF into `streetAddress`; their payload still says `""`. */
const STREET_WITH_UF = 'Rua da Aurora, 325 - Recife - PE, 50050-000'

const ONLINE_PAGE = `
<!doctype html><html><head>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Event","name":"FIAP Meetup | Carreira em dados, só online","startDate":"2026-12-10T19:00:00-03:00","endDate":"2026-12-10T20:30:00-03:00","eventStatus":"EventScheduled","eventAttendanceMode":"https://schema.org/OnlineEventAttendanceMode","url":"${ONLINE_URL}","offers":{"@type":"Offer","price":0,"priceCurrency":"BRL"}}</script>
</head><body></body></html>
`

const roots: string[] = []
afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

function response(body: string, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => body,
    json: async () => JSON.parse(body) as unknown,
  } as Response
}

/** Answers the feed and the two event pages; every other URL is a 404. */
function meetupFetch(overrides: Record<string, Response> = {}) {
  return (async (input: string | URL) => {
    const url = String(input)
    const override = overrides[url]
    if (override) return override
    if (url === FEED_URL) return response(ICAL)
    if (url === HYBRID_URL) return response(HYBRID_PAGE)
    if (url === ONLINE_URL) return response(ONLINE_PAGE)
    return response('not found', 404)
  }) as unknown as typeof fetch
}

const hybridPage = parseEventPage(HYBRID_PAGE)
const feed = parseIcalCalendar(ICAL) ?? []

describe('meetup iCalendar reader', () => {
  it('reads VEVENTs, unfolds lines and unescapes text', () => {
    expect(feed).toHaveLength(2)
    expect(feed[0]?.summary).toBe('FIAP Meetup | Cybersecurity + AI: a nova engenharia da defesa')
    // The folded DESCRIPTION is rejoined and `\,` becomes a comma.
    expect(feed[0]?.description).toContain('defesa cibernética, IA e carreira')
    expect(feed[0]?.description).toContain('6º andar')
    expect(feed[0]?.url).toBe(HYBRID_URL)
    expect(feed[0]?.status).toBe('CONFIRMED')
    expect(feed[0]?.start?.timezone).toBe('America/Sao_Paulo')
    // VALARM-free feed: LOCATION is absent, so the venue stays unknown.
    expect(feed[0]?.location).toBeNull()
  })

  it('tells "not a calendar" apart from "an empty calendar"', () => {
    expect(parseIcalCalendar('<html>Just a moment...</html>')).toBeNull()
    expect(parseIcalCalendar('')).toBeNull()
    expect(parseIcalCalendar('BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n')).toEqual([])
  })

  it('turns a zoned wall clock into an ISO datetime with the local offset', () => {
    expect(icalDateToIso(feed[0]!.start!)).toBe('2026-12-03T19:00:00-03:00')
    expect(icalDateToIso(feed[1]!.end!)).toBe('2026-12-10T20:30:00-03:00')
  })

  it('keeps UTC as published and degrades a floating time to the date alone', () => {
    expect(icalDateToIso({ value: '20261203T190000Z', timezone: null, dateOnly: false, utc: true }))
      .toBe('2026-12-03T19:00:00Z')
    expect(icalDateToIso({ value: '20261203', timezone: null, dateOnly: true, utc: false }))
      .toBe('2026-12-03')
    // No offset available and no TZID: the clock is dropped, never guessed.
    expect(icalDateToIso({ value: '20261203T190000', timezone: null, dateOnly: false, utc: false }))
      .toBe('2026-12-03')
    // A zone Intl cannot resolve yields nothing instead of a wrong offset.
    expect(icalDateToIso({ value: '20261203T190000', timezone: 'Mars/Olympus', dateOnly: false, utc: false }))
      .toBeNull()
  })
})

describe('meetup JSON-LD reader', () => {
  it('reads every block and picks the Event node', () => {
    expect(extractJsonLdBlocks(HYBRID_PAGE)).toHaveLength(4)
    expect(hybridPage).not.toBeNull()
    expect(hybridPage?.name).toBe('FIAP Meetup | Cybersecurity + AI: a nova engenharia da defesa')
    expect(hybridPage?.startDate).toBe('2026-12-03T19:00:00-03:00')
    // Captured live 2026-12-02: the page publishes the attendance mode, not `eventType`.
    expect(hybridPage?.eventType).toBeNull()
    expect(hybridPage?.attendanceMode).toBe('mixedeventattendancemode')
    expect(hybridPage?.eventStatus).toBe('eventscheduled')
    // Topics come from the BreadcrumbList, both `item` and `item["@id"]` shapes.
    expect(hybridPage?.topics).toEqual(['artificial-intelligence', 'cybersecurity'])
  })

  it('skips the VirtualLocation and keeps the physical address', () => {
    expect(hybridPage?.city).toBe('São Paulo')
    expect(hybridPage?.venueName).toBe('FIAP Paulista - 6º andar')
    // Meetup publishes `addressRegion: ""`; empty is absent, not a value.
    expect(hybridPage?.region).toBeNull()
    expect(hybridPage?.country).toBe('br')
    expect(hybridPage?.imageUrl).toBe('https://secure-content.meetupstatic.com/images/classic-events/536989974/676x676.jpg')
  })

  it('returns null instead of throwing when the page carries no Event', () => {
    expect(parseEventPage('<html><body>Challenge</body></html>')).toBeNull()
    expect(parseEventPage('<script type="application/ld+json">{not json}</script>')).toBeNull()
    expect(parseEventPage('')).toBeNull()
  })

  it('maps the attendance mode, and `eventType` when a payload carries it', () => {
    expect(toFormat(null, 'mixedeventattendancemode')).toBe('hybrid')
    expect(toFormat(null, 'onlineeventattendancemode')).toBe('online')
    expect(toFormat(null, 'offlineeventattendancemode')).toBe('in-person')
    // Apollo carries `eventType`; a JSON-LD block that adds it wins over the URI.
    expect(toFormat('ONLINE', null)).toBe('online')
    expect(toFormat('HYBRID', 'offlineeventattendancemode')).toBe('hybrid')
    expect(toFormat('PHYSICAL', null)).toBe('in-person')
  })

  it('reads the UF from a street address and refuses an unknown pair', () => {
    expect(parseUfFromStreet('Av. Paulista, nº 1.106, Bela Vista, São Paulo - SP, 01311-000')).toBe('SP')
    expect(parseUfFromStreet('Rua da Aurora, 325 - Recife - PE')).toBe('PE')
    expect(parseUfFromStreet('Av. Paulista, nº 1.106 - 6º andar')).toBeNull()
    expect(parseUfFromStreet(null)).toBeNull()
  })
})

describe('meetup candidate', () => {
  const context = { fetchedAt: FETCHED_AT, group: GROUP, feedUrl: FEED_URL, pageUrl: HYBRID_URL }

  it('fills what the page publishes and names both source URLs', () => {
    const candidate = toMeetupCandidate(feed[0]!, hybridPage, context)
    expect(candidate).not.toBeNull()
    expect(candidate?.externalId).toBe('317298463')
    expect(candidate?.startDate).toBe('2026-12-03T19:00:00-03:00')
    expect(candidate?.endDate).toBe('2026-12-03T20:30:00-03:00')
    expect(candidate?.timezone).toBe('America/Sao_Paulo')
    expect(candidate?.status).toBe('confirmed')
    expect(candidate?.format).toBe('hybrid')
    expect(candidate?.city).toBe('São Paulo')
    // Meetup never publishes the UF: this street address carries none either.
    expect(candidate?.state).toBeNull()
    expect(candidate?.country).toBe('BR')
    expect(candidate?.venue).toBe('FIAP Paulista - 6º andar')
    expect(candidate?.tickets?.url).toBe(HYBRID_URL)
    expect(candidate?.image?.src).toContain('/536989974/676x676.jpg')
    expect(candidate?.image?.credit).toBe(HYBRID_URL)
    expect(candidate?.categories).toEqual([])
    expect(candidate?.signals).toContain('cybersecurity')
    expect(candidate?.sources.map(source => source.url)).toEqual([FEED_URL, HYBRID_URL])
    expect(candidate?.sources.every(source => source.fetchedAt === FETCHED_AT)).toBe(true)
    // Nothing is invented for the facts Meetup does not publish.
    expect(candidate?.c4p).toBeUndefined()
  })

  it('recovers the UF from a street address the organiser typed', () => {
    const candidate = toMeetupCandidate(feed[0]!, { ...hybridPage!, street: STREET_WITH_UF }, context)
    expect(candidate?.state).toBe('PE')
    expect(candidate?.notes?.some(note => note.includes('UF não é publicada'))).toBe(true)
  })

  it('keeps an online event city-less and reads a free offer', () => {
    const page = parseEventPage(ONLINE_PAGE)
    const candidate = toMeetupCandidate(feed[1]!, page, {
      ...context,
      pageUrl: ONLINE_URL,
    })
    expect(candidate?.format).toBe('online')
    expect(candidate?.city).toBeNull()
    expect(candidate?.state).toBeNull()
    expect(candidate?.venue).toBeNull()
    expect(candidate?.isFree).toBe(true)
    expect(candidate?.price).toBeNull()
    expect(candidate?.image).toBeNull()
  })

  it('falls back to the feed and says the page was not read', () => {
    const candidate = toMeetupCandidate(feed[0]!, null, { ...context, pageUrl: null })
    expect(candidate?.name).toBe(feed[0]?.summary)
    expect(candidate?.startDate).toBe('2026-12-03T19:00:00-03:00')
    expect(candidate?.city).toBeNull()
    expect(candidate?.country).toBeUndefined()
    expect(candidate?.notes?.some(note => note.includes('página do evento não lida'))).toBe(true)
    expect(candidate?.sources.map(source => source.url)).toEqual([FEED_URL])
  })

  it('says out loud when a floating DTSTART lost its clock', () => {
    const floating = {
      ...feed[0]!,
      start: { value: '20261203T190000', timezone: null, dateOnly: false, utc: false },
    }
    const candidate = toMeetupCandidate(floating, null, { ...context, pageUrl: null })
    expect(candidate?.startDate).toBe('2026-12-03')
    expect(candidate?.notes?.some(note => note.includes('DTSTART sem TZID'))).toBe(true)
  })

  it('keeps a cancellation from either independent signal', () => {
    const fromPage = toMeetupCandidate(
      feed[0]!,
      { ...hybridPage!, eventStatus: 'eventcancelled' },
      context,
    )
    expect(fromPage?.status).toBe('cancelled')
    // The feed's own STATUS survives a page that stopped publishing eventStatus.
    const fromFeed = toMeetupCandidate(
      { ...feed[0]!, status: 'CANCELLED' },
      null,
      { ...context, pageUrl: null },
    )
    expect(fromFeed?.status).toBe('cancelled')
  })

  it('returns null for a row with no usable name or date', () => {    const empty = { uid: null, summary: '', description: null, url: null, location: null, status: null, start: null, end: null }
    expect(toMeetupCandidate(empty, null, context)).toBeNull()
  })
})

describe('meetup group list', () => {
  it('extracts a group urlname from a content link and skips Meetup routes', () => {
    const text = [
      'Veja o [grupo](https://www.meetup.com/fiapmeetups/) e o',
      '[evento](https://www.meetup.com/gdg-sao-paulo/events/317298463/).',
      'Sem grupo: https://www.meetup.com/pt-BR/find/br--sao-paulo/ e',
      'https://www.meetup.com/topics/technology/ e https://www.meetup.com/events/',
    ].join('\n')
    expect(extractMeetupGroups(text)).toEqual(['fiapmeetups', 'gdg-sao-paulo'])
    expect(extractMeetupGroups('nada aqui')).toEqual([])
  })

  it('walks content/events/**/*.md and survives a missing directory', () => {
    const root = mkdtempSync(join(tmpdir(), 'meetup-content-'))
    roots.push(root)
    mkdirSync(join(root, '2026'), { recursive: true })
    writeFileSync(
      join(root, '2026', 'evento.md'),
      '---\nname: Evento\n---\n\nGrupo: https://www.meetup.com/fiapmeetups/events/317298463/\n',
    )
    writeFileSync(join(root, '2026', 'outro.md'), '---\nname: Outro\n---\n\nSem link.\n')

    expect(discoverGroupsFromContent(root)).toEqual(['fiapmeetups'])
    expect(discoverGroupsFromContent(join(root, 'nao-existe'))).toEqual([])
  })
})

describe('fetchMeetup', () => {
  it('walks the feed and each event page without concurrency', async () => {
    const seen: string[] = []
    const fetchImpl = (async (input: string | URL) => {
      const url = String(input)
      seen.push(url)
      if (url === FEED_URL) return response(ICAL)
      if (url === HYBRID_URL) return response(HYBRID_PAGE)
      if (url === ONLINE_URL) return response(ONLINE_PAGE)
      return response('not found', 404)
    }) as unknown as typeof fetch

    const result = await fetchMeetup({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0, groups: [GROUP] })

    expect(result.source).toBe('meetup')
    expect(result.fetchedAt).toBe(FETCHED_AT)
    expect(result.candidates).toHaveLength(2)
    expect(result.candidates.map(candidate => candidate.format).sort()).toEqual(['hybrid', 'online'])
    expect(result.warnings).toEqual([])
    // Feed first, then both event pages: the group walk is sequential.
    expect(seen.slice(0, 3)).toEqual([FEED_URL, HYBRID_URL, ONLINE_URL])
    expect(result.requests).toBe(3)
    expect(result.notes?.some(note => note.includes(`${GROUP}: 2 VEVENT(s)`))).toBe(true)
  })

  it('reports a challenge page that answers 200 as shape-changed, not an empty week', async () => {
    const fetchImpl = meetupFetch({
      [FEED_URL]: response('<html><title>Just a moment...</title></html>'),
    })
    const result = await fetchMeetup({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0, groups: [GROUP] })
    expect(result.candidates).toHaveLength(0)
    expect(result.warnings.some(warning => warning.code === 'shape-changed')).toBe(true)
    expect(result.warnings.some(warning => warning.code === 'zero-results')).toBe(true)
  })

  it('reports a calendar whose VEVENTs lost SUMMARY and DTSTART as shape-changed', async () => {
    const gutted = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n'
    const result = await fetchMeetup({
      now: NOW,
      fetchImpl: meetupFetch({ [FEED_URL]: response(gutted) }),
      throttleMs: 0,
      cacheTtlMs: 0,
    })
    expect(result.candidates).toHaveLength(0)
    expect(result.filtered).toHaveLength(1)
    expect(result.warnings.some(warning => warning.code === 'shape-changed')).toBe(true)
  })

  it('reports a valid calendar with no VEVENT as zero-results', async () => {
    const empty = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n'
    const result = await fetchMeetup({
      now: NOW,
      fetchImpl: meetupFetch({ [FEED_URL]: response(empty) }),
      throttleMs: 0,
      cacheTtlMs: 0,
    })
    expect(result.candidates).toHaveLength(0)
    expect(result.warnings.some(warning => warning.code === 'zero-results')).toBe(true)
  })

  it('stops the host on 403 and says so', async () => {
    const result = await fetchMeetup({
      now: NOW,
      fetchImpl: meetupFetch({ [FEED_URL]: response('nope', 403) }),
      throttleMs: 0,
      cacheTtlMs: 0,
      groups: [GROUP],
    })
    expect(result.candidates).toHaveLength(0)
    expect(result.warnings.every(warning => warning.code === 'blocked' || warning.code === 'zero-results')).toBe(true)
    expect(result.warnings.some(warning => warning.code === 'blocked')).toBe(true)
    expect(result.requests).toBe(1)
  })

  it('keeps the candidate when only the event page is refused', async () => {
    const result = await fetchMeetup({
      now: NOW,
      fetchImpl: meetupFetch({ [HYBRID_URL]: response('nope', 404) }),
      throttleMs: 0,
      cacheTtlMs: 0,
    })
    const hybrid = result.candidates.find(candidate => candidate.externalId === '317298463')
    expect(hybrid?.format).toBe('in-person')
    expect(hybrid?.city).toBeNull()
    expect(result.warnings.some(warning => warning.code === 'partial')).toBe(true)
  })
})
