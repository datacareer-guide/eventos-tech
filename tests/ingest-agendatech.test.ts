/**
 * agenda-tech-brasil adapter tests. Deterministic and offline: every case uses a
 * fake `fetch` whose routes are the provider's four payload kinds (the merged
 * `database.json`, the issue list, a PR diff that adds a year block, a PR diff
 * that adds one event row), and the clock is pinned.
 */

import { describe, expect, it } from 'vitest'

import { eventFrontmatterStrictSchema } from '../shared/event-schema'
import {
  databaseRecords,
  extractAddedJson,
  fetchAgendatech,
  formatFromText,
  formatFromTipo,
  isoDay,
  linkedIssue,
  monthNumber,
  parseDayNumbers,
  parseIssueForm,
  parseQueue,
  recordsFromAddedObject,
  rowToRecord,
  safeImageUrl,
  splitCityVenue,
  stateFromForm,
  toAgendaCandidate,
  yearFromText,
} from '../scripts/ingest/adapters/agendatech'
import { buildFrontmatterInput } from '../scripts/ingest/normalize'

const NOW = new Date('2026-12-02T12:00:00.000Z')
const FETCHED_AT = '2026-12-02T12:00:00.000Z'
const DATABASE_URL
  = 'https://raw.githubusercontent.com/agenda-tech-brasil/agenda-tech-brasil/main/src/db/database.json'
const ISSUES_URL
  = 'https://api.github.com/repos/agenda-tech-brasil/agenda-tech-brasil/issues?state=open&per_page=50'
const PULL_URL = 'https://github.com/agenda-tech-brasil/agenda-tech-brasil/pull'

/** Minimal Response stand-in; the adapter only reads `ok`, `status`, `json`, `text`. */
function response(body: string, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => body,
    json: async () => JSON.parse(body) as unknown,
  } as Response
}

/** Routes by exact URL; anything unknown answers 404 so a missing fixture is loud. */
function fakeFetch(routes: Record<string, () => Response>) {
  const seen: string[] = []
  const fetchImpl = (async (input: string | URL) => {
    const url = String(input)
    seen.push(url)
    const route = routes[url]
    return route ? route() : response('not found', 404)
  }) as unknown as typeof fetch
  return { fetchImpl, seen }
}

const DATABASE = {
  eventos: [
    {
      ano: 2026,
      arquivado: true,
      meses: [
        {
          mes: 'dezembro',
          arquivado: true,
          eventos: [
            {
              nome: 'TDCX PORTO ALEGRE',
              data: ['09', '10'],
              url: 'https://thedevconf.com/tdc/2026/index.html',
              cidade: 'Porto Alegre',
              uf: 'RS',
              tipo: 'híbrido',
            },
            {
              nome: 'DevOps na Nuvem',
              data: ['12'],
              url: 'https://example.test/devops-na-nuvem',
              cidade: '',
              uf: '',
              tipo: 'online',
            },
            {
              nome: 'Encontro Remoto',
              data: ['13'],
              url: 'https://example.test/remoto',
              cidade: 'Recife',
              uf: 'PE',
              tipo: 'remoto',
            },
          ],
        },
      ],
    },
  ],
  tba: [
    {
      nome: 'Latinoware 2026',
      url: 'https://latinoware.org/',
      cidade: 'Foz Do Iguaçu',
      uf: 'PR',
      tipo: 'presencial',
    },
  ],
}

/** A PR that appends a whole `{ ano, meses }` block: the 2027 case. */
function yearBlockDiff(name: string, city: string, month: string, day: string): string {
  return `diff --git a/src/db/database.json b/src/db/database.json
index f709cf01..f314b63e 100644
--- a/src/db/database.json
+++ b/src/db/database.json
@@ -9756,6 +9756,28 @@
           ]
         }
       ]
+    },
+    {
+      "ano": 2027,
+      "arquivado": false,
+      "meses": [
+        {
+          "mes": "${month}",
+          "arquivado": false,
+          "eventos": [
+            {
+              "nome": "${name}",
+              "data": [
+                "${day}"
+              ],
+              "url": "https://agiletrendsbr.com/",
+              "cidade": "${city}",
+              "uf": "DF",
+              "tipo": "presencial"
+            }
+          ]
+        }
+      ]
     }
   ],
   "tba": [
`
}

/** A PR that appends one event row at the end of an existing month: no year/month. */
const BARE_EVENT_DIFF = `diff --git a/src/db/database.json b/src/db/database.json
index f709cf01..e4800f39 100644
--- a/src/db/database.json
+++ b/src/db/database.json
@@ -9752,6 +9752,17 @@
               "cidade": "Porto Alegre",
               "uf": "RS",
               "tipo": "híbrido"
+            },
+            {
+              "nome": "Roda de Conversa Online: Nuvem, Carreira e Certificações AWS",
+              "data": [
+                "12"
+              ],
+              "url": "https://www.meetup.com/aws-sbg/events/317539909/",
+              "cidade": "",
+              "uf": "",
+              "tipo": "online",
+              "imagem": "https://github.com/user-attachments/assets/7cca8c1e-61f6-47e0-90ac-c19a91a895b0\\""
             }
           ]
         }
`

const DOCS_ONLY_DIFF = `diff --git a/README.md b/README.md
--- a/README.md
+++ b/README.md
@@ -1,2 +1,3 @@
 header
+more words
`

/** The bot renames a key: a parse that silently keeps zero rows must shout. */
const RENAMED_KEY_DIFF = `diff --git a/src/db/database.json b/src/db/database.json
--- a/src/db/database.json
+++ b/src/db/database.json
@@ -9700,6 +9700,10 @@
           "arquivado": false,
           "eventos": [
+            {
+              "name": "Trends São Paulo 2027",
+              "data": ["04"]
+            },
             {
               "nome": "GambiConf 2026",
`

const ISSUE_TRENDS_2027 = `### Nome do(a) Evento/Agenda

Trends São Paulo 2027

### Site do(a) Evento/Agenda

https://agiletrendsbr.com/

### Banner ou Imagem do Evento (Opcional)

_No response_

### Cidade do(a) Evento/Agenda

São Paulo · Frei Caneca

### Estado Federativo do(a) Evento/Agenda

São Paulo (SP)

### Ano do(a) Evento/Agenda

2027

### Mês do(a) Evento/Agenda

Maio

### Dia do(a) Evento/Agenda

04
`

const ISSUE_RODA_2026 = `### Nome do(a) Evento/Agenda

Roda de Conversa Online: Nuvem, Carreira e Certificações AWS

### Site do(a) Evento/Agenda

https://www.meetup.com/aws-sbg/events/317539909/

### Banner ou Imagem do Evento (Opcional)

<img width="1200" height="675" alt="meetup-1200x675" src="https://github.com/user-attachments/assets/7cca8c1e-61f6-47e0-90ac-c19a91a895b0" />

### Ano do(a) Evento/Agenda

2026

### Mês do(a) Evento/Agenda

Dezembro

### Dia do(a) Evento/Agenda

12
`

/** Same fields as the in-person form, so only the label can say which it is. */
const ISSUE_WITHOUT_FORMAT = `### Nome do(a) Evento/Agenda

BHack Conference 2026

### Site do(a) Evento/Agenda

https://www.sympla.com.br/evento/bhack-conference-2026/3376844

### Cidade do(a) Evento/Agenda

Belo Horizonte

### Estado Federativo do(a) Evento/Agenda

Minas Gerais (MG)

### Ano do(a) Evento/Agenda

2026

### Mês do(a) Evento/Agenda

Novembro

### Dia do(a) Evento/Agenda

28
`

const ISSUES = [
  {
    number: 1643,
    title: 'Agenda/Evento: Trends São Paulo 2027',
    labels: [{ name: 'cadastrar' }, { name: 'presencial' }],
    body: 'Closes #1642',
    html_url: `${PULL_URL}/1643`,
    pull_request: { diff_url: `${PULL_URL}/1643.diff` },
  },
  {
    number: 1642,
    title: 'Agenda/Evento: Trends São Paulo 2027',
    labels: [{ name: 'cadastrar' }, { name: 'presencial' }, { name: 'template' }],
    body: ISSUE_TRENDS_2027,
    html_url: 'https://github.com/agenda-tech-brasil/agenda-tech-brasil/issues/1642',
    pull_request: null,
  },
  {
    number: 1641,
    title: 'Agenda/Evento: Trends Gov 2027',
    labels: [{ name: 'cadastrar' }, { name: 'presencial' }],
    body: 'Closes #1640',
    html_url: `${PULL_URL}/1641`,
    pull_request: { diff_url: `${PULL_URL}/1641.diff` },
  },
  {
    number: 1639,
    title: 'Agenda/Evento: Trends São Paulo 2027',
    labels: [{ name: 'cadastrar' }, { name: 'presencial' }],
    body: 'Closes #1638',
    html_url: `${PULL_URL}/1639`,
    pull_request: { diff_url: `${PULL_URL}/1639.diff` },
  },
  {
    number: 1637,
    title: 'Agenda/Evento: Roda de Conversa Online',
    labels: [{ name: 'cadastrar' }, { name: 'online' }],
    body: 'Closes #1636',
    html_url: `${PULL_URL}/1637`,
    pull_request: { diff_url: `${PULL_URL}/1637.diff` },
  },
  {
    number: 1636,
    title: 'Agenda/Evento: Roda de Conversa Online',
    labels: [{ name: 'cadastrar' }, { name: 'online' }, { name: 'template' }],
    body: ISSUE_RODA_2026,
    html_url: 'https://github.com/agenda-tech-brasil/agenda-tech-brasil/issues/1636',
    pull_request: null,
  },
  {
    number: 1619,
    title: 'Agenda/Evento: BHack Conference 2026',
    labels: [],
    body: ISSUE_WITHOUT_FORMAT,
    html_url: 'https://github.com/agenda-tech-brasil/agenda-tech-brasil/issues/1619',
    pull_request: null,
  },
  {
    number: 1547,
    title: 'Feature: Geração automática de Markdown',
    labels: [],
    body: 'Closes #940',
    html_url: `${PULL_URL}/1547`,
    pull_request: { diff_url: `${PULL_URL}/1547.diff` },
  },
]

function happyRoutes(): Record<string, () => Response> {
  return {
    [DATABASE_URL]: () => response(JSON.stringify(DATABASE)),
    [ISSUES_URL]: () => response(JSON.stringify(ISSUES)),
    [`${PULL_URL}/1643.diff`]: () => response(yearBlockDiff('Trends São Paulo 2027', 'São Paulo · Frei Caneca', 'maio', '04')),
    [`${PULL_URL}/1641.diff`]: () => response(yearBlockDiff('Trends Gov 2027', 'Brasília · Espaço Dois Ipês', 'agosto', '30')),
    [`${PULL_URL}/1639.diff`]: () => response(yearBlockDiff('Trends São Paulo 2027', 'São Paulo · Frei Caneca', 'maio', '04')),
    [`${PULL_URL}/1637.diff`]: () => response(BARE_EVENT_DIFF),
    [`${PULL_URL}/1547.diff`]: () => response(DOCS_ONLY_DIFF),
  }
}

describe('agenda-tech-brasil parsing primitives', () => {
  it('reads Portuguese month names, day lists and real calendar days', () => {
    expect(monthNumber('março')).toBe(3)
    expect(monthNumber('Dezembro')).toBe(12)
    expect(monthNumber('Smarch')).toBeNull()
    expect(monthNumber(null)).toBeNull()

    expect(parseDayNumbers(['09', '10'])).toEqual([9, 10])
    expect(parseDayNumbers('04, 05')).toEqual([4, 5])
    expect(parseDayNumbers(['40', '0', 'x'])).toEqual([])

    expect(isoDay(2026, 12, 9)).toBe('2026-12-09')
    expect(isoDay(2026, 2, 30)).toBeNull()
    expect(yearFromText('Latinoware 2026')).toBe(2026)
    expect(yearFromText('Trends Gov')).toBeNull()
  })

  it('maps the three source formats and refuses a fourth', () => {
    expect(formatFromTipo('presencial')).toBe('in-person')
    expect(formatFromTipo('Híbrido')).toBe('hybrid')
    expect(formatFromTipo('online')).toBe('online')
    expect(formatFromTipo('remoto')).toBeNull()
    expect(formatFromText('Agenda/Evento: DevFest - Presencial')).toBe('in-person')
    expect(formatFromText(null)).toBeNull()
  })

  it('splits a fused city/venue, a state label, and repairs a quoted image URL', () => {
    expect(splitCityVenue('Brasília · Espaço Dois Ipês')).toEqual({
      city: 'Brasília',
      venue: 'Espaço Dois Ipês',
    })
    expect(splitCityVenue('Porto Alegre')).toEqual({ city: 'Porto Alegre', venue: null })
    expect(splitCityVenue('')).toEqual({ city: null, venue: null })

    expect(stateFromForm('Pernambuco (PE)')).toBe('PE')
    expect(stateFromForm('SP')).toBe('SP')
    expect(stateFromForm('Pernambuco')).toBeNull()

    // The bot writes a delimiter inside the value; `new URL` alone would encode it.
    expect(safeImageUrl('https://github.com/user-attachments/assets/x"'))
      .toBe('https://github.com/user-attachments/assets/x')
    expect(safeImageUrl('not a url')).toBeNull()
  })
})

describe('database.json tree', () => {
  it('turns the merged calendar into records and keeps the caveats', () => {
    const parsed = databaseRecords(DATABASE)
    expect(parsed).not.toBeNull()
    const records = parsed!.flatMap(entry => (entry.kind === 'record' ? [entry.record] : []))
    const filtered = parsed!.flatMap(entry => (entry.kind === 'filtered' ? [entry.filtered] : []))

    const tdcx = records.find(record => record.name === 'TDCX PORTO ALEGRE')
    expect(tdcx?.startDate).toBe('2026-12-09')
    expect(tdcx?.endDate).toBe('2026-12-10')
    expect(tdcx?.format).toBe('hybrid')
    expect(tdcx?.state).toBe('RS')

    const online = records.find(record => record.name === 'DevOps na Nuvem')
    expect(online?.city).toBeNull()
    expect(online?.format).toBe('online')

    const tba = records.find(record => record.name === 'Latinoware 2026')
    expect(tba?.startDate).toBeNull()
    expect(tba?.format).toBe('in-person')

    expect(filtered.map(entry => entry.name)).toContain('Encontro Remoto')
    expect(filtered[0]?.reason).toContain('remoto')
  })

  it('returns null when the tree moved and an empty list when it is legitimately empty', () => {
    expect(databaseRecords({ items: [] })).toBeNull()
    expect(databaseRecords(null)).toBeNull()
    expect(databaseRecords({ eventos: [], tba: [] })).toEqual([])
  })

  it('drops a row without a name and leaves the end date out when days are out of order', () => {
    const missing = rowToRecord({ data: ['01'] }, { year: 2026, month: 12 })
    expect(missing.kind).toBe('filtered')

    const crossing = rowToRecord(
      { nome: 'Virada', data: ['31', '01'], tipo: 'presencial', url: 'https://example.test/x' },
      { year: 2026, month: 12 },
    )
    if (crossing.kind !== 'record') throw new Error('expected a record')
    expect(crossing.record.startDate).toBe('2026-12-31')
    expect(crossing.record.endDate).toBeNull()
    expect(crossing.record.notes.join(' ')).toContain('fora de ordem')
  })
})

describe('pull-request diffs', () => {
  it('reads a whole added year block and a bare added event row', () => {
    const block = extractAddedJson(yearBlockDiff('Trends Gov 2027', 'Brasília · Espaço Dois Ipês', 'agosto', '30'))
    expect(block.touchesDatabase).toBe(true)
    expect(block.broken).toBe(0)
    expect(block.objects).toHaveLength(1)

    const bare = extractAddedJson(BARE_EVENT_DIFF)
    expect(bare.objects).toHaveLength(1)

    const docs = extractAddedJson(DOCS_ONLY_DIFF)
    expect(docs.touchesDatabase).toBe(false)
    expect(docs.objects).toEqual([])
  })

  it('counts a fragment the hunk cut in half instead of dropping it silently', () => {
    const cut = `diff --git a/src/db/database.json b/src/db/database.json
--- a/src/db/database.json
+++ b/src/db/database.json
@@ -10,6 +10,9 @@
+            {
+              "nome": "Meio objeto",
+              "data": ["01"]
`
    const extraction = extractAddedJson(cut)
    expect(extraction.touchesDatabase).toBe(true)
    expect(extraction.objects).toEqual([])
    expect(extraction.broken).toBe(1)
  })

  it('places a year block from its own ano/mes and needs a fallback for a bare row', () => {
    const block = extractAddedJson(yearBlockDiff('Trends Gov 2027', 'Brasília', 'agosto', '30'))
    const fromBlock = recordsFromAddedObject(block.objects[0])
    if (fromBlock[0]?.kind !== 'record') throw new Error('expected a record')
    expect(fromBlock[0].record.startDate).toBe('2027-08-30')
    expect(fromBlock[0].record.notes.join(' ')).not.toContain('issue')

    const bare = extractAddedJson(BARE_EVENT_DIFF)
    const withoutFallback = recordsFromAddedObject(bare.objects[0]!)
    if (withoutFallback[0]?.kind !== 'record') throw new Error('expected a record')
    expect(withoutFallback[0].record.startDate).toBeNull()

    const withFallback = recordsFromAddedObject(bare.objects[0]!, {
      year: 2026,
      month: 12,
      note: 'ano/mês da issue #1636',
    })
    if (withFallback[0]?.kind !== 'record') throw new Error('expected a record')
    expect(withFallback[0].record.startDate).toBe('2026-12-12')
    expect(withFallback[0].record.notes.join(' ')).toContain('ano/mês da issue #1636')
  })

  it('finds the submission form behind a PR body', () => {
    expect(linkedIssue('Closes #1642')).toBe(1642)
    expect(linkedIssue('chore: nothing')).toBeNull()
  })
})

describe('issue form', () => {
  it('reads only the answered fields, including the image inside the HTML', () => {
    const form = parseIssueForm(ISSUE_RODA_2026)
    expect(form).not.toBeNull()
    expect(form!.name).toBe('Roda de Conversa Online: Nuvem, Carreira e Certificações AWS')
    expect(form!.year).toBe(2026)
    expect(form!.month).toBe(12)
    expect(form!.days).toEqual([12])
    expect(form!.imageUrl).toBe('https://github.com/user-attachments/assets/7cca8c1e-61f6-47e0-90ac-c19a91a895b0')
    // The online template never asks for a city.
    expect(form!.hasLocationFields).toBe(false)
  })

  it('keeps the location fields and the state code when the form has them', () => {
    const form = parseIssueForm(ISSUE_TRENDS_2027)
    expect(form!.city).toBe('São Paulo · Frei Caneca')
    expect(form!.state).toBe('SP')
    expect(form!.hasLocationFields).toBe(true)
    expect(form!.imageUrl).toBeNull()
  })

  it('refuses a body that is not the event template', () => {
    expect(parseIssueForm('Nome do(a) Evento/Agenda\n\nTDC Hacktown\n')).toBeNull()
    expect(parseIssueForm('')).toBeNull()
  })
})

describe('candidate mapping', () => {
  const context = { fetchedAt: FETCHED_AT, sourceUrl: DATABASE_URL }

  it('records a truncated range as a note instead of a real end date', () => {
    const parsed = rowToRecord(
      {
        nome: 'TDCX PORTO ALEGRE',
        data: ['09', '10'],
        url: 'https://thedevconf.com/tdc/2026/index.html',
        cidade: 'Porto Alegre',
        uf: 'RS',
        tipo: 'híbrido',
      },
      { year: 2026, month: 12 },
    )
    if (parsed.kind !== 'record') throw new Error('expected a record')

    const candidate = toAgendaCandidate(parsed.record, context)
    expect(candidate.startDate).toBe('2026-12-09')
    expect(candidate.endDate).toBe('2026-12-10')
    expect(candidate.status).toBe('announced')
    expect(candidate.sources[0]).toEqual({
      provider: 'agenda-tech-brasil',
      url: DATABASE_URL,
      fetchedAt: FETCHED_AT,
    })
    expect(candidate.notes?.join(' ')).toContain('último dia submetido')
    expect(eventFrontmatterStrictSchema.safeParse(
      buildFrontmatterInput(candidate, { slug: 'tdcx-porto-alegre-2026', verifiedAt: '2026-12-02' }),
    ).success).toBe(true)
  })

  it('enters a dateless row as tbd in the year its own name states', () => {
    const parsed = rowToRecord(
      { nome: 'Latinoware 2026', url: 'https://latinoware.org/', cidade: 'Foz Do Iguaçu', uf: 'PR', tipo: 'presencial' },
      { year: null, month: null },
    )
    if (parsed.kind !== 'record') throw new Error('expected a record')

    const candidate = toAgendaCandidate(parsed.record, context)
    expect(candidate.startDate).toBeNull()
    expect(candidate.status).toBe('tbd')
    expect(candidate.editionYear).toBe(2026)
    expect(candidate.notes?.join(' ')).toContain('sem data')
  })

  it('drops city and state for an online row and keeps no invented fields', () => {
    const parsed = rowToRecord(
      { nome: 'DevOps na Nuvem', data: ['12'], url: 'https://example.test/x', cidade: '', uf: '', tipo: 'online' },
      { year: 2026, month: 12 },
    )
    if (parsed.kind !== 'record') throw new Error('expected a record')

    const candidate = toAgendaCandidate(parsed.record, context)
    expect(candidate.city).toBeNull()
    expect(candidate.state).toBeNull()
    expect(candidate.country).toBeUndefined()
    expect(candidate.price).toBeUndefined()
    expect(candidate.tickets).toBeUndefined()
    expect(candidate.c4p).toBeUndefined()
    expect(candidate.image).toBeNull()
  })
})

describe('agendatech adapter', () => {
  it('reads the merged calendar and the queue, and sources every row', async () => {
    const { fetchImpl, seen } = fakeFetch(happyRoutes())
    const result = await fetchAgendatech({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })

    expect(result.source).toBe('agendatech')
    expect(result.fetchedAt).toBe(FETCHED_AT)
    expect(result.warnings).toEqual([])

    const names = result.candidates.map(candidate => candidate.name)
    // The queue is the radar and lands first; the archive follows newest first.
    expect(names).toEqual([
      'Trends São Paulo 2027',
      'Trends Gov 2027',
      'Roda de Conversa Online: Nuvem, Carreira e Certificações AWS',
      'Latinoware 2026',
      'DevOps na Nuvem',
      'TDCX PORTO ALEGRE',
    ])

    const trends = result.candidates.find(candidate => candidate.name === 'Trends Gov 2027')!
    expect(trends.startDate).toBe('2027-08-30')
    expect(trends.city).toBe('Brasília')
    expect(trends.venue).toBe('Espaço Dois Ipês')
    expect(trends.sources[0]!.url).toBe(`${PULL_URL}/1641.diff`)

    // The bare diff has only the days; the linked issue supplies year and month.
    const roda = result.candidates.find(candidate => candidate.name.startsWith('Roda de Conversa'))!
    expect(roda.startDate).toBe('2026-12-12')
    expect(roda.format).toBe('online')
    expect(roda.image?.src).toBe('https://github.com/user-attachments/assets/7cca8c1e-61f6-47e0-90ac-c19a91a895b0')
    expect(roda.image?.credit).toBe(`${PULL_URL}/1637.diff`)
    expect(roda.notes?.join(' ')).toContain('issue #1636')
    expect(roda.sources[0]!.url).toBe(`${PULL_URL}/1637.diff`)

    // One submission is one candidate: 1639 repeats the 1643 payload.
    expect(result.filtered.map(entry => entry.reason).join(' ')).toContain('já visto')
    // Docs-only PRs and an unlabelled format are reported, not guessed.
    expect(result.filtered.some(entry => entry.reason.includes('PR sem alteração'))).toBe(true)
    expect(result.filtered.some(entry => entry.reason.includes('sem rótulo de formato'))).toBe(true)
    expect(result.filtered.some(entry => entry.reason.includes('remoto'))).toBe(true)

    // 1 database + 1 issue list + 5 PR diffs.
    expect(result.requests).toBe(7)
    expect(seen).toContain(DATABASE_URL)
    expect(seen).toContain(ISSUES_URL)
  })

  it('reports a blocked provider instead of an empty week', async () => {
    const { fetchImpl } = fakeFetch({
      [DATABASE_URL]: () => response('rate limited', 403),
      [ISSUES_URL]: () => response('forbidden', 403),
    })
    const result = await fetchAgendatech({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })

    expect(result.candidates).toHaveLength(0)
    expect(result.warnings.filter(warning => warning.code === 'blocked')).toHaveLength(2)
    expect(result.warnings.some(warning => warning.code === 'zero-results')).toBe(true)
    expect(result.warnings.find(warning => warning.url === ISSUES_URL)?.message).toContain('GITHUB_TOKEN')
  })

  it('distinguishes a changed tree from a legitimately empty one', async () => {
    const changed = fakeFetch({
      [DATABASE_URL]: () => response(JSON.stringify({ items: [] })),
      [ISSUES_URL]: () => response(JSON.stringify({ message: 'Not Found' })),
    })
    const shifted = await fetchAgendatech({ now: NOW, fetchImpl: changed.fetchImpl, throttleMs: 0, cacheTtlMs: 0 })
    expect(shifted.warnings.filter(warning => warning.code === 'shape-changed')).toHaveLength(2)

    const empty = fakeFetch({
      [DATABASE_URL]: () => response(JSON.stringify({ eventos: [], tba: [] })),
      [ISSUES_URL]: () => response(JSON.stringify([])),
    })
    const quiet = await fetchAgendatech({ now: NOW, fetchImpl: empty.fetchImpl, throttleMs: 0, cacheTtlMs: 0 })
    expect(quiet.warnings.some(warning => warning.code === 'shape-changed')).toBe(false)
    expect(quiet.warnings.some(warning => warning.code === 'zero-results')).toBe(true)
  })

  it('shouts when a diff touches database.json but the event fields were renamed', async () => {
    const routes = happyRoutes()
    routes[`${PULL_URL}/1639.diff`] = () => response(RENAMED_KEY_DIFF)
    const { fetchImpl } = fakeFetch(routes)
    const result = await fetchAgendatech({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })

    const changed = result.warnings.find(warning => warning.code === 'shape-changed')
    expect(changed?.url).toBe(`${PULL_URL}/1639.diff`)
    expect(changed?.message).toContain('nenhum objeto de evento')
    // The rest of the run still lands.
    expect(result.candidates.some(candidate => candidate.name === 'Trends Gov 2027')).toBe(true)
  })

  it('falls back to the issue form when a PR diff is unavailable', async () => {
    const routes = happyRoutes()
    routes[`${PULL_URL}/1637.diff`] = () => response('server error', 500)
    const { fetchImpl } = fakeFetch(routes)
    const result = await fetchAgendatech({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })

    expect(result.warnings.some(warning => warning.code === 'partial')).toBe(true)
    const fromForm = result.candidates.find(candidate => candidate.name.startsWith('Roda de Conversa'))
    expect(fromForm?.startDate).toBe('2026-12-12')
    expect(fromForm?.sources[0]!.url).toContain('/issues/1636')
  })

  it('parses the queue listing shape the API returns', () => {})

  it('parses the queue listing shape the API returns', () => {
    expect(parseQueue({ message: 'Not Found' })).toBeNull()
    const queue = parseQueue(ISSUES)
    expect(queue).toHaveLength(ISSUES.length)
    expect(queue![0]!.isPullRequest).toBe(true)
    expect(queue![0]!.diffUrl).toBe(`${PULL_URL}/1643.diff`)
    expect(queue![0]!.closes).toBe(1642)
    expect(queue![1]!.isPullRequest).toBe(false)
    expect(queue![1]!.htmlUrl).toContain('/issues/1642')
  })

  it('warns when a month stops being readable instead of downgrading the calendar to tbd', async () => {
    const drifted = structuredClone(DATABASE)
    drifted.eventos[0]!.meses[0]!.mes = '13'
    const routes = happyRoutes()
    routes[DATABASE_URL] = () => response(JSON.stringify(drifted))
    const { fetchImpl } = fakeFetch(routes)
    const result = await fetchAgendatech({ now: NOW, fetchImpl, throttleMs: 0, cacheTtlMs: 0 })

    const warning = result.warnings.find(entry => entry.code === 'partial')
    expect(warning?.url).toBe(DATABASE_URL)
    expect(warning?.message).toContain('tbd')
    // The rows survive as tbd so a curator can still see them.
    const tdcx = result.candidates.find(candidate => candidate.name === 'TDCX PORTO ALEGRE')
    expect(tdcx?.status).toBe('tbd')
  })
})
