/**
 * campusparty adapter tests. Offline and deterministic: the WordPress pages
 * listing and the edition content batches are fixtures shaped like the real
 * payloads, `fetch` is injected, and the clock is pinned.
 *
 * The hero strings below are verbatim from brasil.campus-party.org edition
 * pages; they are the whole reason this adapter needs a prose reader.
 */

import { describe, expect, it } from 'vitest'

import { eventFrontmatterStrictSchema } from '../shared/event-schema'
import {
  contentUrl,
  editionName,
  fetchCampusparty,
  isEditionRoot,
  linkSegments,
  listUrl,
  pageText,
  parseEdition,
  parseEditionDates,
  parseEditionPlace,
  yearFromTitle,
  type EditionPage,
} from '../scripts/ingest/adapters/campusparty'
import { buildFrontmatterInput } from '../scripts/ingest/normalize'

const NOW = new Date('2026-06-01T12:00:00.000Z')
const FETCHED_AT = '2026-06-01T12:00:00.000Z'

function jsonResponse(body: unknown, headers: Record<string, string> = {}): Response {
  return {
    ok: true,
    status: 200,
    headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response
}

function errorResponse(status: number): Response {
  return {
    ok: false,
    status,
    headers: { get: () => null },
    json: async () => ({ code: 'rest_forbidden' }),
    text: async () => 'forbidden',
  } as unknown as Response
}

function fakeFetch(routes: Record<string, () => Response>) {
  const seen: string[] = []
  const fetchImpl = (async (input: string | URL) => {
    const url = String(input)
    seen.push(url)
    const route = routes[url]
    return route ? route() : errorResponse(404)
  }) as unknown as typeof fetch
  return { fetchImpl, seen }
}

/** One page row as `/wp-json/wp/v2/pages` returns it. */
function page(id: number, slug: string, path: string, parent: number, title: string) {
  return {
    id,
    slug,
    link: `https://brasil.campus-party.org/${path}/`,
    parent,
    title: { rendered: title },
  }
}

const PAGES = [
  page(12807, 'cpweekend', 'cpweekend', 0, 'CPWeekend'),
  page(17316, 'cpgoias5', 'cpgoias5', 0, 'CPGoiás5'),
  page(27433, 'piaui3', 'cpweekend/piaui3', 12807, 'CPWPiauí3 &#8211; Campus Weekend Piauí 3'),
  page(25527, 'cpbr18', 'cpbr18', 0, 'CPBR18 – Campus Party Brasil 2026 – 18ª Edição'),
  page(22003, 'cpbr17', 'cpbr17', 0, 'CPBR17 | Campus Party Brasil 2025'),
  page(17321, 'ingressos', 'cpgoias5/ingressos', 17316, 'Ingressos'),
]

const GOIAS_HERO = '<p>Fotos da edição Dia 1 Dia 2 Dia 3 Dia 4 Dia 5 De 19 a 23 de Novembro, 2025 '
  + 'Passeio das Águas Shopping Goiânia | GO Confira tudo que aconteceu</p>'
const PIAUI_HERO = '<p>21 e 22 de novembro de 2026 | Teresina – PI Centro de Convenções de Teresina '
  + 'Apoio Institucional Patrocinador GOLD Parceiros</p>'
const CPBR18_HERO = '<p>A Campus Party é a maior experiência geek do mundo! '
  + 'Nosso objetivo é criar cada vez mais um ambiente imersivo.</p>'
const CPBR17_HERO = '<p>0 k pessoas no Camping + 0 Atividades realizadas + 0 '
  + '18 a 22 de Junho Arena BRB Mane Garrincha Brasília | DF /* widget: */</p>'

const CONTENTS = [
  { id: 17316, title: PAGES[1]!.title, content: { rendered: GOIAS_HERO } },
  { id: 27433, title: PAGES[2]!.title, content: { rendered: PIAUI_HERO } },
  { id: 25527, title: PAGES[3]!.title, content: { rendered: CPBR18_HERO } },
  { id: 22003, title: PAGES[4]!.title, content: { rendered: CPBR17_HERO } },
]

describe('parseEditionDates', () => {
  const cases: { hero: string, start: string, end: string | null, titleYear?: boolean }[] = [
    { hero: 'De 19 a 23 de Novembro, 2025', start: '2025-11-19', end: '2025-11-23' },
    { hero: '21 e 22 de novembro de 2026', start: '2026-11-21', end: '2026-11-22' },
    { hero: '09 - 14 Julho, 2024', start: '2024-07-09', end: '2024-07-14' },
    { hero: '05-09 Abril, 2023', start: '2023-04-05', end: '2023-04-09' },
    { hero: '16 e 17 Agosto, 2024', start: '2024-08-16', end: '2024-08-17' },
    { hero: '23-27, Março, 2022', start: '2022-03-23', end: '2022-03-27' },
    { hero: '27 de Novembro - 1 de Dezembro, 2024', start: '2024-11-27', end: '2024-12-01' },
    { hero: '15-19 JUN, 2022', start: '2022-06-15', end: '2022-06-19' },
    { hero: '14 MAIO, 2022', start: '2022-05-14', end: null },
    { hero: '11 de outubro de 2023', start: '2023-10-11', end: null },
    { hero: '18 a 22 de Junho Arena BRB Mane Garrincha Brasília | DF', start: '2025-06-18', end: '2025-06-22', titleYear: true },
  ]

  for (const testCase of cases) {
    it(`reads "${testCase.hero}"`, () => {
      const parsed = parseEditionDates(testCase.hero, testCase.titleYear ? 2025 : null)
      expect(parsed?.startDate).toBe(testCase.start)
      expect(parsed?.endDate).toBe(testCase.end)
      expect(parsed?.yearFromTitle).toBe(testCase.titleYear ?? false)
    })
  }

  it('prefers the match the hero block marks with `| UF` and a year', () => {
    const text = 'Última edição: 10 a 12 Outubro São Paulo. '
      + 'A próxima: 21 e 22 de novembro de 2026 | Teresina – PI'
    expect(parseEditionDates(text)?.startDate).toBe('2026-11-21')
  })

  it('returns null when no month is stated', () => {
    expect(parseEditionDates('Campus Party Goiás 2025 — em breve, muitas atrações')).toBeNull()
  })

  it('rejects an impossible day instead of rolling it over', () => {
    expect(parseEditionDates('31-32 Fevereiro, 2025')).toBeNull()
  })
})

describe('parseEditionPlace', () => {
  it('reads `<date> <venue> <city> | <UF>`', () => {
    const text = 'De 19 a 23 de Novembro, 2025 Passeio das Águas Shopping Goiânia | GO Confira tudo'
    const dates = parseEditionDates(text)
    expect(dates).not.toBeNull()
    const place = parseEditionPlace(text, dates!.end)
    expect(place).toEqual({ city: 'Goiânia', state: 'GO', venue: 'Passeio das Águas Shopping' })
  })

  it('reads `<date> | <city> – <UF> <venue>` and stops at the footer', () => {
    const text = '21 e 22 de novembro de 2026 | Teresina – PI Centro de Convenções de Teresina '
      + 'Apoio Institucional Patrocinador GOLD'
    const dates = parseEditionDates(text)
    const place = parseEditionPlace(text, dates!.end)
    expect(place).toEqual({
      city: 'Teresina',
      state: 'PI',
      venue: 'Centro de Convenções de Teresina',
    })
  })

  it('keeps the venue published after the state marker', () => {
    const text = '25 e 26 Outubro, 2025 Aracaju | SE Universidade Tiradentes - Unit Confira'
    const dates = parseEditionDates(text)
    const place = parseEditionPlace(text, dates!.end)
    expect(place.city).toBe('Aracaju')
    expect(place.state).toBe('SE')
    expect(place.venue).toBe('Universidade Tiradentes - Unit')
  })

  it('does not invent a state the page never states', () => {
    const text = '25-30 Julho, 2023 Pavilhão de Exposições do Anhembi SÃO PAULO | BRA'
    const dates = parseEditionDates(text)
    const place = parseEditionPlace(text, dates!.end)
    expect(place.city).toBe('SÃO PAULO')
    expect(place.state).toBeNull()
  })
})

describe('pageText', () => {
  it('drops scripts and styles, decodes entities', () => {
    const html = '<style>.a{color:red}</style><p>Campus&nbsp;Party &#8211; 18&#170; Edi&ccedil;&atilde;o</p>'
    expect(pageText(html)).toBe('Campus Party – 18ª Edição')
  })
})

describe('edition discovery', () => {
  const byId = new Map<number, EditionPage>(
    PAGES.map(row => [row.id, { ...row, title: row.title.rendered }]),
  )

  it('treats a `cp*` root and a hub child as editions', () => {
    expect(isEditionRoot(byId.get(17316)!, byId)).toBe(true)
    expect(isEditionRoot(byId.get(27433)!, byId)).toBe(true)
  })

  it('ignores hub pages and section pages', () => {
    expect(isEditionRoot(byId.get(12807)!, byId)).toBe(false)
    expect(isEditionRoot(byId.get(17321)!, byId)).toBe(false)
  })

  it('derives the external id from the page path', () => {
    expect(linkSegments('https://brasil.campus-party.org/cpweekend/piaui3/')).toEqual(['cpweekend', 'piaui3'])
    expect(yearFromTitle('CPBR17 | Campus Party Brasil 2025')).toBe(2025)
    expect(yearFromTitle('CPGoiás5')).toBeNull()
  })

  it('inserts the edition year when the title omits it', () => {
    expect(editionName('CPWPiauí3 &#8211; Campus Weekend Piauí 3', 2026))
      .toBe('CPWPiauí3 2026 – Campus Weekend Piauí 3')
    expect(editionName('CPBSB5', 2023)).toBe('CPBSB5 2023')
    expect(editionName('CPBR18 – Campus Party Brasil 2026', 2026)).toBe('CPBR18 – Campus Party Brasil 2026')
  })
})

describe('parseEdition', () => {
  const page17316: EditionPage = { ...PAGES[1]!, title: PAGES[1]!.title.rendered }
  const context = { fetchedAt: FETCHED_AT, now: NOW, includePast: true }

  it('builds a candidate that passes the strict schema', () => {
    const parsed = parseEdition(page17316, { id: 17316, title: PAGES[1]!.title.rendered, text: pageText(GOIAS_HERO) }, context)
    expect(parsed.kind).toBe('candidate')
    if (parsed.kind !== 'candidate') throw new Error('expected a candidate')
    const { candidate } = parsed
    expect(candidate.name).toBe('CPGoiás5 2025')
    expect(candidate.startDate).toBe('2025-11-19')
    expect(candidate.endDate).toBe('2025-11-23')
    expect(candidate.status).toBe('confirmed')
    expect(candidate.city).toBe('Goiânia')
    expect(candidate.state).toBe('GO')
    expect(candidate.externalId).toBe('cpgoias5')
    expect(candidate.sources[0]?.provider).toBe('brasil.campus-party.org')

    const frontmatter = buildFrontmatterInput(candidate, {
      slug: 'campus-party-goias-2025',
      verifiedAt: FETCHED_AT,
    })
    const checked = eventFrontmatterStrictSchema.safeParse(frontmatter)
    expect(checked.success, JSON.stringify(checked.error?.issues)).toBe(true)
  })

  it('marks a dateless edition tbd and says why', () => {
    const parsed = parseEdition(
      { ...PAGES[3]!, title: PAGES[3]!.title.rendered },
      { id: 25527, title: PAGES[3]!.title.rendered, text: pageText(CPBR18_HERO) },
      context,
    )
    expect(parsed.kind).toBe('candidate')
    if (parsed.kind !== 'candidate') throw new Error('expected a candidate')
    expect(parsed.candidate.startDate).toBeNull()
    expect(parsed.candidate.status).toBe('tbd')
    expect(parsed.candidate.editionYear).toBe(2026)
    expect(parsed.candidate.notes?.[0]).toContain('sem data publicada')
  })

  it('drops an edition that already happened unless past is requested', () => {
    const parsed = parseEdition(page17316, { id: 17316, title: PAGES[1]!.title.rendered, text: pageText(GOIAS_HERO) }, { ...context, includePast: false })
    expect(parsed.kind).toBe('filtered')
    if (parsed.kind !== 'filtered') throw new Error('expected a filter')
    expect(parsed.filtered.reason).toBe('edição já realizada')

    const withPast = parseEdition(page17316, { id: 17316, title: PAGES[1]!.title.rendered, text: pageText(GOIAS_HERO) }, context)
    expect(withPast.kind).toBe('candidate')
  })
})

describe('fetchCampusparty', () => {
  const listingUrl = listUrl(1)
  const content = contentUrl([17316, 27433, 25527, 22003])

  it('keeps the upcoming editions and reports the dateless one', async () => {
    const { fetchImpl, seen } = fakeFetch({
      [listingUrl]: () => jsonResponse(PAGES, { 'x-wp-totalpages': '1' }),
      [content]: () => jsonResponse(CONTENTS),
    })

    const result = await fetchCampusparty({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })

    expect(result.source).toBe('campusparty')
    expect(result.candidates.map(candidate => candidate.externalId)).toEqual(['cpweekend-piaui3', 'cpbr18'])
    expect(result.requests).toBe(2)
    expect(seen).toEqual([listingUrl, content])
    expect(result.filtered.map(entry => entry.reason).sort())
      .toEqual(['edição já realizada', 'edição já realizada'])

    const piaui = result.candidates.find(candidate => candidate.externalId === 'cpweekend-piaui3')
    expect(piaui?.startDate).toBe('2026-11-21')
    expect(piaui?.city).toBe('Teresina')

    expect(result.warnings).toHaveLength(1)
    expect(result.warnings[0]?.code).toBe('partial')
    expect(result.warnings[0]?.message).toContain('não publica data')
  })

  it('returns the whole archive when past editions are requested', async () => {
    const { fetchImpl } = fakeFetch({
      [listingUrl]: () => jsonResponse(PAGES, { 'x-wp-totalpages': '1' }),
      [content]: () => jsonResponse(CONTENTS),
    })
    const result = await fetchCampusparty({
      now: NOW,
      fetchImpl,
      throttleMs: 0,
      cacheTtlMs: 0,
      includePast: true,
    })
    expect(result.candidates).toHaveLength(4)
    expect(result.filtered).toHaveLength(0)
    expect(result.candidates.map(candidate => candidate.startDate))
      .toEqual(['2025-11-19', '2026-11-21', null, '2025-06-18'])
  })

  it('shouts instead of pretending the site is empty when the route is closed', async () => {
    const { fetchImpl } = fakeFetch({ [listingUrl]: () => errorResponse(403) })
    const result = await fetchCampusparty({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })
    expect(result.candidates).toHaveLength(0)
    expect(result.warnings[0]?.code).toBe('blocked')
    expect(result.warnings[0]?.url).toBe(listingUrl)
  })

  it('reports a shape change when no edition page is left', async () => {
    const onlySections = [page(17316, 'cpgoias5', 'cpgoias5', 0, 'CPGoiás5'), page(17321, 'ingressos', 'cpgoias5/ingressos', 17316, 'Ingressos')]
    const { fetchImpl } = fakeFetch({
      [listingUrl]: () => jsonResponse([{ id: 17316, slug: 'x', link: 'https://brasil.campus-party.org/sobre/' }], { 'x-wp-totalpages': '1' }),
      [contentUrl([17321])]: () => jsonResponse([]),
    })
    const result = await fetchCampusparty({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })
    expect(result.candidates).toHaveLength(0)
    expect(result.warnings.some(warning => warning.code === 'shape-changed')).toBe(true)
    expect(onlySections).toHaveLength(2)
  })

  it('walks every page the site declares', async () => {
    // The real site has ~430 pages, most of them section pages of an edition.
    const sections = Array.from({ length: 97 }, (_, index) =>
      page(30000 + index, `secao-${index}`, `cpgoias5/secao-${index}`, 17316, `Seção ${index}`))
    const firstPage = [PAGES[0]!, PAGES[1]!, PAGES[3]!, ...sections]
    const secondPage = [PAGES[2]!]
    const { fetchImpl, seen } = fakeFetch({
      [listUrl(1)]: () => jsonResponse(firstPage, { 'x-wp-totalpages': '2' }),
      [listUrl(2)]: () => jsonResponse(secondPage),
      [contentUrl([17316, 25527, 27433])]: () => jsonResponse(CONTENTS),
    })

    const result = await fetchCampusparty({
      now: NOW,
      fetchImpl,
      throttleMs: 0,
      cacheTtlMs: 0,
      includePast: true,
    })

    expect(seen).toEqual([listUrl(1), listUrl(2), contentUrl([17316, 25527, 27433])])
    expect(result.candidates.map(candidate => candidate.externalId))
      .toEqual(['cpgoias5', 'cpbr18', 'cpweekend-piaui3'])
    expect(result.requests).toBe(3)
  })
})
