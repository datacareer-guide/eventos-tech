/**
 * Ingest layer tests. Every case here is deterministic and offline: adapters
 * receive a fake `fetch`, the clock is pinned, and the corpus is a throwaway
 * directory. A live call in this file would make the suite depend on GitHub,
 * Luma or Sessionize being up, which is exactly what a smoke alarm is for.
 */

import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

import { parseMarkdownFrontmatter } from '../scripts/events-validate'
import { eventFrontmatterStrictSchema } from '../shared/event-schema'
import {
  fetchDevopsdays,
  parseCoordinates,
  parseDevopsdaysEvent,
  parseState,
  toIsoDate,
} from '../scripts/ingest/adapters/devopsdays'
import { parseStateFromLocation, toCncfCandidate, toFormat } from '../scripts/ingest/adapters/cncf'
import {
  fetchLuma,
  hasTechSignal,
  parseDiscoverPayload,
  toLumaCandidate,
  toLumaRecord,
  toUf,
} from '../scripts/ingest/adapters/luma'
import {
  parseSessionizeDate,
  parseSessionizePage,
  toSessionizeCandidate,
} from '../scripts/ingest/adapters/sessionize'
import {
  buildFrontmatterInput,
  eventPath,
  eventSlugFor,
  eventYearFor,
  humanDatePtBr,
  planIngest,
  quoteIsoScalars,
  renderBody,
  renderEventFile,
  slugify,
  trimMillis,
  writePlannedEvents,
} from '../scripts/ingest/normalize'
import { formatReport, parseArgs, runIngest, zeroResultWarnings } from '../scripts/ingest/run'
import { http, resetHttpState, USER_AGENT, type CandidateEvent } from '../scripts/ingest/types'
import { imageFileName, transformImageUrl } from '../scripts/mirror-images'

const NOW = new Date('2026-12-02T12:00:00.000Z')
const FETCHED_AT = '2026-12-02T12:00:00.000Z'

const roots: string[] = []
afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

function fixtureRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'ingest-'))
  roots.push(root)
  return root
}

function candidate(overrides: Partial<CandidateEvent> = {}): CandidateEvent {
  return {
    externalId: 'fixture-1',
    name: 'DevOpsDays Recife 2026',
    startDate: '2026-12-12T08:00:00-03:00',
    endDate: '2026-12-12T18:00:00-03:00',
    timezone: 'America/Sao_Paulo',
    status: 'confirmed',
    format: 'in-person',
    city: 'Recife',
    state: 'PE',
    country: 'BR',
    venue: 'UNINASSAU Graças',
    categories: ['devops'],
    sources: [{ provider: 'devopsdays.org', url: 'https://example.test/recife', fetchedAt: FETCHED_AT }],
    ...overrides,
  }
}

/** Minimal Response stand-in; the adapters only read `ok`, `status`, `json`, `text`. */
function response(body: string, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => body,
    json: async () => JSON.parse(body) as unknown,
  } as Response
}

const RECIFE_YAML = `name: "2026-recife"
year: "2026"
city: "Recife"
coordinates: "-8.054505464592129, -34.902106782252645"
description: "O maior e melhor evento de cultura DevOps em linha reta do mundo!"
startdate: 2026-12-12T08:00:00-03:00
enddate: 2026-12-12T18:00:00-03:00
cfp_date_start: 2026-04-04T8:00:00-03:00
cfp_date_end: 2026-08-31T23:59:00-03:00
cfp_link: "https://talks.devopsdays.org/devopsdays-recife-2026/"
location: "UNINASSAU Graças - Bloco B, Auditório Roque de Brito"
location_address: "R. Guilherme Pinto, 400 - Derby, Recife - PE, 52010-210"
`

const LISBON_YAML = `name: "2026-lisboa"
year: "2026"
city: "Lisboa"
coordinates: "38.7223, -9.1393"
startdate: 2026-06-01T09:00:00+01:00
`

const STUB_YAML = `name: "2026-sao-paulo"
year: "2026"
city: "São Paulo"
startdate:
location: ""
`

describe('slug, year and path', () => {
  it('slugifies accents and punctuation into a dash slug', () => {
    expect(slugify('DevOpsDays Florianópolis 2027')).toBe('devopsdays-florianopolis-2027')
    expect(slugify('Construindo IA em Escala: da Engenharia ao Impacto')).toBe(
      'construindo-ia-em-escala-da-engenharia-ao-impacto',
    )
  })

  it('appends the year only when the name does not already carry it', () => {
    expect(eventSlugFor(candidate(), 2026)).toBe('devopsdays-recife-2026')
    expect(eventSlugFor(candidate({ name: 'DevOpsDays Recife' }), 2026)).toBe('devopsdays-recife-2026')
  })

  it('places a dateless tbd event in the edition year the provider declared', () => {
    const tbd = candidate({
      startDate: null,
      endDate: null,
      status: 'tbd',
      editionYear: 2027,
    })
    expect(eventYearFor(tbd, NOW)).toBe(2027)
    expect(eventYearFor(candidate(), NOW)).toBe(2026)
    expect(eventPath(2027, 'devopsdays-florianopolis-2027')).toBe(
      'content/events/2027/devopsdays-florianopolis-2027.md',
    )
  })

  it('writes an ISO date range in pt-BR', () => {
    expect(humanDatePtBr('2026-12-12', '2026-12-12')).toBe('12 de dezembro de 2026')
    expect(humanDatePtBr('2027-08-03', '2027-08-05')).toBe('3 a 5 de agosto de 2027')
    expect(humanDatePtBr('2026-12-31', '2027-01-02')).toBe('31 de dezembro a 2 de janeiro de 2027')
    expect(humanDatePtBr(null)).toBe('data ainda não anunciada')
  })

  it('strips milliseconds without moving the instant', () => {
    expect(trimMillis('2026-12-04T17:00:00.000Z')).toBe('2026-12-04T17:00:00Z')
    expect(trimMillis('2026-12-04T17:00:00-03:00')).toBe('2026-12-04T17:00:00-03:00')
    expect(trimMillis(null)).toBeNull()
  })
})

describe('frontmatter and file rendering', () => {
  it('normalizes categories through the canonical aliases and infers when absent', () => {
    const mapped = buildFrontmatterInput(candidate({ categories: ['DevOps', 'Kubernetes'] }), {
      slug: 'devopsdays-recife-2026',
      verifiedAt: '2026-12-02',
    })
    expect(mapped.categories).toEqual(['devops', 'cloud-native'])

    const inferred = buildFrontmatterInput(candidate({ categories: [], name: 'Workshop de Python' }), {
      slug: 'workshop-de-python-2026',
      verifiedAt: '2026-12-02',
    })
    expect(inferred.categories).toEqual(['python'])
  })

  it('falls back to community so a rendered event always has a category', () => {
    const frontmatter = buildFrontmatterInput(candidate({ categories: [], name: 'Encontro' }), {
      slug: 'encontro-2026',
      verifiedAt: '2026-12-02',
    })
    expect(frontmatter.categories).toEqual(['community'])
  })

  it('produces frontmatter the strict schema accepts', () => {
    const frontmatter = buildFrontmatterInput(candidate(), {
      slug: 'devopsdays-recife-2026',
      verifiedAt: '2026-12-02',
    })
    const parsed = eventFrontmatterStrictSchema.safeParse(frontmatter)
    expect(parsed.success).toBe(true)
    expect(frontmatter.verifiedAt).toBe('2026-12-02')
    expect(frontmatter.sources?.[0]?.provider).toBe('devopsdays.org')
  })

  it('renders an original pt-BR body that cites the provider instead of quoting it', () => {
    const frontmatter = eventFrontmatterStrictSchema.parse(
      buildFrontmatterInput(
        candidate({
          c4p: { url: 'https://talks.devopsdays.org/x/', endDate: '2026-08-31T23:59:00-03:00' },
          notes: [],
        }),
        { slug: 'devopsdays-recife-2026', verifiedAt: '2026-12-02' },
      ),
    )
    const body = renderBody(frontmatter, NOW)
    expect(body).toContain('12 de dezembro de 2026')
    expect(body).toContain('Recife, PE')
    // The provider copy is never reused, only cited.
    expect(body).not.toContain('O maior e melhor evento de cultura DevOps')
    expect(body).toContain('A chamada de propostas encerrou em 31 de agosto de 2026')
    expect(body).toContain('devopsdays.org')
  })

  it('round-trips the file with string dates, not Date objects', () => {
    const frontmatter = eventFrontmatterStrictSchema.parse(
      buildFrontmatterInput(candidate(), { slug: 'devopsdays-recife-2026', verifiedAt: '2026-12-02' }),
    )
    const source = renderEventFile(frontmatter, renderBody(frontmatter, NOW))
    const parsed = parseMarkdownFrontmatter(source)
    expect(parsed).not.toBeNull()
    expect(parsed!.data.startDate).toBe('2026-12-12T08:00:00-03:00')
    expect(typeof parsed!.data.startDate).toBe('string')
    expect(parsed!.data.slug).toBe('devopsdays-recife-2026')
    expect(eventFrontmatterStrictSchema.safeParse(parsed!.data).success).toBe(true)
  })

  it('quotes date-shaped scalars at any nesting depth', () => {
    const quoted = quoteIsoScalars('startDate: 2026-12-12\nc4p:\n  endDate: 2026-08-31\n')
    expect(quoted).toBe('startDate: "2026-12-12"\nc4p:\n  endDate: "2026-08-31"\n')
  })
})

describe('planIngest', () => {
  it('plans one file per new candidate and is idempotent on the second run', () => {
    const root = fixtureRoot()
    const first = planIngest([candidate()], { root, now: NOW })
    expect(first.planned).toHaveLength(1)
    expect(first.planned[0]!.path).toBe('content/events/2026/devopsdays-recife-2026.md')

    const written = writePlannedEvents(first)
    expect(written).toEqual(['content/events/2026/devopsdays-recife-2026.md'])

    const second = planIngest([candidate()], { root, now: NOW })
    expect(second.planned).toHaveLength(0)
    expect(second.duplicates).toHaveLength(1)
    expect(second.duplicates[0]!.reason).toContain('slug')
    expect(readFileSync(join(root, written[0]!), 'utf8')).toContain('devopsdays-recife-2026')
  })

  it('collapses two adapters reporting the same event into one file', () => {
    const root = fixtureRoot()
    const fromLuma = candidate({
      externalId: 'calev-1',
      sources: [{ provider: 'lu.ma', url: 'https://lu.ma/abc', fetchedAt: FETCHED_AT }],
    })
    const plan = planIngest([candidate(), fromLuma], { root, now: NOW })
    expect(plan.planned).toHaveLength(1)
    expect(plan.duplicates).toHaveLength(1)
  })

  it('reports a finished event instead of writing it', () => {
    const root = fixtureRoot()
    const plan = planIngest(
      [
        candidate({
          startDate: '2026-08-22T08:00:00-03:00',
          endDate: '2026-08-22T18:00:00-03:00',
        }),
      ],
      { root, now: NOW },
    )
    expect(plan.planned).toHaveLength(0)
    expect(plan.past).toHaveLength(1)
    expect(plan.past[0]!.reason).toContain('já terminou')
  })

  it('refuses a candidate the strict schema rejects, with the field named', () => {
    const root = fixtureRoot()
    const plan = planIngest([candidate({ status: 'confirmed', startDate: null })], {
      root,
      now: NOW,
    })
    expect(plan.planned).toHaveLength(0)
    expect(plan.invalid).toHaveLength(1)
    expect(plan.invalid[0]!.reason).toContain('startDate')
  })

  it('never overwrites an existing file it did not plan', () => {
    const root = fixtureRoot()
    writePlannedEvents(planIngest([candidate()], { root, now: NOW }))
    const before = readFileSync(join(root, 'content/events/2026/devopsdays-recife-2026.md'), 'utf8')
    const again = planIngest([candidate({ name: 'DevOpsDays Recife 2026' })], { root, now: NOW })
    expect(again.planned).toHaveLength(0)
    expect(readFileSync(join(root, 'content/events/2026/devopsdays-recife-2026.md'), 'utf8')).toBe(before)
  })
})

describe('ingestion I/O', () => {
  it('preserves a curator file created after planning', () => {
    const root = fixtureRoot()
    const plan = planIngest([candidate()], { root, now: NOW })
    expect(plan.planned).toHaveLength(1)
    const path = plan.planned[0]!.absolutePath
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, 'curator edit')

    expect(() => writePlannedEvents(plan)).toThrow(/EEXIST/)
    expect(readFileSync(path, 'utf8')).toBe('curator edit')
  })

  it('passes a bounded abort signal and identifies the project', async () => {
    resetHttpState()
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response('ok'))
    const deadline = vi.spyOn(AbortSignal, 'timeout')
    try {
      await http({ fetchImpl, throttleMs: 0, cacheTtlMs: 0 })('https://example.com', {
        headers: { accept: 'text/plain' },
      })
      expect(deadline).toHaveBeenCalledWith(15_000)
      expect(fetchImpl).toHaveBeenCalledTimes(1)

      const [, init] = fetchImpl.mock.calls[0]!
      const headers = init?.headers as Headers
      expect(headers.get('accept')).toBe('text/plain')
      expect(headers.get('user-agent')).toBe(USER_AGENT)
      expect(init?.signal).toBeInstanceOf(AbortSignal)
    } finally {
      deadline.mockRestore()
    }
  })

  it('reuses a cached GET and never caches a POST', async () => {
    resetHttpState()
    const fetchImpl = vi.fn<typeof fetch>()
      .mockImplementation(async () => new Response('payload', { headers: { 'content-type': 'text/plain' } }))
    const client = http({ fetchImpl, throttleMs: 0, cacheTtlMs: 60_000 })

    const first = await client('https://example.com/data')
    const second = await client('https://example.com/data')
    expect(await second.text()).toBe('payload')
    expect(second.headers.get('content-type')).toBe('text/plain')
    expect(first.status).toBe(200)
    expect(fetchImpl).toHaveBeenCalledTimes(1)

    await client('https://example.com/data', { method: 'POST' })
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('spaces requests to the same host', async () => {
    resetHttpState()
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response('ok'))
    const client = http({ fetchImpl, throttleMs: 60, cacheTtlMs: 0 })

    const started = Date.now()
    await client('https://one.example.com/a')
    await client('https://one.example.com/b')
    expect(Date.now() - started).toBeGreaterThanOrEqual(50)

    const otherHost = Date.now()
    await client('https://two.example.com/a')
    expect(Date.now() - otherHost).toBeLessThan(40)
  })

  it('carries the candidate image into the frontmatter', () => {
    const root = fixtureRoot()
    const plan = planIngest(
      [candidate({
        image: {
          src: 'https://example.test/logo.webp',
          alt: 'Logo do DevOpsDays Recife 2026',
          credit: 'https://example.test/recife',
        },
      })],
      { root, now: NOW },
    )
    expect(plan.planned[0]!.frontmatter.image).toEqual({
      src: 'https://example.test/logo.webp',
      alt: 'Logo do DevOpsDays Recife 2026',
      credit: 'https://example.test/recife',
    })
  })

  it('writes an ended event only when the backfill flag is on', () => {
    const root = fixtureRoot()
    const past = candidate({
      name: 'TDC Florianópolis 2025',
      startDate: '2025-06-11T09:00:00-03:00',
      endDate: '2025-06-13T19:00:00-03:00',
      city: 'Florianópolis',
      state: 'SC',
    })

    const withoutFlag = planIngest([past], { root, now: NOW })
    expect(withoutFlag.planned).toHaveLength(0)
    expect(withoutFlag.past).toHaveLength(1)

    const withFlag = planIngest([past], { root, now: NOW, includePast: true })
    expect(withFlag.planned).toHaveLength(1)
    expect(withFlag.planned[0]!.path).toContain('2025/')
    expect(withFlag.past).toHaveLength(0)
  })
})

describe('devopsdays adapter', () => {
  it('takes the edition artwork from the masthead, then the logo', () => {
    const withMasthead = RECIFE_YAML.replace(
      'name: "2026-recife"',
      'name: "2026-recife"\nmasthead_background: "background.jpg"\nevent_logo: "logo.png"',
    )
    const result = parseDevopsdaysEvent(withMasthead, {
      citySlug: 'recife',
      fetchedAt: FETCHED_AT,
      nowYear: 2026,
    })
    expect(result.kind).toBe('candidate')
    if (result.kind !== 'candidate') return
    expect(result.candidate.image).toEqual({
      src: 'https://www.devopsdays.org/events/2026-recife/background.jpg',
      alt: 'Imagem do DevOpsDays recife 2026',
      credit: 'https://www.devopsdays.org/events/2026-recife/welcome/',
    })

    const logoOnly = RECIFE_YAML
      .replace('name: "2026-recife"', 'name: "2026-recife"\nevent_logo: "logo.png"')
    const second = parseDevopsdaysEvent(logoOnly, {
      citySlug: 'recife',
      fetchedAt: FETCHED_AT,
      nowYear: 2026,
    })
    if (second.kind !== 'candidate') throw new Error('expected a candidate')
    expect(second.candidate.image?.src).toBe('https://www.devopsdays.org/events/2026-recife/logo.png')

    const without = parseDevopsdaysEvent(RECIFE_YAML, {
      citySlug: 'recife',
      fetchedAt: FETCHED_AT,
      nowYear: 2026,
    })
    if (without.kind !== 'candidate') throw new Error('expected a candidate')
    expect(without.candidate.image).toBeNull()
  })

  it('maps a main.yml into a validated candidate', () => {
    const result = parseDevopsdaysEvent(RECIFE_YAML, {
      citySlug: 'recife',
      fetchedAt: FETCHED_AT,
      nowYear: 2026,
    })
    expect(result.kind).toBe('candidate')
    if (result.kind !== 'candidate') return
    const { candidate: parsed } = result

    expect(parsed.name).toBe('DevOpsDays Recife 2026')
    expect(parsed.startDate).toBe('2026-12-12T08:00:00-03:00')
    expect(parsed.state).toBe('PE')
    expect(parsed.venue).toBe('UNINASSAU Graças - Bloco B, Auditório Roque de Brito')
    // `T8:00` in the source is zero-padded, not reinterpreted.
    expect(parsed.c4p?.startDate).toBe('2026-04-04T08:00:00-03:00')
    expect(parsed.sources[0]?.provider).toBe('devopsdays.org')
    expect(eventFrontmatterStrictSchema.safeParse(
      buildFrontmatterInput(parsed, { slug: 'devopsdays-recife-2026', verifiedAt: '2026-12-02' }),
    ).success).toBe(true)
  })

  it('drops a cancelled edition and one outside Brazil', () => {
    const cancelled = parseDevopsdaysEvent(`${RECIFE_YAML}cancel: "true"\n`, {
      citySlug: 'recife',
      fetchedAt: FETCHED_AT,
      nowYear: 2026,
    })
    expect(cancelled.kind).toBe('filtered')

    const abroad = parseDevopsdaysEvent(LISBON_YAML, {
      citySlug: 'lisboa',
      fetchedAt: FETCHED_AT,
      nowYear: 2026,
    })
    expect(abroad.kind).toBe('filtered')
  })

  it('drops a dateless stub from the current year but keeps a future edition as tbd', () => {
    const stub = parseDevopsdaysEvent(STUB_YAML, {
      citySlug: 'sao-paulo',
      fetchedAt: FETCHED_AT,
      nowYear: 2026,
    })
    expect(stub.kind).toBe('filtered')

    const nextYear = parseDevopsdaysEvent(STUB_YAML.replaceAll('2026', '2027'), {
      citySlug: 'sao-paulo',
      fetchedAt: FETCHED_AT,
      nowYear: 2026,
    })
    expect(nextYear.kind).toBe('candidate')
    if (nextYear.kind !== 'candidate') return
    expect(nextYear.candidate.status).toBe('tbd')
    expect(nextYear.candidate.editionYear).toBe(2027)
  })

  it('parses coordinates, states and only trustworthy dates', () => {
    expect(parseCoordinates('-8.05, -34.90')).toEqual({ latitude: -8.05, longitude: -34.9 })
    expect(parseCoordinates('not a coordinate')).toBeNull()
    expect(parseState('R. Guilherme Pinto, 400 - Derby, Recife - PE, 52010-210')).toBe('PE')
    expect(parseState('no state here')).toBeNull()
    expect(toIsoDate('2026-12-12T08:00:00-03:00')).toBe('2026-12-12T08:00:00-03:00')
    expect(toIsoDate('')).toBeNull()
    expect(toIsoDate('next tuesday')).toBeNull()
  })

  it('walks a fake GitHub listing through a fake raw fetch', async () => {
    const seen: string[] = []
    const fetchImpl = (async (input: string | URL) => {
      const url = String(input)
      seen.push(url)
      if (url.includes('/contents/data/events/2026')) {
        return response(JSON.stringify([{ name: 'recife', type: 'dir' }, { name: 'lisboa', type: 'dir' }]))
      }
      if (url.includes('/contents/data/events/2027')) return response('[]')
      if (url.endsWith('/recife/main.yml')) return response(RECIFE_YAML)
      return response('not found', 404)
    }) as unknown as typeof fetch

    const result = await fetchDevopsdays({ now: NOW, fetchImpl, throttleMs: 0 })
    expect(result.source).toBe('devopsdays')
    expect(result.candidates).toHaveLength(1)
    expect(result.candidates[0]!.name).toBe('DevOpsDays Recife 2026')
    expect(result.warnings).toHaveLength(0)
    expect(result.requests).toBe(3)
    expect(seen.some(url => url.endsWith('/2026/recife/main.yml'))).toBe(true)
  })

  it('warns loudly when the listing is blocked', async () => {
    const fetchImpl = (async () => response('rate limited', 403)) as unknown as typeof fetch
    const result = await fetchDevopsdays({ now: NOW, fetchImpl, throttleMs: 0 })
    expect(result.candidates).toHaveLength(0)
    expect(result.warnings.some(warning => warning.code === 'blocked')).toBe(true)
    expect(result.warnings.some(warning => warning.code === 'zero-results')).toBe(true)
  })
})

describe('cncf adapter', () => {
  const chapter = { id: 410, title: 'KCD Brasil', city: 'São Paulo', state: 'SP', country: 'BR' }

  it('maps a Bevy event payload onto a candidate', () => {
    const parsed = toCncfCandidate(
      {
        id: 12781,
        title: 'KCD São Paulo 2026',
        start_date: '2026-09-26T11:00:00Z',
        end_date: '2026-09-26T21:00:00Z',
        event_timezone: 'America/Sao_Paulo',
        audience_type: 'IN_PERSON',
        static_url: 'https://community.cncf.io/e/mgmt6f/',
        description: 'Um dia de conteúdo cloud native.',
      },
      { chapter, fetchedAt: FETCHED_AT },
    )
    expect(parsed).not.toBeNull()
    expect(parsed!.name).toBe('KCD São Paulo 2026')
    expect(parsed!.format).toBe('in-person')
    expect(parsed!.city).toBe('São Paulo')
    expect(parsed!.sources[0]!.url).toBe('https://community.cncf.io/e/mgmt6f/')
    expect(eventFrontmatterStrictSchema.safeParse(
      buildFrontmatterInput(parsed!, { slug: 'kcd-sao-paulo-2026', verifiedAt: '2026-12-02' }),
    ).success).toBe(true)
  })

  it('rejects a payload without id or title', () => {
    expect(toCncfCandidate({ title: '' }, { chapter, fetchedAt: FETCHED_AT })).toBeNull()
  })

  it('reads the audience type and the chapter state', () => {
    expect(toFormat('VIRTUAL')).toBe('online')
    expect(toFormat('HYBRID')).toBe('hybrid')
    expect(toFormat(null)).toBe('in-person')
    expect(parseStateFromLocation('São Paulo, SP (BR)')).toBe('SP')
    expect(parseStateFromLocation('Online (US)')).toBeNull()
  })
})

describe('luma adapter', () => {
  const API_ENTRY = {
    api_id: 'evt-1',
    event: {
      name: 'Nuvia Data Platform Day 2026',
      url: '14tpyozq',
      start_at: '2026-12-02T11:30:00.000Z',
      end_at: '2026-12-02T15:00:00.000Z',
      timezone: 'America/Sao_Paulo',
      location_type: 'offline',
      cover_url: 'https://images.lumacdn.com/uploads/3b/cover.jpg',
      social_image_url: 'https://images.lumacdn.com/event-social/7j/social.png',
      hide_rsvp: false,
      waitlist_status: 'active',
      geo_address_info: {
        city: 'São Paulo',
        region: 'São Paulo',
        address: 'Escritório Aliança',
      },
    },
  }

  it('maps an API entry into a candidate with image, UF and no currency', () => {
    const record = toLumaRecord(API_ENTRY)
    expect(record).not.toBeNull()
    if (!record) return

    expect(record.city).toBe('São Paulo')
    expect(record.region).toBe('São Paulo')

    const candidate = toLumaCandidate(record, {
      fetchedAt: FETCHED_AT,
      sourceUrl: 'https://api.lu.ma/discover/get-paginated-events?place_slug=saopaulo',
    })

    expect(candidate.startDate).toBe('2026-12-02T11:30:00.000Z')
    expect(candidate.timezone).toBe('America/Sao_Paulo')
    expect(candidate.state).toBe('SP')
    expect(candidate.format).toBe('in-person')
    expect(candidate.venue).toBe('Escritório Aliança')
    expect(candidate.image?.src).toBe('https://images.lumacdn.com/uploads/3b/cover.jpg')
    expect(candidate.image?.credit).toBe('https://lu.ma/14tpyozq')
    expect(candidate.price).toBeUndefined()
    expect(candidate.sources[0]?.provider).toBe('lu.ma')
    expect(candidate.notes?.join(' ')).toContain('moeda')
  })

  it('maps an online event without city or venue', () => {
    const record = toLumaRecord({
      event: {
        name: 'Meetup online',
        url: 'abc',
        start_at: '2026-12-09T23:00:00.000Z',
        location_type: 'online',
        geo_address_info: { city: 'São Paulo', region: 'SP' },
      },
    })
    if (!record) throw new Error('expected a record')
    const candidate = toLumaCandidate(record, { fetchedAt: FETCHED_AT, sourceUrl: 'x' })
    expect(candidate.format).toBe('online')
    expect(candidate.city).toBeNull()
    expect(candidate.state).toBeNull()
    expect(candidate.venue).toBeNull()
  })

  it('returns null instead of throwing when the payload shape changes', () => {
    expect(parseDiscoverPayload({ nope: true })).toBeNull()
    expect(parseDiscoverPayload(null)).toBeNull()
    expect(toLumaRecord({ event: { name: 'sem data', url: 'x' } })).toBeNull()
  })

  it('walks both places, pages once and drops duplicates', async () => {
    const seen: string[] = []
    const fetchImpl = (async (input: string | URL) => {
      const url = String(input)
      seen.push(url)
      if (url.includes('pagination_cursor=')) {
        return response(JSON.stringify({ entries: [API_ENTRY], has_more: false, next_cursor: null }))
      }
      return response(JSON.stringify({ entries: [API_ENTRY], has_more: true, next_cursor: 'next-1' }))
    }) as unknown as typeof fetch

    const result = await fetchLuma({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })
    expect(result.source).toBe('luma')
    // The same event from two places is kept once.
    expect(result.candidates).toHaveLength(1)
    expect(result.filtered.length).toBeGreaterThan(0)
    expect(seen.some(url => url.includes('place_slug=saopaulo'))).toBe(true)
    expect(seen.some(url => url.includes('place_slug=rio'))).toBe(true)
  })

  it('reports a blocked place and a changed payload instead of an empty week', async () => {
    const blocked = (async () => response('nope', 403)) as unknown as typeof fetch
    const denied = await fetchLuma({ now: NOW, fetchImpl: blocked, throttleMs: 0, cacheTtlMs: 0 })
    expect(denied.candidates).toHaveLength(0)
    expect(denied.warnings.every(warning => warning.code === 'blocked')).toBe(true)

    const changed = (async () => response(JSON.stringify({ items: [] }))) as unknown as typeof fetch
    const shifted = await fetchLuma({ now: NOW, fetchImpl: changed, throttleMs: 0, cacheTtlMs: 0 })
    expect(shifted.warnings.some(warning => warning.code === 'shape-changed')).toBe(true)
  })

  it('keeps a tech signal and drops a clinic workshop that only ends in -ia', () => {
    expect(hasTechSignal('DevOpsDays Floripa 2027')).toBe(true)
    expect(hasTechSignal('Python Brasil 2026')).toBe(true)
    expect(hasTechSignal('Hackathon BLIS II')).toBe(true)
    expect(hasTechSignal('[Oficina] Defina seu posicionamento e atraia os pacientes certos')).toBe(false)
    expect(hasTechSignal('Brunch & Beyond: Pessoas à mesa')).toBe(false)
    expect(hasTechSignal('Festa Audição Exclusiva')).toBe(false)
  })

  it('maps Brazilian region names to UF codes and refuses the unknown', () => {
    expect(toUf('São Paulo')).toBe('SP')
    expect(toUf('Rio de Janeiro')).toBe('RJ')
    expect(toUf('sp')).toBe('SP')
    expect(toUf('Lisboa')).toBeNull()
    expect(toUf(null)).toBeNull()
  })
})


describe('sessionize adapter', () => {
  const PAGE = `<html><head>
    <title>DevOpsDays Floripa 2026: Call for Speakers @ Sessionize.com</title>
    <meta property="og:title" content="DevOpsDays Floripa 2026: Call for Speakers" />
  </head><body>
    <span class="badge badge-default">finished 39 days ago</span>
    <div class="font-bold text-navy"> event date </div>
    <h2 class="no-margins">24 Oct 2026</h2>
    <div class="font-bold text-navy"> location </div>
    <h2 class="no-margins"> <span class="block">SC-401, 9301, Florianópolis - SC</span>
      <span class="block">Florianópolis, Brazil</span> </h2>
    <div class="font-bold text-navy"> website </div>
    <h2 class="no-margins ellipsis"><a href="https://devopsdays.org/events/2026-florianopolis/welcome/">devopsdays.org</a></h2>
  </body></html>`

  it('reads the CFP page facts a candidate needs', () => {
    const page = parseSessionizePage(PAGE)
    expect(page).not.toBeNull()
    expect(page!.name).toBe('DevOpsDays Floripa 2026')
    expect(page!.eventDate).toBe('2026-10-24')
    expect(page!.website).toBe('https://devopsdays.org/events/2026-florianopolis/welcome/')
    expect(page!.location).toContain('Florianópolis')
    expect(page!.finished).toBe(true)
  })

  it('parses the date spellings Sessionize prints', () => {
    expect(parseSessionizeDate('24 Oct 2026')).toBe('2026-10-24')
    expect(parseSessionizeDate('3 de agosto de 2027')).toBe('2027-08-03')
    expect(parseSessionizeDate('someday')).toBeNull()
  })

  it('drops a finished call and keeps an open one as an announced candidate', () => {
    const finished = toSessionizeCandidate(
      { name: 'DevOpsDays Floripa 2026', eventDate: '2026-10-24', location: 'Florianópolis, Brazil', website: null, finished: true },
      { url: 'https://sessionize.com/devopsdays-floripa26/', fetchedAt: FETCHED_AT },
    )
    expect(finished.kind).toBe('filtered')

    const open = toSessionizeCandidate(
      {
        name: 'DevOpsDays Vitória 2027',
        eventDate: '2027-01-23',
        location: 'Vitória, Brazil',
        website: 'https://devopsdays.org/events/2027-vitoria/welcome/',
        finished: false,
      },
      { url: 'https://sessionize.com/devopsdays-vitoria-2027/', fetchedAt: FETCHED_AT },
    )
    expect(open.kind).toBe('candidate')
    if (open.kind !== 'candidate') return
    expect(open.candidate.city).toBe('Vitória')
    expect(open.candidate.c4p?.url).toBe('https://sessionize.com/devopsdays-vitoria-2027/')
    expect(open.candidate.status).toBe('announced')
  })
})

describe('run report', () => {
  it('shouts when a source comes back empty and reports the URL that failed', () => {
    const root = fixtureRoot()
    const synthetic = {
      root,
      dryRun: true,
      nowIso: NOW.toISOString(),
      sources: [
        {
          source: 'devopsdays',
          requests: 2,
          fetched: 0,
          filtered: 0,
          past: 0,
          duplicate: 0,
          invalid: 0,
          written: 0,
          notes: [],
          warnings: [
            {
              code: 'zero-results' as const,
              message: 'nothing found',
              url: 'https://example.test',
            },
          ],
        },
      ],
      planned: [],
      duplicates: [],
      invalid: [],
      past: [],
      mirrored: [],
      imageWarnings: [],
      written: [],
      notes: [],
    }

    const loud = zeroResultWarnings(synthetic)
    expect(loud).toHaveLength(1)
    expect(loud[0]).toContain('devopsdays')
    expect(loud[0]).toContain('0 candidatos')

    const lines = formatReport(synthetic).join('\n')
    expect(lines).toContain('would-write=0')
    expect(lines).toContain('[zero-results] https://example.test: nothing found')
  })

  it('parses the CLI flags and rejects contradictory ones', () => {
    expect(parseArgs([])).toEqual({ dryRun: true, includePast: false, since: null, skipVerify: false, findLinks: false, mirror: true, help: false })
    expect(parseArgs(['--write'])).toEqual({ dryRun: false, includePast: false, since: null, skipVerify: false, findLinks: false, mirror: true, help: false })
    expect(parseArgs(['--source', 'luma', '--dry-run'])).toEqual({
      dryRun: true,
      includePast: false,
      since: null,
      skipVerify: false,
      findLinks: false,
      mirror: true,
      help: false,
      sources: ['luma'],
    })
    expect(parseArgs(['--source', 'all'])).toEqual({ dryRun: true, includePast: false, since: null, skipVerify: false, findLinks: false, mirror: true, help: false })
    expect(parseArgs(['--dry-run', '--write'])).toEqual({
      error: '--dry-run and --write are mutually exclusive',
    })
    expect(parseArgs(['--nope'])).toEqual({ error: 'unrecognized argument: --nope' })
    expect(parseArgs(['--include-past', '--skip-verify'])).toEqual({
      dryRun: true,
      includePast: true,
      since: null,
      skipVerify: true,
      findLinks: false,
      mirror: true,
      help: false,
    })
    expect(parseArgs(['--find-links'])).toEqual({
      dryRun: true,
      includePast: false,
      since: null,
      skipVerify: false,
      findLinks: true,
      mirror: true,
      help: false,
    })
    expect(parseArgs(['--write', '--no-mirror'])).toMatchObject({ dryRun: false, mirror: false })
  })

  it('rejects an unknown adapter name before any network call', async () => {
    const root = fixtureRoot()
    await expect(
      runIngest({ root, now: NOW, dryRun: true, sources: ['nope'] }),
    ).rejects.toThrow(/unknown source/)
  })
})

describe('renderEventFile: the blank line after the fence', () => {
  it('does not grow the body when the file is read and written again', () => {
    const frontmatter = eventFrontmatterStrictSchema.parse(
      buildFrontmatterInput(candidate(), { slug: 'devopsdays-recife-2026', verifiedAt: '2026-12-02' }),
    )
    const once = renderEventFile(frontmatter, renderBody(frontmatter, NOW))
    const parsed = parseMarkdownFrontmatter(once)
    const twice = renderEventFile(frontmatter, parsed.body)

    // Reading a file gives a body that starts with its own newline; rendering it
    // back must not add a second one.
    expect(parsed.body.startsWith('\n')).toBe(true)
    expect(twice).toBe(once)
  })
})

describe('parseArgs: --since', () => {
  it('carries the backfill window', () => {
    expect(parseArgs(['--include-past', '--since', '2026-01-01'])).toMatchObject({
      includePast: true,
      since: '2026-01-01',
    })
  })

  it('refuses a malformed date instead of ignoring it', () => {
    expect(parseArgs(['--since', '2026'])).toEqual({ error: '--since expects YYYY-MM-DD' })
    expect(parseArgs(['--since'])).toEqual({ error: '--since expects YYYY-MM-DD' })
  })
})

describe('renderEventFile: fields a rewrite must not drop', () => {
  it('keeps submitter, which the schema allows and the writer used to lose', () => {
    const frontmatter = eventFrontmatterStrictSchema.parse({
      ...buildFrontmatterInput(candidate(), { slug: 'devopsdays-recife-2026', verifiedAt: '2026-12-02' }),
      submitter: { github: 'curadoria', name: 'Curadoria' },
    })

    const parsed = parseMarkdownFrontmatter(renderEventFile(frontmatter, 'Corpo.'))
    expect(parsed?.data.submitter).toEqual({ github: 'curadoria', name: 'Curadoria' })
  })
})

describe('runIngest: the image arrives with the file', () => {
  const COVER = 'https://images.lumacdn.com/event-covers/floripa-2027.png'
  const IMAGE_BYTES = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 9, 9, 9, 9, 9])
  const LUMA_PAGE = JSON.stringify({
    entries: [
      {
        event: {
          name: 'DevOps Floripa 2027',
          start_at: '2027-03-06T09:00:00.000-03:00',
          end_at: '2027-03-06T18:00:00.000-03:00',
          url: 'devops-floripa-2027',
          timezone: 'America/Sao_Paulo',
          cover_url: COVER,
          location_type: 'offline',
          geo_address_info: { city: 'Florianópolis', region: 'SC', address: 'CentroSul' },
        },
      },
    ],
    has_more: false,
  })
  const WRITTEN = 'content/events/2027/devops-floripa-2027.md'

  /** Answers the Luma API with one event and the banner with whatever the case says. */
  function fakeFetch(image: () => Response) {
    return vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      return url.startsWith('https://images.lumacdn.com/') ? image() : response(LUMA_PAGE)
    })
  }

  function imageBytes(): Response {
    return new Response(IMAGE_BYTES as Uint8Array<ArrayBuffer>, {
      status: 200,
      headers: { 'content-type': 'image/png' },
    })
  }

  async function ingest(
    root: string,
    fetchImpl: typeof fetch,
    extra: { mirror?: boolean } = {},
  ) {
    const report = await runIngest({
      root,
      now: NOW,
      dryRun: false,
      sources: ['luma'],
      fetchImpl,
      throttleMs: 0,
      ...extra,
    })
    return report
  }

  function imageOf(root: string): Record<string, unknown> {
    const parsed = parseMarkdownFrontmatter(readFileSync(join(root, WRITTEN), 'utf8'))
    return parsed?.data.image as Record<string, unknown>
  }

  it('writes the record and its banner together, with the source kept in origin', async () => {
    const root = fixtureRoot()
    const report = await ingest(root, fakeFetch(imageBytes))

    expect(report.written).toEqual([WRITTEN])
    const name = imageFileName(IMAGE_BYTES, 'png')
    expect(imageOf(root).src).toBe(`/img/events/${name}`)
    expect(imageOf(root).origin).toBe(COVER)
    expect(imageOf(root).alt).toBe('Capa de DevOps Floripa 2027')

    expect(readdirSync(join(root, 'public', 'img', 'events'))).toEqual([name])
    expect(report.mirrored).toHaveLength(1)
    expect(report.mirrored[0]!.target).toBe(`/img/events/${name}`)
    expect(report.imageWarnings).toEqual([])
    expect(formatReport(report).join('\n')).toContain(`imagem /img/events/${name}`)
  })

  it('keeps the remote URL and warns when the download fails, without losing the event', async () => {
    const root = fixtureRoot()
    const report = await ingest(root, fakeFetch(() => new Response('gone', { status: 404 })))

    expect(report.written).toEqual([WRITTEN])
    expect(imageOf(root).src).toBe(COVER)
    expect(imageOf(root).origin).toBeUndefined()
    expect(report.mirrored).toEqual([])
    expect(report.imageWarnings).toHaveLength(1)
    expect(report.imageWarnings[0]!.failure).toBe('fetch-failed')
    expect(report.imageWarnings[0]!.file).toBe(WRITTEN)
    // The deadline is the record, not the banner: nothing aborted the run, and
    // no half-written image was left behind.
    expect(() => readdirSync(join(root, 'public', 'img', 'events'))).toThrow()
  })

  it('leaves everything remote with --no-mirror and requests no image', async () => {
    const root = fixtureRoot()
    const fetchImpl = fakeFetch(imageBytes)
    const report = await ingest(root, fetchImpl, { mirror: false })

    expect(report.written).toEqual([WRITTEN])
    expect(imageOf(root).src).toBe(COVER)
    expect(report.mirrored).toEqual([])
    expect(report.imageWarnings).toEqual([])
    // Two Luma places, zero image downloads.
    expect(fetchImpl.mock.calls).toHaveLength(2)
    for (const [url] of fetchImpl.mock.calls) {
      expect(String(url)).not.toContain('images.lumacdn.com')
    }
    expect(() => readdirSync(join(root, 'public', 'img', 'events'))).toThrow()
  })

  it('downloads the transformed Cloudinary URL, not the stored 300 KB original', async () => {
    const root = fixtureRoot()
    const cover = 'https://res.cloudinary.com/demo/image/upload/c_scale,w_2560/banner.png'
    const fetchImpl = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      if (url.startsWith('https://res.cloudinary.com/')) return imageBytes()
      return response(LUMA_PAGE.replace(COVER, cover))
    })

    const report = await ingest(root, fetchImpl)

    expect(report.mirrored).toHaveLength(1)
    const urls = fetchImpl.mock.calls.map(([url]) => String(url))
    expect(urls).toContain(transformImageUrl(cover))
    expect(urls.some(url => url.includes('w_2560'))).toBe(false)
  })
})
