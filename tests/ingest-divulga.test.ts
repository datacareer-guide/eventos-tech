/**
 * divulga.dev adapter tests. Offline by construction: the adapter receives a
 * fake `fetch`, the clock is pinned and the fixtures are copies of the markup the
 * live site served on 2026-12-02. Nothing here depends on the provider being up —
 * that is what the `blocked` case is for.
 */

import { describe, expect, it } from 'vitest'

import {
  fetchDivulga,
  parseDayRange,
  parseDivulgaListing,
  parsePlace,
  toDivulgaCandidate,
  yearFromSlug,
} from '../scripts/ingest/adapters/divulga'

const NOW = new Date('2026-12-02T12:00:00.000Z')
const FETCHED_AT = '2026-12-02T12:00:00.000Z'
const LISTING_URL = 'https://www.divulga.dev/'

const OPTIONS = { now: NOW, throttleMs: 0, cacheTtlMs: 0 }

interface RowFixture {
  href: string
  day: string
  month: string
  name: string
  place: string
  chips?: string[]
  tags?: string[]
  /** When set, the `+N` badge the provider prints for hidden tags. */
  moreTags?: number
}

/** The row markup exactly as the live listing renders it, tag for tag. */
function row(fixture: RowFixture): string {
  const chips = (fixture.chips ?? []).join('')
  const tags = (fixture.tags ?? []).map(tag => `<span class="badge-tag">${tag}</span>`).join('')
  const more = fixture.moreTags
    ? `<span class="badge-tag badge-tag-mais">+<!-- -->${fixture.moreTags}</span>`
    : ''
  return (
    `<a class="evento-row" href="${fixture.href}">`
    + `<div class="data-bloco"><span class="dia">${fixture.day}</span><span class="mes">${fixture.month}</span></div>`
    + '<div class="evento-info-card">'
    + `<h3>${fixture.name}</h3>`
    + `<div class="evento-meta"><span>${fixture.place}</span>${chips}</div>`
    + `${tags || more ? `<div class="tags-tech">${tags}${more}</div>` : ''}`
    + '</div>'
    + '<span class="seta" aria-hidden="true">→</span></a>'
  )
}

function listing(heading: string, rows: string[]): string {
  return (
    '<section><div class="mes-grupo"><h2>' + heading + '</h2></div>'
    + `<div class="lista-eventos">${rows.join('')}</div></section>`
  )
}

/** Minimal Response stand-in; the adapter only reads `ok`, `status` and `text`. */
function responding(body: string, status = 200): typeof fetch {
  return async () => ({ ok: status >= 200 && status < 300, status, text: async () => body } as Response)
}

const UPCOMING_HTML = listing('Dezembro de 2026', [
  row({
    href: '/eventos/devopsdays-salvador-2026',
    day: '5',
    month: 'dez',
    name: 'DevOpsDays Salvador 2026',
    place: 'Salvador - BA',
    chips: ['<span class="tag tag-presencial">Presencial</span>', '<span class="tag tag-gratis">Grátis</span>'],
    tags: ['CI/CD', 'Cloud', 'DevOps'],
    moreTags: 1,
  }),
  row({
    href: '/eventos/tdcx-porto-alegre',
    day: '9–10',
    month: 'dez',
    name: 'TDC Experience Recife | Rec&#x27;n&#x27;Play',
    place: 'Porto Alegre - RS',
    chips: ['<span class="tag tag-hibrido">Híbrido</span>'],
    tags: ['Carreira'],
  }),
  row({
    href: '/eventos/azbr-summit-2026',
    day: '14',
    month: 'dez',
    name: 'AZBR Summit 2026',
    place: 'Online',
    chips: ['<span class="tag tag-online">Online</span>'],
  }),
])

describe('year and date primitives', () => {
  it('reads the year from the trailing slug token and never from a leading number', () => {
    expect(yearFromSlug('devopsdays-salvador-2026')).toBe(2026)
    expect(yearFromSlug('307-temporary-security-conference-2026')).toBe(2026)
    expect(yearFromSlug('tdcx-porto-alegre')).toBeNull()
    expect(yearFromSlug('recrutatech-9-edicao')).toBeNull()
  })

  it('parses the day block, including the en dash the page renders', () => {
    expect(parseDayRange('5')).toEqual({ start: 5, end: 5 })
    expect(parseDayRange('9–10')).toEqual({ start: 9, end: 10 })
    expect(parseDayRange('11-12')).toEqual({ start: 11, end: 12 })
    // A range that runs backwards would need the end month; refuse it instead.
    expect(parseDayRange('30–1')).toBeNull()
    expect(parseDayRange('')).toBeNull()
    expect(parseDayRange('5 de dezembro')).toBeNull()
  })

  it('splits Cidade - UF and treats the Online placeholder as no location', () => {
    expect(parsePlace('Salvador - BA')).toEqual({ city: 'Salvador', state: 'BA' })
    expect(parsePlace('Online')).toEqual({ city: null, state: null })
    expect(parsePlace('São Paulo')).toEqual({ city: 'São Paulo', state: null })
  })
})

describe('parseDivulgaListing', () => {
  it('reads every row, using the month-group year only where the slug has none', () => {
    const parsed = parseDivulgaListing(UPCOMING_HTML)

    expect(parsed.scanned).toBe(3)
    expect(parsed.filtered).toEqual([])
    expect(parsed.rows.map(entry => entry.slug)).toEqual([
      'devopsdays-salvador-2026',
      'tdcx-porto-alegre',
      'azbr-summit-2026',
    ])

    const [salvador, porto, azbr] = parsed.rows
    expect(salvador?.yearSource).toBe('slug')
    // The provider escapes the apostrophes; the name a curator reads is decoded.
    expect(porto?.name).toBe('TDC Experience Recife | Rec\'n\'Play')
    expect(porto?.yearSource).toBe('month-group')
    expect(porto?.year).toBe(2026)
    expect(azbr?.tags).toEqual([])
  })

  it('refuses a row with no year in the link or in the month group', () => {
    // A heading without a year is what a markup change would look like.
    const parsed = parseDivulgaListing(
      listing('Dezembro', [
        row({ href: '/eventos/sem-ano-nenhum', day: '5', month: 'dez', name: 'Sem ano', place: 'Recife - PE', chips: ['<span class="tag tag-presencial">Presencial</span>'] }),
      ]),
    )

    expect(parsed.scanned).toBe(1)
    expect(parsed.rows).toEqual([])
    expect(parsed.filtered).toEqual([
      { name: 'Sem ano', reason: 'sem ano no link nem no grupo de mês' },
    ])
  })

  it('refuses a contested year, a renamed format chip and an invented month', () => {
    const parsed = parseDivulgaListing(
      listing('Dezembro de 2026', [
        row({ href: '/eventos/mudou-de-ano-2027', day: '6', month: 'dez', name: 'Edição movida', place: 'Recife - PE', chips: ['<span class="tag tag-presencial">Presencial</span>'] }),
        row({ href: '/eventos/chip-renomeado-2026', day: '7', month: 'dez', name: 'Chip renomeado', place: 'Recife - PE', chips: ['<span class="tag tag-presencial_">Presencial</span>'] }),
        row({ href: '/eventos/mes-inventado-2026', day: '8', month: 'xyz', name: 'Mês inventado', place: 'Recife - PE', chips: ['<span class="tag tag-presencial">Presencial</span>'] }),
      ]),
    )

    expect(parsed.scanned).toBe(3)
    expect(parsed.rows).toEqual([])
    expect(parsed.filtered.map(record => record.name)).toEqual([
      'Edição movida',
      'Chip renomeado',
      'Mês inventado',
    ])
    expect(parsed.filtered[0]?.reason).toContain('diverge do grupo de mês')
    expect(parsed.filtered[1]?.reason).toContain('sem chip de formato')
    expect(parsed.filtered[2]?.reason).toContain('bloco de data ilegível')
  })

  it('refuses a row whose day block does not exist in the calendar', () => {
    const parsed = parseDivulgaListing(
      listing('Fevereiro de 2026', [
        row({ href: '/eventos/impossivel-2026', day: '30', month: 'fev', name: 'Trinta de fevereiro', place: 'Recife - PE', chips: ['<span class="tag tag-presencial">Presencial</span>'] }),
      ]),
    )

    expect(parsed.rows).toEqual([])
    expect(parsed.filtered[0]?.reason).toContain('inexistente no calendário')
  })
})

describe('toDivulgaCandidate', () => {
  it('copies the facts and keeps absent ones absent', () => {
    const parsed = parseDivulgaListing(UPCOMING_HTML)
    const salvador = parsed.rows[0]
    const onlineRow = parsed.rows[2]
    expect(salvador && onlineRow).toBeTruthy()
    if (!salvador || !onlineRow) return

    const free = toDivulgaCandidate(salvador, { fetchedAt: FETCHED_AT, sourceUrl: LISTING_URL })

    expect(free.externalId).toBe('https://www.divulga.dev/eventos/devopsdays-salvador-2026')
    expect(free.startDate).toBe('2026-12-05')
    expect(free.endDate).toBe('2026-12-05')
    expect(free.format).toBe('in-person')
    expect(free.isFree).toBe(true)
    expect(free.city).toBe('Salvador')
    expect(free.state).toBe('BA')
    expect(free.country).toBe('BR')
    expect(free.signals).toEqual(['DevOpsDays Salvador 2026', 'CI/CD', 'Cloud', 'DevOps'])
    expect(free.categories).toEqual([])
    expect(free.links?.[0]?.url).toBe('https://www.divulga.dev/eventos/devopsdays-salvador-2026')
    expect(free.sources).toEqual([{ provider: 'divulga.dev', url: LISTING_URL, fetchedAt: FETCHED_AT }])
    // No time, no timezone, no image and no price exist on the page.
    expect(free.timezone).toBeUndefined()
    expect(free.image).toBeUndefined()
    expect(free.price).toBeUndefined()
    expect(free.notes?.some(note => note.includes('parte das tags'))).toBe(true)

    const online = toDivulgaCandidate(onlineRow, { fetchedAt: FETCHED_AT, sourceUrl: LISTING_URL })

    // An absent Grátis chip is "unknown", never "paid".
    expect('isFree' in online).toBe(false)
    expect(online.city).toBeNull()
    expect(online.state).toBeNull()
    expect(online.format).toBe('online')
    expect(online.startDate).toBe('2026-12-14')
  })
})

describe('fetchDivulga', () => {
  it('turns the listing into candidates in one request', async () => {
    const result = await fetchDivulga({ ...OPTIONS, fetchImpl: responding(UPCOMING_HTML) })

    expect(result.source).toBe('divulga')
    expect(result.fetchedAt).toBe(FETCHED_AT)
    expect(result.requests).toBe(1)
    expect(result.warnings).toEqual([])
    expect(result.candidates).toHaveLength(3)
    expect(result.filtered).toEqual([])

    const [salvador, porto] = result.candidates
    expect(salvador?.name).toBe('DevOpsDays Salvador 2026')
    expect(porto?.startDate).toBe('2026-12-09')
    expect(porto?.endDate).toBe('2026-12-10')
    expect(porto?.format).toBe('hybrid')
    expect(porto?.notes?.some(note => note.includes('ano lido do grupo de mês'))).toBe(true)
    expect(result.notes?.some(note => note.includes('dia inteiro'))).toBe(true)
  })

  it('keeps the usable rows and reports the rest as partial', async () => {
    const html = listing('Dezembro de 2026', [
      row({ href: '/eventos/bom-2026', day: '5', month: 'dez', name: 'Evento bom', place: 'Recife - PE', chips: ['<span class="tag tag-presencial">Presencial</span>'] }),
      row({ href: '/eventos/sem-formato-2026', day: '6', month: 'dez', name: 'Sem formato', place: 'Recife - PE' }),
    ])

    const result = await fetchDivulga({ ...OPTIONS, fetchImpl: responding(html) })

    expect(result.candidates).toHaveLength(1)
    expect(result.filtered).toHaveLength(1)
    expect(result.warnings.map(warning => warning.code)).toEqual(['partial'])
    expect(result.warnings[0]?.message).toContain('1 de 2')
  })

  it('counts the Grátis chip and flags a placeless in-person row in the notes', async () => {
    const html = listing('Dezembro de 2026', [
      row({ href: '/eventos/com-cidade-2026', day: '5', month: 'dez', name: 'Com cidade', place: 'Recife - PE', chips: ['<span class="tag tag-presencial">Presencial</span>', '<span class="tag tag-gratis">Grátis</span>'] }),
      // An emptied location span is what a renamed `evento-meta` would produce.
      row({ href: '/eventos/sem-cidade-2026', day: '6', month: 'dez', name: 'Sem cidade', place: '', chips: ['<span class="tag tag-presencial">Presencial</span>'] }),
    ])

    const result = await fetchDivulga({ ...OPTIONS, fetchImpl: responding(html) })
    const notes = result.notes?.join(' ') ?? ''

    expect(result.candidates).toHaveLength(2)
    expect(result.candidates[1]?.city).toBeNull()
    expect(notes).toContain('1 de 2 linha(s) com o chip Grátis')
    expect(notes).toContain('1 linha(s) presencial/híbrida sem cidade')
  })

  it('calls a page that parses to zero rows shape-changed, not an empty week', async () => {
    const reshaped = '<section><div class="mes-grupo"><h2>Dezembro de 2026</h2></div>'
      + '<a class="event-card" href="/eventos/devopsdays-salvador-2026"><h4>DevOpsDays Salvador 2026</h4></a></section>'

    const result = await fetchDivulga({ ...OPTIONS, fetchImpl: responding(reshaped) })

    expect(result.candidates).toEqual([])
    expect(result.warnings.map(warning => warning.code)).toEqual(['shape-changed'])
    expect(result.warnings[0]?.url).toBe(LISTING_URL)
  })

  it('reports a refused page as blocked and keeps the run alive', async () => {
    const result = await fetchDivulga({ ...OPTIONS, fetchImpl: responding('<html>Rate limited</html>', 429) })

    expect(result.candidates).toEqual([])
    expect(result.warnings).toEqual([{ code: 'blocked', url: LISTING_URL, message: 'HTTP 429' }])
    expect(result.requests).toBe(1)
  })

  it('reports a network failure as blocked instead of throwing', async () => {
    const failing: typeof fetch = async () => {
      throw new Error('ECONNRESET')
    }

    const result = await fetchDivulga({ ...OPTIONS, fetchImpl: failing })

    expect(result.candidates).toEqual([])
    expect(result.warnings[0]?.code).toBe('blocked')
    expect(result.warnings[0]?.message).toContain('ECONNRESET')
  })
})
