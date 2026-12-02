/**
 * Meetup, read one curated group at a time.
 *
 * Discovery by search does not exist here on purpose. `meetup.com/robots.txt`
 * disallows `/*?keywords=*`, `/*?location=*`, `/*?source=*`, `/gql*` and
 * `/_next/data/*`, and the sitemap it does list indexes no Brazilian tech topic
 * (docs/research/sources-luma-meetup.md). What is allowed works well:
 *
 *   GET https://www.meetup.com/<group>/events/ical/   -> text/calendar
 *   GET https://www.meetup.com/<group>/events/<id>/   -> JSON-LD `Event`
 *
 * The feed gives name, start/end with `DTSTART;TZID`, and the event URL; the
 * page's JSON-LD gives the venue, the city, `eventType: PHYSICAL|ONLINE|HYBRID`
 * and dates already in local-offset form. `addressRegion` is always an empty
 * string (their own payload bug), so the UF is read from `streetAddress` when the
 * organiser typed one and stays absent otherwise. No CFP, no organiser socials,
 * no external ticket link: those are curation work, not parser work.
 *
 * The group list is the contract with curation: `MEETUP_GROUPS` plus every
 * `meetup.com` link already written in the event files under `content/events`.
 * Nothing else is ever crawled.
 */

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  type AdapterOptions,
  type AdapterResult,
  type CandidateEvent,
  type CandidateLink,
  type FilteredRecord,
  clock,
  http,
  stamp,
} from '../types'

const ORIGIN = 'https://www.meetup.com'
const PROVIDER = 'meetup.com'
const MAX_CANDIDATES = 40

/**
 * Curated group urlnames. Add one only after `/<group>/events/ical/` answered
 * 200 `text/calendar` — a slug that does not exist costs the run an HTTP 404 and
 * teaches the report nothing. `fiapmeetups` was verified 2026-12-02.
 */
export const MEETUP_GROUPS: readonly string[] = ['fiapmeetups']

/**
 * First path segments that are Meetup's own routes, never a group urlname.
 * Without this an event page link would be read as a group called `events`.
 */
const RESERVED_SEGMENTS = new Set([
  'api', 'calendar', 'events', 'find', 'gql', 'gql2', 'groups', 'help', 'home',
  'login', 'pro', 'signup', 'sitemap', 'sw_events', 'topics', 'terms',
  'terms-of-service', 'rss', 'ical',
])

const UF_CODES = new Set([
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
])

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/** `https://schema.org/EventCancelled`, `EventCancelled` -> `eventcancelled`. */
function typeName(value: unknown): string | null {
  const raw = str(value)
  if (!raw) return null
  const tail = raw.split(/[/#]/).filter(Boolean).pop() ?? raw
  return tail.toLowerCase()
}

// --- group list ------------------------------------------------------------

/**
 * `meetup.com` links in any text -> group urlnames. `https://www.meetup.com/
 * fiapmeetups/events/317298463/` yields `fiapmeetups`; a locale segment
 * (`pt-BR`), a reserved route (`events`, `topics`) and a bare host yield nothing.
 */
export function extractMeetupGroups(text: string): string[] {
  const groups = new Set<string>()
  const pattern = /https?:\/\/(?:www\.)?meetup\.com\/([^/\s"'<>?#)]+)/gi
  for (const match of text.matchAll(pattern)) {
    const segment = (match[1] ?? '').trim()
    if (!segment) continue
    if (RESERVED_SEGMENTS.has(segment.toLowerCase())) continue
    // Locale prefixes: `pt-BR`, `en-US`, `es`.
    if (/^[a-z]{2}(?:-[A-Z]{2})?$/.test(segment)) continue
    if (!/^[A-Za-z0-9_-]+$/.test(segment)) continue
    groups.add(segment)
  }
  return [...groups].sort()
}

/**
 * Every group already referenced by our own content. The corpus is the safest
 * seed there is: a human wrote that link, so the group exists and matters.
 * Unreadable directory or file is not an error: the curated list still runs.
 */
export function discoverGroupsFromContent(dir: string): string[] {
  let entries: string[]
  try {
    entries = readdirSync(dir, { recursive: true, encoding: 'utf8' })
  }
  catch {
    return []
  }

  const groups = new Set<string>()
  for (const entry of entries) {
    if (!entry.toLowerCase().endsWith('.md')) continue
    let text: string
    try {
      text = readFileSync(join(dir, entry), 'utf8')
    }
    catch {
      continue
    }
    for (const group of extractMeetupGroups(text)) groups.add(group)
  }
  return [...groups].sort()
}

function contentEventsDir(): string {
  return fileURLToPath(new URL('../../../content/events/', import.meta.url))
}

// --- iCalendar reader (hand-written, no dependency) ------------------------

export interface IcalDate {
  /** Raw value as published: `20261203`, `20261203T190000`, `20261203T190000Z`. */
  value: string
  /** `TZID` parameter, e.g. `America/Sao_Paulo`. */
  timezone: string | null
  dateOnly: boolean
  utc: boolean
}

export interface IcalEvent {
  uid: string | null
  summary: string
  description: string | null
  url: string | null
  location: string | null
  status: string | null
  start: IcalDate | null
  end: IcalDate | null
}

interface IcalProperty {
  name: string
  params: Record<string, string>
  value: string
}

/**
 * One content line -> name, parameters and value. The split happens at the first
 * colon that is not inside a quoted parameter, because `DTSTART;TZID="America/
 * Sao_Paulo":...` has a colon-free head and `DESCRIPTION:https://…` has one.
 */
function splitPropertyLine(line: string): IcalProperty | null {
  let inQuotes = false
  let colon = -1
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (char === '"') inQuotes = !inQuotes
    else if (char === ':' && !inQuotes) {
      colon = index
      break
    }
  }
  if (colon === -1) return null

  const [rawName, ...rawParams] = line.slice(0, colon).split(';')
  const name = (rawName ?? '').trim().toUpperCase()
  if (!name) return null

  const params: Record<string, string> = {}
  for (const raw of rawParams) {
    const equals = raw.indexOf('=')
    if (equals === -1) continue
    const key = raw.slice(0, equals).trim().toUpperCase()
    if (!key) continue
    params[key] = raw.slice(equals + 1).trim().replace(/^"(.*)"$/, '$1')
  }
  return { name, params, value: line.slice(colon + 1) }
}

/** RFC 5545 text escaping: `\n`, `\,`, `\;`, `\\`. */
function unescapeText(value: string): string {
  return value.replace(/\\([nN,;\\])/g, (_match, char: string) =>
    char === 'n' || char === 'N' ? '\n' : char,
  )
}

function toIcalDate(property: IcalProperty): IcalDate | null {
  const raw = property.value.trim().toUpperCase()
  if (!/^\d{8}(?:T\d{6}Z?)?$/.test(raw)) return null
  return {
    value: raw,
    timezone: property.params.TZID ?? null,
    dateOnly: !raw.includes('T') || property.params.VALUE === 'DATE',
    utc: raw.endsWith('Z'),
  }
}

/**
 * A calendar body -> its VEVENTs, in file order. `null` means the body is not a
 * VCALENDAR at all (an HTML challenge page, an empty response); an empty array
 * means a real calendar with nothing in it. The two are different problems and
 * the caller reports them differently.
 */
export function parseIcalCalendar(text: string): IcalEvent[] | null {
  const unfolded = text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '')
  if (!/^BEGIN:VCALENDAR/im.test(unfolded)) return null

  const events: IcalEvent[] = []
  const stack: string[] = []
  let current: IcalEvent | null = null

  for (const line of unfolded.split('\n')) {
    const property = splitPropertyLine(line)
    if (!property) continue

    if (property.name === 'BEGIN') {
      const component = property.value.trim().toUpperCase()
      stack.push(component)
      if (component === 'VEVENT') {
        current = {
          uid: null,
          summary: '',
          description: null,
          url: null,
          location: null,
          status: null,
          start: null,
          end: null,
        }
      }
      continue
    }

    if (property.name === 'END') {
      const component = stack.pop()
      if (component === 'VEVENT' && current) {
        // A VEVENT without SUMMARY or DTSTART is kept: the caller has to see that
        // rows arrived and were unusable, not an empty calendar.
        events.push(current)
        current = null
      }
      continue
    }

    // Nested components (VALARM) repeat SUMMARY/DESCRIPTION; only the VEVENT's
    // own properties describe the event.
    if (!current || stack[stack.length - 1] !== 'VEVENT') continue

    switch (property.name) {
      case 'SUMMARY':
        current.summary = unescapeText(property.value).trim()
        break
      case 'DESCRIPTION':
        current.description = unescapeText(property.value).trim() || null
        break
      case 'URL':
        current.url = str(property.value)
        break
      case 'LOCATION':
        current.location = unescapeText(property.value).trim() || null
        break
      case 'STATUS':
        current.status = property.value.trim().toUpperCase() || null
        break
      case 'UID':
        current.uid = str(property.value)
        break
      case 'DTSTART':
        current.start = toIcalDate(property)
        break
      case 'DTEND':
        current.end = toIcalDate(property)
        break
      default:
        break
    }
  }

  return events
}

interface WallClock {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

const zoneFormatters = new Map<string, Intl.DateTimeFormat | null>()

function zoneFormatter(timezone: string): Intl.DateTimeFormat | null {
  const cached = zoneFormatters.get(timezone)
  if (cached !== undefined) return cached
  const formatter = createZoneFormatter(timezone)
  zoneFormatters.set(timezone, formatter)
  return formatter
}

function createZoneFormatter(timezone: string): Intl.DateTimeFormat | null {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'longOffset',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
  }
  catch {
    return null
  }
}

function offsetMinutesAt(formatter: Intl.DateTimeFormat, instantMs: number): number | null {
  const name = formatter.formatToParts(new Date(instantMs)).find(part => part.type === 'timeZoneName')
  const match = /^GMT(?:([+-])(\d{1,2})(?::(\d{2}))?)?$/.exec(name?.value ?? '')
  if (!match) return null
  if (!match[1]) return 0
  const sign = match[1] === '-' ? -1 : 1
  return sign * (Number(match[2]) * 60 + Number(match[3] ?? 0))
}

/**
 * The UTC offset a zone had at a published wall clock. Two passes, because the
 * offset at the naive instant can differ from the offset at the real one near a
 * DST change; one correction is enough for every zone Meetup has published.
 */
function zoneOffsetMinutes(timezone: string, parts: WallClock): number | null {
  const formatter = zoneFormatter(timezone)
  if (!formatter) return null
  const guess = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  const first = offsetMinutesAt(formatter, guess)
  if (first === null) return null
  const corrected = offsetMinutesAt(formatter, guess - first * 60_000)
  return corrected ?? first
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+'
  const absolute = Math.abs(minutes)
  return `${sign}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`
}

/**
 * An iCal date -> the ISO form the schema accepts. A zoned value becomes
 * `2026-12-03T19:00:00-03:00`; a UTC value keeps its `Z`; a floating value (time
 * but no TZID) degrades to the date alone instead of inventing an offset.
 */
export function icalDateToIso(date: IcalDate): string | null {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z?)?$/.exec(date.value)
  if (!match) return null
  const [, year, month, day, hour, minute, second] = match
  const parts: WallClock = {
    year: Number(year),
    month: Number(month),
    day: Number(day),
    hour: Number(hour ?? 0),
    minute: Number(minute ?? 0),
    second: Number(second ?? 0),
  }
  const valid =
    parts.month >= 1 && parts.month <= 12 &&
    parts.day >= 1 && parts.day <= 31 &&
    parts.hour <= 23 && parts.minute <= 59 && parts.second <= 60
  if (!valid) return null

  if (date.dateOnly) return `${year}-${month}-${day}`

  const wallClock = `${year}-${month}-${day}T${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`
  if (date.utc) return `${wallClock}Z`
  if (!date.timezone) return `${year}-${month}-${day}`

  const offset = zoneOffsetMinutes(date.timezone, parts)
  if (offset === null) return null
  return `${wallClock}${formatOffset(offset)}`
}

// --- JSON-LD reader --------------------------------------------------------

export interface MeetupOffer {
  amount: number
  currency: string | null
}

export interface MeetupEventPage {
  name: string | null
  url: string | null
  startDate: string | null
  endDate: string | null
  /** `PHYSICAL` | `ONLINE` | `HYBRID`, as the page spells it. */
  eventType: string | null
  /** Lowercase schema.org status name, e.g. `eventscheduled`. */
  eventStatus: string | null
  /** `OfflineEventAttendanceMode`, `OnlineEventAttendanceMode`, `Mixed…`. */
  attendanceMode: string | null
  city: string | null
  region: string | null
  street: string | null
  country: string | null
  venueName: string | null
  imageUrl: string | null
  topics: string[]
  offer: MeetupOffer | null
}

/** Every `ld+json` block on the page, parsed; a malformed block is skipped. */
export function extractJsonLdBlocks(html: string): unknown[] {
  const blocks: unknown[] = []
  const pattern = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  for (const match of html.matchAll(pattern)) {
    const body = (match[1] ?? '').trim()
    if (!body) continue
    try {
      blocks.push(JSON.parse(body) as unknown)
    }
    catch {
      // One broken block must not cost the page: Meetup ships four per event.
    }
  }
  return blocks
}

function flattenNodes(blocks: unknown[]): Record<string, unknown>[] {
  const nodes: Record<string, unknown>[] = []
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit)
      return
    }
    const record = asRecord(value)
    if (!record) return
    nodes.push(record)
    const graph = record['@graph']
    if (Array.isArray(graph)) graph.forEach(visit)
  }
  blocks.forEach(visit)
  return nodes
}

function hasType(node: Record<string, unknown>, wanted: string): boolean {
  const type = node['@type']
  const names = Array.isArray(type) ? type : [type]
  return names.some(name => typeName(name) === wanted.toLowerCase())
}

function isUrl(value: string | null): string | null {
  if (!value) return null
  return /^https?:\/\/\S+$/.test(value) ? value : null
}

/** A schema.org date, kept only in the two shapes the frontmatter accepts. */
function isoDate(value: unknown): string | null {
  const raw = str(value)
  if (!raw) return null
  const match = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}(?::\d{2})?)(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2}))?$/.exec(raw)
  if (!match) return null
  if (!match[2]) return match[1]!
  const rest = match[0].slice(match[1]!.length)
  return `${match[1]}${rest}`
}

function loadAddress(location: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!location) return null
  return asRecord(location.address)
}

/**
 * JSON-LD of an event page -> the facts the adapter keeps. `null` only when the
 * page carries no `Event` node at all; a present node with missing fields yields
 * a record with those fields `null`, so the caller can fall back to the feed.
 */
export function parseEventPage(html: string): MeetupEventPage | null {
  const nodes = flattenNodes(extractJsonLdBlocks(html))
  const event = nodes.find(node => hasType(node, 'Event'))
  if (!event) return null

  const locationList = Array.isArray(event.location) ? event.location : [event.location]
  const locations = locationList
    .map(asRecord)
    .filter((entry): entry is Record<string, unknown> => entry !== null)
  // A hybrid event ships a `VirtualLocation` beside the physical one; the venue
  // is the physical entry, and `eventType` already says the format.
  const place = locations.find(entry => !hasType(entry, 'VirtualLocation')) ?? null
  const address = loadAddress(place)

  const images = Array.isArray(event.image) ? event.image : [event.image]
  const imageUrl = images
    .map(entry => (typeof entry === 'string' ? entry : str(asRecord(entry)?.url)))
    .map(isUrl)
    .find(url => url !== null) ?? null

  const offers = Array.isArray(event.offers) ? event.offers : [event.offers]
  const offer = offers
    .map(asRecord)
    .map(entry => {
      if (!entry) return null
      const amount = typeof entry.price === 'number' ? entry.price : Number(str(entry.price))
      if (!Number.isFinite(amount)) return null
      return { amount, currency: str(entry.priceCurrency) }
    })
    .find(entry => entry !== null) ?? null

  const topics = new Set<string>()
  for (const node of nodes) {
    if (!hasType(node, 'BreadcrumbList')) continue
    const elements = Array.isArray(node.itemListElement) ? node.itemListElement : []
    for (const element of elements) {
      const record = asRecord(element)
      if (!record) continue
      const item = typeof record.item === 'string' ? record.item : str(asRecord(record.item)?.['@id'])
      const match = item ? /\/topics\/([a-z0-9-]+)/i.exec(item) : null
      if (match?.[1]) topics.add(match[1].toLowerCase())
    }
  }

  return {
    name: str(event.name),
    url: isUrl(str(event.url)),
    startDate: isoDate(event.startDate),
    endDate: isoDate(event.endDate),
    eventType: str(event.eventType)?.toUpperCase() ?? null,
    eventStatus: typeName(event.eventStatus),
    attendanceMode: typeName(event.eventAttendanceMode),
    city: str(address?.addressLocality),
    region: str(address?.addressRegion),
    street: str(address?.streetAddress),
    country: str(address?.addressCountry),
    venueName: str(place?.name),
    imageUrl,
    topics: [...topics].sort(),
    offer,
  }
}

/** `São Paulo - SP, 01311-000` -> `SP`. Unknown stays `null`: `addressRegion` is `""`. */
export function parseUfFromStreet(street: string | null): string | null {
  if (!street) return null
  const matches = [...street.matchAll(/[-–,\s]([A-Z]{2})(?=[,\s]|$)/g)].map(match => match[1] ?? '')
  for (let index = matches.length - 1; index >= 0; index -= 1) {
    if (UF_CODES.has(matches[index]!)) return matches[index]!
  }
  return null
}

// --- candidate -------------------------------------------------------------

export interface MeetupCandidateContext {
  fetchedAt: string
  /** The curated group's urlname, kept as a category signal. */
  group: string
  /** The exact iCal URL this row came from. */
  feedUrl: string
  /** The event page actually read, when one answered. */
  pageUrl: string | null
}

/** `PHYSICAL`/`ONLINE`/`HYBRID`, else the schema.org attendance mode. */
export function toFormat(
  eventType: string | null,
  attendanceMode: string | null,
): CandidateEvent['format'] {
  switch (eventType) {
    case 'ONLINE':
      return 'online'
    case 'HYBRID':
      return 'hybrid'
    case 'PHYSICAL':
      return 'in-person'
    default:
      break
  }
  if (attendanceMode?.includes('online') && attendanceMode.includes('mixed')) return 'hybrid'
  if (attendanceMode?.includes('mixed')) return 'hybrid'
  if (attendanceMode?.includes('online')) return 'online'
  // A feed without a page says nothing about the format; a group meetup is the
  // documented norm, and the candidate's note says the source did not state it.
  return 'in-person'
}

function toStatus(
  page: MeetupEventPage | null,
  record: IcalEvent,
  hasStart: boolean,
): CandidateEvent['status'] {
  if (page?.eventStatus === 'eventcancelled') return 'cancelled'
  if (page?.eventStatus === 'eventpostponed') return 'postponed'
  if (record.status === 'CANCELLED') return 'cancelled'
  if (record.status === 'TENTATIVE') return 'tbd'
  return hasStart ? 'confirmed' : 'tbd'
}

function eventId(url: string | null): string | null {
  const match = url ? /\/events\/(\d+)/.exec(url) : null
  return match?.[1] ?? null
}

/**
 * One feed row, enriched by its event page when one answered, -> one candidate.
 * Pure: the fixture tests call it with a parsed feed row and a parsed page.
 * `null` means the row carries no name or no date, which is reported as filtered.
 */
export function toMeetupCandidate(
  record: IcalEvent,
  page: MeetupEventPage | null,
  context: MeetupCandidateContext,
): CandidateEvent | null {
  const name = page?.name ?? (record.summary.trim() || null)
  if (!name) return null

  const startDate = page?.startDate ?? (record.start ? icalDateToIso(record.start) : null)
  if (!startDate) return null
  const endDate = page?.endDate ?? (record.end ? icalDateToIso(record.end) : null)

  const pageUrl = context.pageUrl ?? record.url ?? page?.url ?? null
  const externalId = eventId(pageUrl) ?? record.uid ?? `${context.group}:${startDate}:${name}`
  const format = toFormat(page?.eventType ?? null, page?.attendanceMode ?? null)
  const online = format === 'online'
  const street = page?.street ?? null
  const state = parseUfFromStreet(street) ?? (page?.region ? parseUfFromStreet(page.region) : null)
  const country = page?.country ? page.country.trim().toUpperCase() : undefined

  const notes: string[] = []
  if (!page) notes.push('página do evento não lida: formato, local e imagem vêm só do feed iCal')
  if (record.start && !record.start.timezone && !record.start.utc && !record.start.dateOnly) {
    // A floating DTSTART has no offset: the clock is dropped instead of guessed at.
    notes.push('DTSTART sem TZID e sem Z: o horário foi descartado e a data ficou sem hora')
  }
  if (page && !page.eventType) notes.push('a página não publica eventType: formato inferido do JSON-LD')
  if (state && !page?.region) notes.push('UF não é publicada pelo Meetup; lida do endereço do local')
  if (page?.offer) notes.push('preço lido de offers no JSON-LD, não de feeSettings do Apollo')
  notes.push('sem CFP, sem redes do organizador e sem link externo de ingressos na fonte')

  const sources: CandidateEvent['sources'] = [
    { provider: PROVIDER, url: context.feedUrl, fetchedAt: context.fetchedAt },
  ]
  if (context.pageUrl) {
    sources.push({ provider: PROVIDER, url: context.pageUrl, fetchedAt: context.fetchedAt })
  }

  const links: CandidateLink[] = []
  if (isUrl(pageUrl)) links.push({ title: 'Página do evento', url: pageUrl })
  const groupUrl = `${ORIGIN}/${context.group}/`
  links.push({ title: 'Grupo no Meetup', url: groupUrl })

  return {
    externalId,
    name,
    startDate,
    endDate,
    timezone: record.start?.timezone ?? undefined,
    status: toStatus(page, record, Boolean(startDate)),
    format,
    city: online ? null : page?.city ?? null,
    state: online ? null : state,
    country,
    venue: online ? null : page?.venueName ?? street ?? record.location,
    isFree: page?.offer ? page.offer.amount === 0 : undefined,
    price: page?.offer && page.offer.amount > 0
      ? { from: page.offer.amount, currency: page.offer.currency ?? undefined }
      : null,
    tickets: isUrl(pageUrl) ? { url: pageUrl } : null,
    image: page?.imageUrl
      ? { src: page.imageUrl, alt: `Imagem de ${name}`, credit: pageUrl ?? undefined }
      : null,
    categories: [],
    signals: [name, context.group, ...(page?.topics ?? [])],
    links,
    sources,
    notes,
  }
}

// --- fetch -----------------------------------------------------------------

/** 403/429/5xx on one group means the host is refusing: stop, do not hammer it. */
function isHostRefusal(status: number): boolean {
  return status === 403 || status === 429 || status >= 500
}

/**
 * Walks the curated groups, one request at a time. A group or a page that
 * refuses becomes a warning; a feed that answers with something that is not a
 * calendar becomes `shape-changed`, never an empty week.
 */
/** `groups` lets a test pin the walk; the run itself always widens the list
 * with whatever the content files already link. */
export interface MeetupOptions extends AdapterOptions {
  groups?: string[]
}

export async function fetchMeetup(options: MeetupOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const nowIso = stamp(now)
  const client = http(options)
  const limit = options.limit ?? MAX_CANDIDATES

  const warnings: AdapterResult['warnings'] = []
  const filtered: FilteredRecord[] = []
  const notes: string[] = []
  const candidates: CandidateEvent[] = []
  const seen = new Set<string>()
  let requests = 0
  let stopped = false

  const fromContent = options.groups ? [] : discoverGroupsFromContent(contentEventsDir())
  const groups = [...new Set([...(options.groups ?? []), ...fromContent, ...MEETUP_GROUPS])].sort()
  if (fromContent.length > 0) {
    notes.push(`content/events: ${fromContent.length} grupo(s) vindos do próprio conteúdo`)
  }

  const finish = (): AdapterResult => ({
    source: 'meetup',
    fetchedAt: nowIso,
    candidates,
    filtered,
    warnings,
    requests,
    notes,
  })

  if (groups.length === 0) {
    warnings.push({
      code: 'needs-curation',
      message: 'nenhum grupo conhecido: adicione um urlname em MEETUP_GROUPS depois de conferir que /events/ical/ responde 200',
    })
    return finish()
  }

  for (const group of groups) {
    if (stopped) break
    if (candidates.length >= limit) {
      notes.push(`limite de ${limit} candidatos atingido; grupos restantes ignorados`)
      break
    }

    const feedUrl = `${ORIGIN}/${group}/events/ical/`
    requests += 1
    let feed: Response
    try {
      feed = await client(feedUrl, { headers: { accept: 'text/calendar, text/plain;q=0.9' } })
    }
    catch (error) {
      warnings.push({
        code: 'blocked',
        url: feedUrl,
        message: `falha de rede no feed: ${error instanceof Error ? error.message : String(error)}; parando o host`,
      })
      break
    }

    if (!feed.ok) {
      if (isHostRefusal(feed.status)) {
        warnings.push({
          code: 'blocked',
          url: feedUrl,
          message: `HTTP ${feed.status}; o Meetup recusou o host, os grupos restantes não foram tentados`,
        })
        break
      }
      warnings.push({
        code: 'partial',
        url: feedUrl,
        message: `feed respondeu HTTP ${feed.status}; o grupo ${group} foi pulado`,
      })
      continue
    }

    const body = await feed.text().catch(() => '')
    const events = parseIcalCalendar(body)
    if (events === null) {
      warnings.push({
        code: 'shape-changed',
        url: feedUrl,
        message: 'a resposta não é um VCALENDAR; o feed mudou de formato ou veio uma página de desafio',
      })
      continue
    }
    if (events.length === 0) {
      warnings.push({
        code: 'zero-results',
        url: feedUrl,
        message: `o feed de ${group} é um calendário válido sem nenhum VEVENT`,
      })
      continue
    }

    notes.push(`${group}: ${events.length} VEVENT(s) no feed`)
    let built = 0

    for (const event of events) {
      if (candidates.length >= limit) {
        notes.push(`limite de ${limit} candidatos atingido em ${group}`)
        break
      }

      const recordUrl = isUrl(event.url)
      let page: MeetupEventPage | null = null
      let pageUrl: string | null = null

      if (recordUrl) {
        requests += 1
        try {
          const response = await client(recordUrl, { headers: { accept: 'text/html' } })
          if (!response.ok) {
            if (isHostRefusal(response.status)) {
              warnings.push({
                code: 'blocked',
                url: recordUrl,
                message: `HTTP ${response.status} na página do evento; o Meetup recusou o host e a execução parou`,
              })
              stopped = true
              break
            }
            warnings.push({
              code: 'partial',
              url: recordUrl,
              message: `página do evento respondeu HTTP ${response.status}; o candidato fica só com o feed`,
            })
          }
          else {
            page = parseEventPage(await response.text())
            pageUrl = recordUrl
            if (!page) {
              warnings.push({
                code: 'shape-changed',
                url: recordUrl,
                message: 'a página respondeu mas não trouxe um bloco JSON-LD Event',
              })
            }
          }
        }
        catch (error) {
          warnings.push({
            code: 'partial',
            url: recordUrl,
            message: `página do evento falhou: ${error instanceof Error ? error.message : String(error)}`,
          })
        }
      }
      else {
        notes.push(`${group}: VEVENT sem URL (${event.summary || 'sem SUMMARY'}) não pôde ser enriquecido`)
      }

      const candidate = toMeetupCandidate(event, page, {
        fetchedAt: nowIso,
        group,
        feedUrl,
        pageUrl,
      })
      if (!candidate) {
        filtered.push({
          name: event.summary || `(VEVENT sem SUMMARY em ${group})`,
          reason: 'sem nome ou sem data utilizável no feed',
        })
        continue
      }
      if (seen.has(candidate.externalId)) {
        filtered.push({ name: candidate.name, reason: 'já visto nesta execução' })
        continue
      }
      seen.add(candidate.externalId)
      candidates.push(candidate)
      built += 1
    }

    if (stopped) break
    if (built === 0) {
      warnings.push({
        code: 'shape-changed',
        url: feedUrl,
        message: `${events.length} VEVENT(s) no feed de ${group} e nenhum com SUMMARY e DTSTART utilizáveis`,
      })
    }
  }

  if (candidates.length === 0) {
    warnings.push({
      code: 'zero-results',
      message: `nenhum candidato dos ${groups.length} grupo(s) conhecido(s); a lista curada ou os feeds mudaram`,
    })
  }

  return finish()
}

export const meetupAdapter = {
  name: 'meetup',
  description: 'Meetup per curated group: /events/ical/ feed plus each event page JSON-LD',
  fetch: fetchMeetup,
}
