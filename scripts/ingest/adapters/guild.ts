/**
 * Guild (guild.host) — Brazilian community events from the platform's public
 * JSON API.
 *
 * The web app answers HTML for every route, so the API was found the way the app
 * finds it: `/api/docs` renders a Scalar reference pointing at
 * `/api/openapi.json`, and that OpenAPI document (read 2026-12-02) declares a
 * Hono app under `/api/next/`:
 *
 *   GET /api/next/{guild}/events/upcoming?first=5   -> a Guild's next events
 *   GET /api/next/{guild}/events?first=5            -> a Guild's events, newest first
 *
 * Both answer 200 without auth. `first` is capped at 5 by the provider (a larger
 * value is truncated, not rejected), so 5 is the page size this adapter asks for.
 * There is no country or city filter: the listing exposes `timeZone` and, for an
 * in-person event, the venue's GeoJSON point — those are the Brazilian signals
 * used here, with `BR_GUILD_SLUGS` as the discovery boundary.
 *
 * What the public payload does NOT state: the venue name and the city. The
 * OpenAPI schema documents the street address as "returned only when the request
 * includes a valid OAuth access token", the page's own JSON-LD `PostalAddress`
 * renders `addressLocality: null`, and the event page prints `locationPreview`
 * with empty fields (verified on dados-in-rio-kkubdu, 2026-12-02). So `city` and
 * `venue` stay null with a note instead of being guessed from the time zone;
 * `normalize.ts` then reports an in-person candidate without a city as invalid
 * instead of a curator reading a made-up place.
 *
 * `BR_GUILD_SLUGS` is the evidence, not a guess: on 2026-12-02 every one of the
 * 333 top-level Guild URLs in https://guild.host/sitemap-guilds.xml was asked
 * for its 5 newest events (`first=5`), and exactly these 18 answered with at
 * least one event in a Brazilian time zone. A new Brazilian community is added
 * here when it appears in the guild sitemap and passes the same check.
 */

import type { EventFormat } from '../../../shared/event-schema'
import {
  type AdapterOptions,
  type AdapterResult,
  type CandidateEvent,
  type CandidateImage,
  type FilteredRecord,
  clock,
  http,
  stamp,
} from '../types'

const API_ROOT = 'https://guild.host/api/next'
const PROVIDER = 'guild.host'
/** The provider caps `first` at 5; asking for more is a silent truncation. */
const PAGE_SIZE = 5
const MAX_CANDIDATES = 60

/**
 * Brazilian Guilds (guild.host URL slugs) seen serving events in a Brazilian
 * time zone. Extend when a Brazilian community joins the platform.
 */
export const BR_GUILD_SLUGS: readonly string[] = [
  'clojure-br',
  'devs-java-girl',
  'elixircarajas',
  'elug-ce',
  'hack-in-rio',
  'js-builders-by-webcrumbs',
  'jsconfbr',
  'menina-de-cybersec',
  'nerdzao',
  'nodebr',
  'nodebr-s-o-paulo',
  'phprio',
  'react-goiania',
  'sociedade-pinguim',
  'soujava',
  'techinrio',
  'thasfin-community',
  'unicorn-tech',
]

/**
 * IANA zones the platform uses for Brazilian events. `America/Sao_Paulo` covers
 * most of them; the others are the regional zones a Brazilian organiser can pick
 * in the event form. Portugal's `Europe/Lisbon` and Angola's `Africa/Luanda` are
 * deliberately absent: same language, different country.
 */
export const BR_TIMEZONES: readonly string[] = [
  'America/Araguaina',
  'America/Bahia',
  'America/Belem',
  'America/Boa_Vista',
  'America/Campo_Grande',
  'America/Cuiaba',
  'America/Fortaleza',
  'America/Maceio',
  'America/Manaus',
  'America/Noronha',
  'America/Porto_Velho',
  'America/Recife',
  'America/Rio_Branco',
  'America/Santarem',
  'America/Sao_Paulo',
]

/** Rough bounding box of Brazil, used to confirm a venue point. */
const BRAZIL_BOUNDS = { minLat: -34.1, maxLat: 5.4, minLon: -74.1, maxLon: -34.6 }

export interface GuildCoordinates {
  latitude: number
  longitude: number
}

/** The venue object the public listing returns: a GeoJSON point, nothing else. */
export interface GuildVenue {
  address?: {
    location?: {
      geojson?: {
        type?: string
        coordinates?: unknown[]
      }
    } | null
  } | null
}

/** One node of `events.edges[]` in either listing response. */
export interface GuildEventNode {
  id?: string
  slug?: string
  prettyUrl?: string
  fullUrl?: string
  shortUrl?: string
  name?: string
  description?: string | null
  startAt?: string
  endAt?: string | null
  timeZone?: string
  visibility?: string
  hasVenue?: boolean | null
  hasExternalUrl?: boolean | null
  owner?: { __typename?: string, id?: string, name?: string } | null
  venue?: GuildVenue | null
  uploadedSocialCard?: { url?: string } | null
  generatedSocialCardURL?: string | null
}

/** `[longitude, latitude]` -> numbers, or `null` when the point is unusable. */
export function parseGuildCoordinates(venue: GuildVenue | null | undefined): GuildCoordinates | null {
  const raw = venue?.address?.location?.geojson?.coordinates
  if (!Array.isArray(raw) || raw.length < 2) return null
  const [longitude, latitude] = raw
  if (typeof longitude !== 'number' || typeof latitude !== 'number') return null
  if (Number.isNaN(longitude) || Number.isNaN(latitude)) return null
  return { latitude, longitude }
}

/**
 * Brazil by the venue point when the provider published a real one, or by the
 * event time zone. A point only ever confirms: the platform stores `[0, 0]` as a
 * placeholder (SouJava's `Encontro do SouJava em São Paulo - 13/5` carries it),
 * so an out-of-bounds point must not drop an event whose organiser chose a
 * Brazilian zone — the coordinates are the weaker fact here.
 */
export function isBrazilianEvent(
  timeZone: string | undefined,
  coordinates: GuildCoordinates | null,
): boolean {
  if (coordinates) {
    const { latitude, longitude } = coordinates
    const inside =
      latitude >= BRAZIL_BOUNDS.minLat &&
      latitude <= BRAZIL_BOUNDS.maxLat &&
      longitude >= BRAZIL_BOUNDS.minLon &&
      longitude <= BRAZIL_BOUNDS.maxLon
    if (inside) return true
  }
  return timeZone !== undefined && BR_TIMEZONES.includes(timeZone)
}

/**
 * The provider's two location flags: `hasVenue` for an in-person place,
 * `hasExternalUrl` for an online one. Both true is a hybrid; neither is an event
 * with no physical place, which the platform renders as an online event.
 */
export function formatOf(node: GuildEventNode): EventFormat {
  const inPerson = node.hasVenue === true
  const online = node.hasExternalUrl === true
  if (inPerson && online) return 'hybrid'
  if (inPerson) return 'in-person'
  return 'online'
}

/** The content schema's date pattern; anything else is parsed and re-written. */
const ISO_DATE_PATTERN =
  /^(?:\d{4}-\d{2}-\d{2}|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))$/

/** `2026-11-28T11:00:00+00:00` kept as published; other spellings normalised. */
export function toIsoTimestamp(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  if (ISO_DATE_PATTERN.test(trimmed)) return trimmed
  const parsed = Date.parse(trimmed)
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString()
}

/** The community's own artwork, when an uploaded card exists. */
function pickImage(node: GuildEventNode): CandidateImage | null {
  const src = node.uploadedSocialCard?.url
  if (typeof src !== 'string' || !/^https?:\/\//i.test(src)) return null
  return {
    src,
    alt: node.name ? `Card de ${node.name}` : undefined,
    credit: node.fullUrl,
  }
}

export interface GuildParseContext {
  fetchedAt: string
}

export type GuildParseResult =
  | { kind: 'candidate'; candidate: CandidateEvent }
  | { kind: 'filtered'; filtered: FilteredRecord }

/**
 * One listing node -> one candidate (or a recorded reason to drop it). Pure: the
 * tests call this directly with payloads the live API served.
 */
export function parseGuildEvent(node: GuildEventNode, context: GuildParseContext): GuildParseResult {
  const name = typeof node.name === 'string' ? node.name.trim() : ''
  const url = typeof node.fullUrl === 'string' && /^https?:\/\//i.test(node.fullUrl)
    ? node.fullUrl
    : null

  if (!name || !url) {
    return {
      kind: 'filtered',
      filtered: { name: name || '(sem nome)', reason: 'registro sem nome ou sem URL pública' },
    }
  }

  const coordinates = parseGuildCoordinates(node.venue)
  if (!isBrazilianEvent(node.timeZone, coordinates)) {
    return {
      kind: 'filtered',
      filtered: { name, reason: 'fora do Brasil pelo fuso/coordenada do venue' },
    }
  }

  const startDate = toIsoTimestamp(node.startAt)
  const endDate = toIsoTimestamp(node.endAt)
  const format = formatOf(node)
  const community = typeof node.owner?.name === 'string' && node.owner.name.trim()
    ? node.owner.name.trim()
    : PROVIDER

  const notes: string[] = []
  if (!startDate) {
    // The listing always carries `startAt`; an absence is a payload change, not
    // an undated edition, so the candidate is emitted as tbd and said out loud.
    notes.push('a listagem veio sem startAt; o evento entra como tbd')
  }
  const city = null
  if (format !== 'online') {
    notes.push(
      'cidade e venue não são públicos no guild.host (o endereço exige token OAuth); campos ficam nulos',
    )
  }

  const candidate: CandidateEvent = {
    externalId: node.prettyUrl ?? node.slug ?? url,
    name,
    startDate,
    endDate,
    timezone: node.timeZone,
    status: startDate ? 'confirmed' : 'tbd',
    format,
    city,
    state: null,
    country: 'BR',
    venue: null,
    categories: [],
    signals: [node.description ?? '', community],
    image: pickImage(node),
    links: [{ title: 'Evento no Guild', url }],
    sources: [{ provider: community, url, fetchedAt: context.fetchedAt }],
    notes,
  }

  return { kind: 'candidate', candidate }
}

interface GuildListingPayload {
  __typename?: string
  events?: { edges?: { node?: GuildEventNode }[] }
  edges?: { node?: GuildEventNode }[]
}

/** `{__typename, events:{edges}}` for both listings; `edges` straight is tolerated. */
export function parseGuildListing(payload: unknown): GuildEventNode[] | null {
  if (typeof payload !== 'object' || payload === null) return null
  const body = payload as GuildListingPayload
  const edges = Array.isArray(body.events?.edges) ? body.events.edges : body.edges
  if (!Array.isArray(edges)) return null
  return edges
    .map(edge => (typeof edge === 'object' && edge !== null ? edge.node : undefined))
    .filter((node): node is GuildEventNode => typeof node === 'object' && node !== null)
}

function listingUrl(slug: string, kind: 'upcoming' | 'all'): string {
  const path = kind === 'upcoming' ? 'events/upcoming' : 'events'
  return `${API_ROOT}/${encodeURIComponent(slug)}/${path}?first=${PAGE_SIZE}`
}

async function listGuild(
  fetchImpl: typeof fetch,
  slug: string,
  kind: 'upcoming' | 'all',
  requests: { count: number },
  warnings: AdapterResult['warnings'],
): Promise<GuildEventNode[]> {
  const url = listingUrl(slug, kind)
  requests.count += 1

  let response: Response
  try {
    response = await fetchImpl(url, { headers: { accept: 'application/json' } })
  }
  catch (error) {
    warnings.push({
      code: 'blocked',
      url,
      message: `falha de rede: ${error instanceof Error ? error.message : String(error)}`,
    })
    return []
  }

  if (response.status === 404) {
    warnings.push({ code: 'partial', url, message: 'guilda não existe mais neste slug' })
    return []
  }
  if (!response.ok) {
    warnings.push({ code: 'blocked', url, message: `HTTP ${response.status}` })
    return []
  }

  let payload: unknown
  try {
    payload = await response.json()
  }
  catch {
    warnings.push({ code: 'shape-changed', url, message: 'a resposta não é JSON' })
    return []
  }

  const nodes = parseGuildListing(payload)
  if (!nodes) {
    warnings.push({
      code: 'shape-changed',
      url,
      message: 'a resposta não tem events.edges[]; o formato da API mudou',
    })
    return []
  }
  return nodes
}

/**
 * Runs the adapter. Never throws for a provider problem: a blocked or empty
 * listing comes back as `warnings`, and `run.ts` shouts about a silent zero.
 */
export async function fetchGuild(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const fetchedAt = stamp(now)
  const fetchImpl = http(options)
  const limit = options.limit ?? MAX_CANDIDATES
  const includePast = options.includePast === true

  const requests = { count: 0 }
  const warnings: AdapterResult['warnings'] = []
  const filtered: FilteredRecord[] = []
  const candidates: CandidateEvent[] = []
  const notes: string[] = []
  const seen = new Set<string>()
  let missingCity = 0

  notes.push(
    `API pública /api/next/<guilda>/events: ${BR_GUILD_SLUGS.length} guilda(s) brasileira(s) curada(s), ${
      includePast ? 'próximos + últimos' : 'somente próximos'
    } eventos (o provider limita a 5 por página)`,
  )

  for (const slug of BR_GUILD_SLUGS) {
    if (candidates.length >= limit) {
      notes.push(`limite de ${limit} candidatos atingido; guias restantes ignoradas`)
      break
    }

    const kinds: ('upcoming' | 'all')[] = includePast ? ['upcoming', 'all'] : ['upcoming']
    let listed = 0

    for (const kind of kinds) {
      const nodes = await listGuild(fetchImpl, slug, kind, requests, warnings)
      if (nodes.length > 0) listed += nodes.length

      for (const node of nodes) {
        if (candidates.length >= limit) break
        const parsed = parseGuildEvent(node, { fetchedAt })
        if (parsed.kind === 'filtered') {
          filtered.push(parsed.filtered)
          continue
        }
        const key = parsed.candidate.externalId
        if (seen.has(key)) continue
        seen.add(key)
        if (parsed.candidate.format !== 'online' && parsed.candidate.city === null) missingCity += 1
        candidates.push(parsed.candidate)
      }
    }

    notes.push(`${slug}: ${listed} evento(s) na listagem pública`)
  }

  if (missingCity > 0) {
    warnings.push({
      code: 'partial',
      message:
        `${missingCity} evento(s) presencial(is)/híbrido(s) sem cidade: o guild.host só publica o endereço com token OAuth, então city/venue ficam nulos e a validação do schema os recusa`,
    })
  }

  if (candidates.length === 0) {
    warnings.push({
      code: 'zero-results',
      url: listingUrl(BR_GUILD_SLUGS[0] ?? 'nodebr', 'upcoming'),
      message:
        'nenhum evento brasileiro encontrado nas guildas curadas; a API mudou de formato, as guildas saíram do ar ou não há evento publicado',
    })
  }

  return {
    source: 'guild',
    fetchedAt,
    candidates,
    filtered,
    warnings,
    requests: requests.count,
    notes,
  }
}

export interface GuildAdapter {
  name: 'guild'
  description: string
  fetch: typeof fetchGuild
}

export const guildAdapter: GuildAdapter = {
  name: 'guild',
  description: 'Brazilian community events from guild.host public JSON API',
  fetch: fetchGuild,
}
