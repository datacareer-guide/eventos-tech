/**
 * `scripts/apply-issue-edit.ts` — issue body in, one frontmatter field out.
 *
 * Everything here is offline: the issue body is the Markdown GitHub renders
 * from `.github/ISSUE_TEMPLATE/edit_event.yml`, the corpus is a throwaway
 * directory, and the template is the real one, so a renamed label in the form
 * fails this suite instead of failing silently in a workflow.
 */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

import {
  applyIssueEdit,
  EDITABLE_FIELDS,
  IssueEditError,
  loadIssueFormTemplate,
  prepareIssueEdit,
  type IssueEditErrorCode,
} from '../scripts/apply-issue-edit'
import { parseMarkdownFrontmatter } from '../scripts/events-validate'
import { renderEventFile } from '../scripts/ingest/normalize'
import type { EventFrontmatter } from '../shared/event-schema'

const SLUG = 'devopsdays-recife-2026'
const FILE = `content/events/2026/${SLUG}.md`
const BODY = 'DevOpsDays Recife acontece em 12 de dezembro de 2026, no Recife.\n\n## Sobre\n\nTexto com acentuação: ação, coração.\n'

const roots: string[] = []
afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

function frontmatter(overrides: Partial<EventFrontmatter> = {}): EventFrontmatter {
  return {
    name: 'DevOpsDays Recife 2026',
    slug: SLUG,
    status: 'confirmed',
    startDate: '2026-12-12T08:00:00-03:00',
    endDate: '2026-12-12T18:00:00-03:00',
    timezone: 'America/Sao_Paulo',
    allDay: false,
    format: 'in-person',
    city: 'Recife',
    state: 'PE',
    country: 'BR',
    venue: 'UNINASSAU Graças',
    isFree: false,
    price: null,
    links: [{ title: 'Site', url: 'https://devopsdays.org/recife' }],
    tickets: null,
    c4p: null,
    categories: ['devops'],
    image: null,
    sources: [{ provider: 'devopsdays.org', url: 'https://devopsdays.org/recife', fetchedAt: '2026-01-05' }],
    verifiedAt: '2026-01-05',
    ...overrides,
  }
}

/** A throwaway repo with one canonical event file, rendered by the ingest renderer. */
function fixtureRoot(source = renderEventFile(frontmatter(), BODY)): string {
  const root = mkdtempSync(join(tmpdir(), 'apply-issue-edit-'))
  roots.push(root)
  const absolute = join(root, FILE)
  mkdirSync(dirname(absolute), { recursive: true })
  writeFileSync(absolute, source, 'utf8')
  return root
}

function fileOf(root: string): string {
  return readFileSync(join(root, FILE), 'utf8')
}

/** The Markdown GitHub renders from the form: `### <label>` then the answer. */
function issueBody(values: Partial<Record<'slug' | 'field' | 'value' | 'source', string>> = {}): string {
  return [
    '### Slug do evento',
    '',
    values.slug ?? SLUG,
    '',
    '### Campo a corrigir',
    '',
    values.field ?? 'startDate',
    '',
    '### Valor novo',
    '',
    values.value ?? '2026-12-13T08:00:00-03:00',
    '',
    '### Fonte',
    '',
    values.source ?? 'https://devopsdays.org/events/2026-recife/',
    '',
  ].join('\n')
}

function errorCode(run: () => unknown): IssueEditErrorCode {
  try {
    run()
  } catch (error) {
    if (error instanceof IssueEditError) return error.code
    throw error
  }
  throw new Error('esperava que a edição fosse recusada')
}

describe('applyIssueEdit', () => {
  it('rewrites only the requested field and keeps the body byte for byte', () => {
    const root = fixtureRoot()
    const before = fileOf(root)

    const edit = applyIssueEdit({ root, body: issueBody({ value: '2026-12-13T08:00:00-03:00' }) })
    const after = fileOf(root)

    expect(edit.field).toBe('startDate')
    expect(edit.file).toBe(FILE)
    expect(edit.previous).toBe('2026-12-12T08:00:00-03:00')
    expect(edit.next).toBe('2026-12-13T08:00:00-03:00')

    const oldFile = parseMarkdownFrontmatter(before)
    const newFile = parseMarkdownFrontmatter(after)
    expect(newFile).not.toBeNull()
    expect(newFile!.data.startDate).toBe('2026-12-13T08:00:00-03:00')

    // Every other key is untouched, and no key was added or dropped.
    expect(Object.keys(newFile!.data).sort()).toEqual(Object.keys(oldFile!.data).sort())
    for (const [key, value] of Object.entries(oldFile!.data)) {
      if (key === 'startDate') continue
      expect(newFile!.data[key], key).toEqual(value)
    }

    // The prose is not the renderer's business.
    expect(newFile!.body).toBe(oldFile!.body)

    // And the file diff is exactly one line: no reformatting of its neighbours.
    const oldLines = before.split('\n')
    const newLines = after.split('\n')
    expect(newLines).toHaveLength(oldLines.length)
    const changed = oldLines.filter((line, index) => line !== newLines[index])
    expect(changed).toHaveLength(1)
    expect(changed[0]).toContain('startDate')
  })

  it('replaces a structured field with parsed YAML, touching nothing else', () => {
    const root = fixtureRoot()
    const edit = applyIssueEdit({
      root,
      body: issueBody({
        field: 'links',
        value: '- title: Inscrições\n  url: https://doity.com.br/devopsdays-recife-2026\n',
      }),
    })

    expect(edit.next).toEqual([
      { title: 'Inscrições', url: 'https://doity.com.br/devopsdays-recife-2026' },
    ])
    const data = parseMarkdownFrontmatter(fileOf(root))!.data
    expect(data.links).toEqual(edit.next)
    expect(data.startDate).toBe('2026-12-12T08:00:00-03:00')
    expect(data.categories).toEqual(['devops'])
  })

  it('refuses an invalid date and leaves the file alone', () => {
    const root = fixtureRoot()
    const before = fileOf(root)

    expect(errorCode(() => applyIssueEdit({ root, body: issueBody({ value: '2026-13-45' }) }))).toBe('invalid-value')
    expect(fileOf(root)).toBe(before)
  })

  it('refuses a date that breaks a cross-field rule of the strict schema', () => {
    const root = fixtureRoot()
    const before = fileOf(root)

    const code = errorCode(() =>
      applyIssueEdit({ root, body: issueBody({ field: 'endDate', value: '2026-12-01T18:00:00-03:00' }) }),
    )
    expect(code).toBe('invalid-value')
    expect(fileOf(root)).toBe(before)
  })

  it('refuses an unknown slug and leaves the file alone', () => {
    const root = fixtureRoot()
    const before = fileOf(root)

    expect(errorCode(() => applyIssueEdit({ root, body: issueBody({ slug: 'evento-que-nao-existe' }) }))).toBe('unknown-slug')
    expect(fileOf(root)).toBe(before)
  })

  it('refuses a field outside the editable list', () => {
    const root = fixtureRoot()
    const before = fileOf(root)

    expect(errorCode(() => applyIssueEdit({ root, body: issueBody({ field: 'name' }) }))).toBe('unknown-field')
    expect(fileOf(root)).toBe(before)
  })

  it('refuses an edit that would not change anything', () => {
    const root = fixtureRoot()
    const before = fileOf(root)

    const code = errorCode(() =>
      applyIssueEdit({ root, body: issueBody({ value: '2026-12-12T08:00:00-03:00' }) }),
    )
    expect(code).toBe('no-change')
    expect(fileOf(root)).toBe(before)
  })

  it('refuses an edit with no source', () => {
    const root = fixtureRoot()
    const before = fileOf(root)
    const body = issueBody().replace('https://devopsdays.org/events/2026-recife/', '')

    expect(errorCode(() => prepareIssueEdit({ root, body }))).toBe('invalid-issue')
    expect(fileOf(root)).toBe(before)
  })

  it('cannot be talked into touching an arbitrary path', () => {
    const root = fixtureRoot()
    expect(errorCode(() => applyIssueEdit({ root, body: issueBody({ slug: '../../package' }) }))).toBe('invalid-issue')
  })
})

describe('the issue form', () => {
  it('offers exactly the fields the script accepts', () => {
    const form = loadIssueFormTemplate('.github/ISSUE_TEMPLATE/edit_event.yml')
    expect(form.optionsById.field).toEqual([...EDITABLE_FIELDS])
  })

  it('declares the labels the parser reads', () => {
    const form = loadIssueFormTemplate('.github/ISSUE_TEMPLATE/edit_event.yml')
    for (const label of ['Slug do evento', 'Campo a corrigir', 'Valor novo', 'Fonte']) {
      expect(form.idByLabel[label]).toBeTruthy()
    }
  })
})
