/**
 * DevOpsDays Brazil, read from the community's own repository.
 *
 * `devopsdays/devopsdays-web` is the source of truth behind devopsdays.org: one
 * `data/events/<year>/<city>/main.yml` per edition, committed by that edition's
 * organisers. Reading it is a public GitHub API listing plus raw YAML — no HTML,
 * no scraping, no terms problem.
 *
 * Discovery boundary: the city directory names are slugs, and the repository has
 * no country field. `BR_CITY_SLUGS` is the curated list of Brazilian slugs; a new
 * Brazilian city is added there when devopsdays.org announces it (the listing is
 * what tells us it appeared). `coordinates` then confirms the event really is in
 * Brazil before a candidate is emitted.
 */

import { parse as parseYaml } from 'yaml'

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

const ORG = 'devopsdays'
const REPO = 'devopsdays-web'
const BRANCH = 'main'
const API_ROOT = `https://api.github.com/repos/${ORG}/${REPO}/contents/data/events`
const RAW_ROOT = `https://raw.githubusercontent.com/${ORG}/${REPO}/${BRANCH}/data/events`
const PROVIDER = 'devopsdays.org'
const MAX_CANDIDATES = 40

/**
 * Brazilian city slugs seen in `data/events/<year>/`. Extend when
 * devopsdays.org announces a city that is missing here.
 */
export const BR_CITY_SLUGS: readonly string[] = [
  'aracaju',
  'belem',
  'belo-horizonte',
  'brasilia',
  'campinas',
  'caxias-do-sul',
  'curitiba',
  'feira-de-santana',
  'florianopolis',
  'fortaleza',
  'goiania',
  'joao-pessoa',
  'juiz-de-fora',
  'londrina',
  'maceio',
  'manaus',
  'natal',
  'porto-alegre',
  'recife',
  'ribeirao-preto',
  'rio-de-janeiro',
  'salvador',
  'santa-maria',
  'santos',
  'sao-paulo',
  'uberlandia',
  'vitoria',
]

/** Rough bounding box of Brazil; used to confirm a `coordinates` value. */
const BRAZIL_BOUNDS = { minLat: -34.1, maxLat: 5.4, minLon: -74.1, maxLon: -34.6 }

export interface Coordinates {
  latitude: number
  longitude: number
}

/** `"-8.054505464592129, -34.902106782252645"` -> numbers, or `null` when unusable. */
export function parseCoordinates(raw: unknown): Coordinates | null {
  if (typeof raw !== 'string') return null
  const match = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(raw)
  if (!match?.[1] || !match[2]) return null
  const latitude = Number(match[1])
  const longitude = Number(match[2])
  if (Number.isNaN(latitude) || Number.isNaN(longitude)) return null
  return { latitude, longitude }
}

/** Brazil (or the configured slug) as far as this adapter can tell. */
export function isBrazilianEvent(citySlug: string, coordinates: Coordinates | null): boolean {
  if (coordinates) {
    const { latitude, longitude } = coordinates
    const inside =
      latitude >= BRAZIL_BOUNDS.minLat &&
      latitude <= BRAZIL_BOUNDS.maxLat &&
      longitude >= BRAZIL_BOUNDS.minLon &&
      longitude <= BRAZIL_BOUNDS.maxLon
    if (inside) return true
  }
  return BR_CITY_SLUGS.includes(citySlug)
}

/** `2026-12-12T08:00:00-03:00`, `2026-12-12`, or a `Date` from a YAML 1.1 reader. */
export function toIsoDate(value: unknown): string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString()
  }
  if (typeof value !== 'string') return null
  // Organisers do write `T8:00:00-03:00`. Zero-padding the hour is a formatting
  // repair of the same instant, never a guess at a different one.
  const trimmed = value.trim().replace(/T(\d):/, 'T0$1:')
  if (!/^\d{4}-\d{2}-\d{2}(?:T[\d:.]+(?:Z|[+-]\d{2}:\d{2})?)?$/.test(trimmed)) return null
  const parsed = Date.parse(trimmed)
  if (Number.isNaN(parsed)) return null
  return trimmed
}

/** Uppercase two-letter state from a Brazilian address tail, e.g. `Recife - PE, 52010-210`. */
export function parseState(address: unknown): string | null {
  if (typeof address !== 'string') return null
  const matches = [...address.matchAll(/[-\u2013,\s]([A-Z]{2})(?=[,\s]|$)/g)]
  const last = matcher => matcher[1]
  const candidate = matches.length > 0 ? last(matches[matches.length - 1]!) : null
  return candidate ?? null
}

function field(source: Record<string, unknown>, key: string): unknown {
  return source[key]
}

export interface DevopsdaysParseContext {
  citySlug: string
  fetchedAt: string
  /** Year of the run, so a date-less edition from the current year is not a discovery. */
  nowYear?: number
}

export type DevopsdaysParseResult =
  | { kind: 'candidate'; candidate: CandidateEvent }
  | { kind: 'filtered'; filtered: FilteredRecord }

/**
 * One `main.yml` -> one candidate (or a recorded reason to drop it). Pure: the
 * fixture tests call this directly with the repository's own YAML.
 */
export function parseDevopsdaysEvent(
  yamlSource: string,
  context: DevopsdaysParseContext,
): DevopsdaysParseResult {
  const data = (parseYaml(yamlSource) ?? {}) as Record<string, unknown>
  const year = typeof data.year === 'string' ? Number(data.year) : Number(data.year ?? 0)
  const city = typeof data.city === 'string' ? data.city.trim() : ''
  const citySlug = context.citySlug
  const label = city || citySlug
  const eventYear = Number.isFinite(year) && year > 0 ? year : null

  if (data.cancel === 'true' || data.cancel === true) {
    return { kind: 'filtered', filtered: { name: `DevOpsDays ${label}`, reason: 'edição cancelada na fonte' } }
  }

  const coordinates = parseCoordinates(field(data, 'coordinates'))
  if (!isBrazilianEvent(citySlug, coordinates)) {
    return {
      kind: 'filtered',
      filtered: { name: `DevOpsDays ${label}`, reason: 'fora do Brasil pela coordenada/slug' },
    }
  }

  const startDate = toIsoDate(field(data, 'startdate'))
  const endDate = toIsoDate(field(data, 'enddate'))
  const pageYear = eventYear ?? (startDate ? Number(startDate.slice(0, 4)) : new Date().getUTCFullYear())

  if (!startDate && context.nowYear !== undefined && pageYear <= context.nowYear) {
    // A stub for a year that is already running: devopsdays.org keeps the
    // directory, the edition never got a date. Announcing it as `tbd` in
    // December would be noise, so it is reported instead of written.
    return {
      kind: 'filtered',
      filtered: {
        name: `DevOpsDays ${label} ${pageYear}`,
        reason: 'edição sem data confirmada no ano corrente',
      },
    }
  }

  const name = `DevOpsDays ${label} ${pageYear}`
  const address = field(data, 'location_address')
  // devopsdays.org documents `location` as "defaults to city": only a venue that
  // says something the city does not is a venue.
  const rawLocation = typeof data.location === 'string' ? data.location.trim() : ''
  const venue = rawLocation && rawLocation !== label ? rawLocation : null
  const cfpUrl = typeof data.cfp_link === 'string' && data.cfp_link.trim() ? data.cfp_link.trim() : null
  const registrationUrl =
    typeof data.registration_link === 'string' && data.registration_link.trim()
      ? data.registration_link.trim()
      : null

  const c4p = cfpUrl
    ? {
        url: cfpUrl,
        startDate: toIsoDate(field(data, 'cfp_date_start')),
        endDate: toIsoDate(field(data, 'cfp_date_end')),
      }
    : null

  const tickets = registrationUrl ? { url: registrationUrl } : null

  const description = typeof data.description === 'string' ? data.description : ''
  const image = pickEventImage(data, pageYear, citySlug)

/**
 * The edition's own artwork, from the two asset fields main.yml publishes.
 *
 * `masthead_background` is a wide photo of the city and survives far more often
 * than `event_logo`: 9 of 13 logo paths answer 404 in the Brazilian set. The URL
 * is stored as published, the card falls back to its text variant when the file
 * moves, and `credit` keeps the welcome page so a curator can re-derive it.
 */
function pickEventImage(
  data: Record<string, unknown>,
  year: number,
  citySlug: string,
): CandidateImage | null {
  const base = `https://www.devopsdays.org/events/${year}-${citySlug}/`
  for (const key of ['masthead_background', 'event_logo']) {
    const value = data[key]
    if (typeof value !== 'string' || !value.trim()) continue
    const file = value.trim().replace(/^\/+/, '')
    return {
      src: `${base}${file}`,
      alt: `Imagem do DevOpsDays ${citySlug} ${year}`,
      credit: `${base}welcome/`,
    }
  }
  return null
}

  const candidate: CandidateEvent = {
    externalId: `${pageYear}-${citySlug}`,
    name,
    startDate,
    endDate,
    editionYear: pageYear,
    timezone: 'America/Sao_Paulo',
    status: startDate ? 'confirmed' : 'tbd',
    format: 'in-person',
    city: label,
    state: parseState(address),
    country: 'BR',
    venue,
    categories: ['devops'],
    signals: [description],
    c4p,
    tickets,
    image,
    links: [
      {
        title: 'Website',
        url: `https://devopsdays.org/events/${pageYear}-${citySlug}/welcome/`,
      },
    ],
    sources: [
      {
        provider: PROVIDER,
        url: `${RAW_ROOT}/${pageYear}/${citySlug}/main.yml`,
        fetchedAt: context.fetchedAt,
      },
    ],
    notes: startDate ? [] : ['sem data confirmada na fonte; entra como tbd'],
  }

  return { kind: 'candidate', candidate }
}

interface GithubEntry {
  name: string
  type: string
}

async function listYear(
  fetchImpl: typeof fetch,
  year: number,
  requests: { count: number },
  warnings: AdapterResult['warnings'],
  token: string | undefined,
): Promise<GithubEntry[] | null> {
  const url = `${API_ROOT}/${year}`
  requests.count += 1
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'eventos-tech-ingest',
  }
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetchImpl(url, { headers })
  } catch (error) {
    warnings.push({
      code: 'blocked',
      url,
      message: `listing failed: ${error instanceof Error ? error.message : String(error)}`,
    })
    return null
  }

  if (response.status === 404) return []
  if (!response.ok) {
    warnings.push({
      code: 'blocked',
      url,
      message: `listing answered ${response.status}; unauthenticated GitHub allows 60 requests/hour, set GITHUB_TOKEN to raise it`,
    })
    return null
  }

  const payload = (await response.json()) as unknown
  if (!Array.isArray(payload)) {
    warnings.push({ code: 'blocked', url, message: 'listing was not a JSON array' })
    return null
  }
  return payload.filter(
    (entry): entry is GithubEntry =>
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as GithubEntry).name === 'string' &&
      (entry as GithubEntry).type === 'dir',
  )
}

/**
 * Runs the adapter. Never throws for a provider problem: a blocked or empty
 * source comes back as `warnings` so `run.ts` can shout instead of pretending
 * there are no Brazilian DevOpsDays.
 */
export async function fetchDevopsdays(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const nowIso = stamp(now)
  const fetchImpl = http(options)
  const limit = options.limit ?? MAX_CANDIDATES
  const token = process.env.GITHUB_TOKEN

  const requests = { count: 0 }
  const warnings: AdapterResult['warnings'] = []
  const filtered: FilteredRecord[] = []
  const candidates: CandidateEvent[] = []
  const notes: string[] = []

  const years = [now.getUTCFullYear(), now.getUTCFullYear() + 1]

  for (const year of years) {
    const entries = await listYear(fetchImpl, year, requests, warnings, token)
    if (!entries) continue
    if (entries.length === 0) {
      notes.push(`nenhum diretório de eventos em data/events/${year}`)
      continue
    }

    const wanted = entries.filter(entry => BR_CITY_SLUGS.includes(entry.name))
    notes.push(`${year}: ${entries.length} cidade(s) no repo, ${wanted.length} brasileira(s) conhecida(s)`)

    for (const entry of wanted) {
      if (candidates.length >= limit) {
        notes.push(`limite de ${limit} candidatos atingido em ${year}; resto ignorado`)
        break
      }
      const url = `${RAW_ROOT}/${year}/${entry.name}/main.yml`
      requests.count += 1
      let response: Response
      try {
        response = await fetchImpl(url)
      } catch (error) {
        warnings.push({
          code: 'partial',
          url,
          message: `main.yml failed: ${error instanceof Error ? error.message : String(error)}`,
        })
        continue
      }
      if (!response.ok) {
        warnings.push({ code: 'partial', url, message: `main.yml answered ${response.status}` })
        continue
      }
      const parsed = parseDevopsdaysEvent(await response.text(), {
        citySlug: entry.name,
        fetchedAt: nowIso,
        nowYear: now.getUTCFullYear(),
      })
      if (parsed.kind === 'filtered') filtered.push(parsed.filtered)
      else candidates.push(parsed.candidate)
    }
  }

  if (candidates.length === 0) {
    warnings.push({
      code: 'zero-results',
      url: `${API_ROOT}/${years[0]}`,
      message: `no Brazilian DevOpsDays found for ${years.join('/')}; the repository layout or the city list changed`,
    })
  }

  return {
    source: 'devopsdays',
    fetchedAt: nowIso,
    candidates,
    filtered,
    warnings,
    requests: requests.count,
    notes,
  }
}

export interface DevopsdaysAdapter {
  name: 'devopsdays'
  description: string
  fetch: typeof fetchDevopsdays
}

export const devopsdaysAdapter: DevopsdaysAdapter = {
  name: 'devopsdays',
  description: 'Brazilian DevOpsDays editions from devopsdays/devopsdays-web data/events',
  fetch: fetchDevopsdays,
}
