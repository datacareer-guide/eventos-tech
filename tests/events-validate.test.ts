import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

import {
  findDuplicateEvents,
  normalizeEventTitle,
  parseMarkdownFrontmatter,
  validateEventFiles,
  type EventRecord,
} from '../scripts/events-validate'

const roots: string[] = []

afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

/** Build a throwaway repo root with the given `content/events/**` files. */
function fixtureRoot(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'events-validate-'))
  roots.push(root)
  for (const [path, source] of Object.entries(files)) {
    const absolute = join(root, path)
    mkdirSync(dirname(absolute), { recursive: true })
    writeFileSync(absolute, source, 'utf8')
  }
  return root
}

function frontmatterFile(frontmatter: string, body = '## Sobre\n\nEvento.\n'): string {
  return `---\n${frontmatter.trim()}\n---\n\n${body}`
}

const VALID = `
name: Evento de Teste 2026
startDate: "2026-05-10T09:00:00-03:00"
endDate: "2026-05-11T18:00:00-03:00"
format: in-person
status: confirmed
city: São Paulo
state: SP
isFree: false
categories:
  - web
image: null
sources:
  - provider: sessionize
    url: https://sessionize.com/evento-de-teste-2026
    fetchedAt: "2026-01-05"
verifiedAt: "2026-01-05"
`

describe('parseMarkdownFrontmatter', () => {
  it('splits frontmatter from the body', () => {
    const parsed = parseMarkdownFrontmatter(frontmatterFile('name: Evento\nformat: online\ncategories:\n  - web'))
    expect(parsed?.data.name).toBe('Evento')
    expect(parsed?.body).toContain('## Sobre')
  })

  it('returns null without a frontmatter block', () => {
    expect(parseMarkdownFrontmatter('# Só markdown\n')).toBeNull()
  })

  it('rejects a non-mapping frontmatter', () => {
    expect(() => parseMarkdownFrontmatter('---\n- a\n- b\n---\n')).toThrow(/mapping/)
  })
})

describe('normalizeEventTitle', () => {
  it('strips accents, punctuation and year tokens', () => {
    expect(normalizeEventTitle('Python Brasil 2025!')).toBe('python brasil')
    expect(normalizeEventTitle('  Python  BRASIL — 2026 ')).toBe('python brasil')
    expect(normalizeEventTitle('TDC Florianópolis 2025')).toBe('tdc florianopolis')
  })

  it('keeps distinct events distinct', () => {
    expect(normalizeEventTitle('TDC Summit SP')).not.toBe(normalizeEventTitle('TDC Florianópolis'))
  })
})

describe('real content/events fixtures', () => {
  it('validates cleanly: 0 errors and 0 duplicates', () => {
    const report = validateEventFiles()
    expect(report.errors.map(error => `${error.file}: ${error.field}: ${error.message}`)).toEqual([])
    expect(report.duplicates).toEqual([])
    expect(report.files.length).toBeGreaterThanOrEqual(4)
    expect(report.files.every(file => /^content\/events\/\d{4}\//.test(file))).toBe(true)
  })

  it('skips template.md', () => {
    const root = fixtureRoot({
      'content/events/template.md': frontmatterFile('name: Template\nformat: online\ncategories:\n  - web'),
      'content/events/2026/real.md': frontmatterFile(VALID),
    })
    const report = validateEventFiles({ root })
    expect(report.files).toEqual(['content/events/2026/real.md'])
    expect(report.errors).toEqual([])
  })
})

describe('validateEventFiles diagnostics', () => {
  it('reports a schema violation with file and field', () => {
    const root = fixtureRoot({
      'content/events/2026/sem-data.md': frontmatterFile(`
name: Sem data
format: in-person
status: confirmed
city: Recife
categories:
  - web
`),
    })
    const report = validateEventFiles({ root })
    expect(report.errors.some(error =>
      error.file === 'content/events/2026/sem-data.md'
      && error.field === 'startDate'
      && error.message.includes('needs a startDate'),
    )).toBe(true)
  })

  it('rejects the TBD sentinel', () => {
    const root = fixtureRoot({
      'content/events/2026/tbd.md': frontmatterFile(`${VALID}\nvenue: TBD`),
    })
    const report = validateEventFiles({ root })
    expect(report.errors.some(error =>
      error.file === 'content/events/2026/tbd.md'
      && error.field === 'venue'
      && error.message.includes('"TBD" is not a value'),
    )).toBe(true)
  })

  it('rejects a non-http link URL', () => {
    const root = fixtureRoot({
      'content/events/2026/link.md': frontmatterFile(`${VALID}
links:
  - title: Site
    url: TBD
`),
    })
    const report = validateEventFiles({ root })
    expect(report.errors.some(error =>
      error.file === 'content/events/2026/link.md' && error.field === 'links.0.url',
    )).toBe(true)
  })

  it('rejects a non-canonical category alias', () => {
    const root = fixtureRoot({
      'content/events/2026/alias.md': frontmatterFile(`
name: Alias
startDate: "2026-04-01T09:00:00-03:00"
format: in-person
status: confirmed
city: Curitiba
categories:
  - IA
`),
    })
    const report = validateEventFiles({ root })
    expect(report.errors.some(error =>
      error.field === 'categories.0' && error.message.includes('use "ai"'),
    )).toBe(true)
  })

  it('reports a year folder that disagrees with startDate', () => {
    const root = fixtureRoot({
      'content/events/2027/misplaced.md': frontmatterFile(VALID),
    })
    const report = validateEventFiles({ root })
    expect(report.errors.some(error =>
      error.field === 'startDate' && error.message.includes('folder says 2027'),
    )).toBe(true)
  })

  it('accepts a tbd event without a date in its announced year folder', () => {
    const root = fixtureRoot({
      'content/events/2027/anunciado.md': frontmatterFile(`
name: Anunciado 2027
status: tbd
format: in-person
city: Salvador
categories:
  - community
`),
    })
    const report = validateEventFiles({ root })
    expect(report.errors).toEqual([])
  })

  it('warns when sources are missing', () => {
    const root = fixtureRoot({
      'content/events/2026/sem-fonte.md': frontmatterFile(`
name: Sem fonte
startDate: "2026-06-01T09:00:00-03:00"
format: online
status: confirmed
categories:
  - web
`),
    })
    const report = validateEventFiles({ root })
    expect(report.errors).toEqual([])
    expect(report.warnings.map(warning => warning.field)).toContain('sources')
  })
})

describe('findDuplicateEvents', () => {
  function record(overrides: Partial<EventRecord>): EventRecord {
    return {
      file: 'content/events/2026/a.md',
      slug: 'a',
      name: 'Evento',
      city: 'São Paulo',
      startDate: '2026-05-10T09:00:00-03:00',
      status: 'confirmed',
      dirYear: 2026,
      ...overrides,
    }
  }

  it('flags an exact slug collision across files', () => {
    const duplicates = findDuplicateEvents([
      record({ file: 'content/events/2026/python-brasil.md', slug: 'python-brasil' }),
      record({
        file: 'content/events/2026/python_brasil_2026.md',
        slug: 'python-brasil',
        name: 'Outro nome',
        city: 'Recife',
        startDate: '2026-08-01T09:00:00-03:00',
      }),
    ])
    expect(duplicates).toHaveLength(1)
    expect(duplicates[0]?.kind).toBe('slug')
  })

  it('flags a fuzzy duplicate: same name and city, dates within 3 days', () => {
    const duplicates = findDuplicateEvents([
      record({ file: 'content/events/2026/tdc-sp.md', slug: 'tdc-sp', name: 'TDC Summit São Paulo 2026' }),
      record({
        file: 'content/events/2026/tdc-summit-sao-paulo.md',
        slug: 'tdc-summit-sao-paulo',
        name: 'TDC  SUMMIT SAO PAULO 2026!',
        city: 'Sao Paulo',
        startDate: '2026-05-12T09:00:00-03:00',
      }),
    ])
    expect(duplicates).toHaveLength(1)
    expect(duplicates[0]?.kind).toBe('fuzzy')
  })

  it('does not flag distinct yearly editions', () => {
    const duplicates = findDuplicateEvents([
      record({ file: 'content/events/2025/tdc-sp.md', slug: 'tdc-sp', name: 'TDC Summit SP 2025', startDate: '2025-05-10T09:00:00-03:00', dirYear: 2025 }),
      record({ file: 'content/events/2026/tdc-sp.md', slug: 'tdc-sp-2026', name: 'TDC Summit SP 2026', startDate: '2026-05-10T09:00:00-03:00', dirYear: 2026 }),
    ])
    expect(duplicates).toEqual([])
  })

  it('does not flag the same name in different cities or far apart', () => {
    const duplicates = findDuplicateEvents([
      record({ file: 'content/events/2026/a.md', slug: 'a', city: 'São Paulo' }),
      record({ file: 'content/events/2026/b.md', slug: 'b', city: 'Recife' }),
      record({ file: 'content/events/2026/c.md', slug: 'c', startDate: '2026-11-10T09:00:00-03:00' }),
    ])
    expect(duplicates).toEqual([])
  })

  it('does not fuzzy-match when a date is missing', () => {
    const duplicates = findDuplicateEvents([
      record({ file: 'content/events/2026/a.md', slug: 'a', startDate: null }),
      record({ file: 'content/events/2026/b.md', slug: 'b', startDate: null }),
    ])
    expect(duplicates).toEqual([])
  })
})

describe('end-to-end duplicate detection', () => {
  it('reports duplicates found while scanning the folder', () => {
    const source = `
name: TDC Summit SP 2026
slug: tdc-sp
startDate: "2026-05-10T09:00:00-03:00"
format: in-person
status: confirmed
city: São Paulo
categories:
  - ai
`
    const root = fixtureRoot({
      'content/events/2026/tdc-sp.md': frontmatterFile(source),
      'content/events/2026/tdc-sp-copy.md': frontmatterFile(source),
    })
    const report = validateEventFiles({ root })
    expect(report.errors).toEqual([])
    expect(report.duplicates).toHaveLength(1)
    expect(report.duplicates[0]?.kind).toBe('slug')
  })
})
