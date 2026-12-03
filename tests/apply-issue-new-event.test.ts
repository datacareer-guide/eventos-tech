/**
 * `scripts/apply-issue-new-event.ts` — issue body in, one validated event file out.
 *
 * Everything here is offline: the issue body is the Markdown GitHub renders from
 * `.github/ISSUE_TEMPLATE/new_event.yml`, the corpus is a throwaway directory,
 * and the template is the real one, so a renamed label or a category the form
 * stopped offering fails this suite instead of failing silently in a workflow.
 */

import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

import { loadIssueFormTemplate } from '../scripts/apply-issue-edit'
import {
  applyNewEvent,
  ISSUE_FIELDS,
  NewEventError,
  prepareNewEvent,
  renderSummary,
} from '../scripts/apply-issue-new-event'
import { parseMarkdownFrontmatter } from '../scripts/events-validate'
import { imageFileName } from '../scripts/mirror-images'
import { eventFrontmatterStrictSchema } from '../shared/event-schema'
import { CATEGORY_LABELS } from '../shared/taxonomy'

const TEMPLATE = '.github/ISSUE_TEMPLATE/new_event.yml'
const FORM = loadIssueFormTemplate(TEMPLATE)
const SLUG = 'devopsdays-recife-2026'
const FILE = `content/events/2026/${SLUG}.md`
const SOURCE = 'https://devopsdays.org/events/2026-recife/'
const NOW = new Date('2026-01-05T12:00:00.000Z')
const BANNER = 'https://res.cloudinary.com/demo/image/upload/c_scale,w_2560/devopsdays-recife-2026.jpg'
const IMAGE_BYTES = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 4, 5, 6, 7])

const roots: string[] = []
afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

function fixtureRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'apply-issue-new-event-'))
  roots.push(root)
  return root
}

/** The answers a complete submission gives, keyed by the form's ids. */
const ANSWERS: Record<string, string> = {
  name: 'DevOpsDays Recife 2026',
  startDate: '2026-12-12T08:00:00-03:00',
  endDate: '2026-12-12T18:00:00-03:00',
  city: 'Recife',
  location: 'UNINASSAU Graças',
  isFree: 'Não',
  image: '',
  category: 'DevOps\nCloud Native',
  // The form ships this row with an empty url; it must not become a broken link.
  links: '- title: "Website"\n  url: "https://devopsdays.org/recife"\n- title: "Twitter"\n  url: ""\n',
  tickets_link: '',
  tickets_startDate: '',
  tickets_endDate: '',
  tickets_price: '',
  tickets_coupon: '',
  c4p_link: 'https://devopsdays.org/recife/cfp',
  c4p_description: '',
  c4p_requirements: 'Falar sobre DevOps\nTrazer experiência real',
  c4p_suggestions: '',
  c4p_startDate: '2026-08-01T09:00:00-03:00',
  c4p_endDate: '2026-09-30T23:59:00-03:00',
  submitter: '',
  source: SOURCE,
  description: '',
}

/**
 * The body GitHub renders: one `### label` per form item, `_No response_` for a
 * blank answer. Built from the real template, so an id or label change breaks
 * this fixture loudly.
 */
function issueBody(overrides: Partial<Record<string, string>> = {}): string {
  return Object.keys(FORM.labelById)
    .map((id) => {
      const value = overrides[id] ?? ANSWERS[id] ?? ''
      return `### ${FORM.labelById[id]}\n\n${value || '_No response_'}\n`
    })
    .join('\n')
}

/**
 * `applyNewEvent` writes the file and then the banner, so a refusal arrives as a
 * rejected promise; every case awaits it instead of the old synchronous throw.
 */
async function errorOf(run: () => Promise<unknown>): Promise<NewEventError> {
  try {
    await run()
  }
  catch (error) {
    if (error instanceof NewEventError) return error
    throw error
  }
  throw new Error('esperava que a submissão fosse recusada')
}

describe('applyNewEvent', () => {
  it('writes a file the strict schema accepts, in the year folder of the start date', async () => {
    const root = fixtureRoot()
    const event = await applyNewEvent({ root, body: issueBody(), now: NOW })

    expect(event.file).toBe(FILE)
    expect(renderSummary(event)).toMatch(/diff:\s+novo arquivo \(\+\d+ linhas\)/)
    expect(event.slug).toBe(SLUG)
    expect(event.year).toBe(2026)

    const parsed = parseMarkdownFrontmatter(readFileSync(join(root, FILE), 'utf8'))
    expect(parsed).not.toBeNull()
    const schema = eventFrontmatterStrictSchema.safeParse(parsed!.data)
    expect(schema.success, schema.success ? '' : JSON.stringify(schema.error.issues)).toBe(true)

    expect(parsed!.data.name).toBe('DevOpsDays Recife 2026')
    expect(parsed!.data.slug).toBe(SLUG)
    expect(parsed!.data.startDate).toBe('2026-12-12T08:00:00-03:00')
    expect(parsed!.data.city).toBe('Recife')
    expect(parsed!.data.categories).toEqual(['devops', 'cloud-native'])
    expect(parsed!.data.sources).toEqual([
      { provider: 'devopsdays.org', url: SOURCE, fetchedAt: NOW.toISOString() },
    ])
    expect(parsed!.data.verifiedAt).toBe('2026-01-05')
    // The form's default row with an empty url is dropped, the filled one stays.
    expect(parsed!.data.links).toEqual([{ title: 'Website', url: 'https://devopsdays.org/recife' }])
    // The prose is the ingest's: generated from the facts, not copied from the issue.
    expect(parsed!.body).toContain('DevOpsDays Recife 2026 acontece em 12 de dezembro de 2026')
  })

  it('reports the answers that have no field in the file instead of dropping them', () => {
    const event = prepareNewEvent({
      root: fixtureRoot(),
      // A multi-select is rendered comma-separated as often as one per line.
      body: issueBody({
        category: 'DevOps, Dados',
        submitter: '1cadumagalhaes',
        description: 'Um texto enviado à mão.',
      }),
      now: NOW,
    })
    const notes = event.notes.join('\n')
    expect(event.frontmatter.categories).toEqual(['devops', 'data'])
    expect(notes).toContain('1cadumagalhaes')
    expect(notes).toContain('renderEventFile')
    expect(notes).toContain('Descrição do evento')
  })

  it('refuses a submission with no source and writes nothing', async () => {
    const root = fixtureRoot()
    const error = await errorOf(() => applyNewEvent({ root, body: issueBody({ source: '' }), now: NOW }))

    expect(error.code).toBe('invalid-submission')
    expect(error.problems.join('\n')).toContain(FORM.labelById[ISSUE_FIELDS.source]!)
    expect(() => readFileSync(join(root, FILE), 'utf8')).toThrow()
  })

  it('refuses a non-canonical category', async () => {
    const error = await errorOf(() =>
      applyNewEvent({ root: fixtureRoot(), body: issueBody({ category: 'cloud' }), now: NOW }),
    )

    expect(error.code).toBe('invalid-submission')
    expect(error.problems.join('\n')).toContain('"cloud"')
    expect(error.problems.join('\n')).toContain('não é uma categoria canônica')
  })

  it('refuses a malformed date', async () => {
    const error = await errorOf(() =>
      applyNewEvent({
        root: fixtureRoot(),
        body: issueBody({ startDate: '12/12/2026' }),
        now: NOW,
      }),
    )

    expect(error.code).toBe('invalid-submission')
    expect(error.problems.join('\n')).toContain(FORM.labelById[ISSUE_FIELDS.startDate]!)
    expect(error.problems.join('\n')).toContain('ISO 8601')
  })

  it('refuses a date the schema rejects even when the shape is right', async () => {
    const error = await errorOf(() =>
      applyNewEvent({
        root: fixtureRoot(),
        body: issueBody({ endDate: '2026-12-01T18:00:00-03:00' }),
        now: NOW,
      }),
    )

    expect(error.code).toBe('schema')
    expect(error.problems.join('\n')).toContain('endDate')
  })

  it('refuses to overwrite an existing event file', async () => {
    const root = fixtureRoot()
    const absolute = join(root, FILE)
    mkdirSync(dirname(absolute), { recursive: true })
    writeFileSync(absolute, '---\nname: Já existe\n---\n', 'utf8')

    const error = await errorOf(() => applyNewEvent({ root, body: issueBody(), now: NOW }))
    expect(error.code).toBe('already-exists')
    expect(error.problems.join('\n')).toContain(FILE)
    // The existing file is untouched: a submission is never an edit.
    expect(readFileSync(absolute, 'utf8')).toContain('Já existe')
  })

  it('downloads the submitted banner before reporting success', async () => {
    const root = fixtureRoot()
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(IMAGE_BYTES as Uint8Array<ArrayBuffer>, {
        status: 200,
        headers: { 'content-type': 'image/jpeg' },
      }))

    const event = await applyNewEvent({
      root,
      body: issueBody({ image: BANNER }),
      now: NOW,
      fetchImpl,
      throttleMs: 0,
    })

    const name = imageFileName(IMAGE_BYTES, 'jpg')
    const parsed = parseMarkdownFrontmatter(readFileSync(join(root, FILE), 'utf8'))
    expect(parsed!.data.image).toMatchObject({
      src: `/img/events/${name}`,
      origin: BANNER,
      alt: 'DevOpsDays Recife 2026',
    })
    expect(readdirSync(join(root, 'public', 'img', 'events'))).toEqual([name])
    // The summary and the PR body are built from the record as it is on disk.
    expect(event.markdown).toBe(readFileSync(join(root, FILE), 'utf8'))
    // The summary and the pull request say where the cover came from.
    expect(renderSummary(event)).toContain(`/img/events/${name} (baixada de ${BANNER})`)
    // The stored 2560 px original is never what lands in the repository.
    expect(String(fetchImpl.mock.calls[0]?.[0])).toContain('c_fill,w_800,h_450')
  })

  it('keeps the remote URL and says so when the banner cannot be downloaded', async () => {
    const root = fixtureRoot()
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response('gone', { status: 404 }))

    const event = await applyNewEvent({
      root,
      body: issueBody({ image: BANNER }),
      now: NOW,
      fetchImpl,
      throttleMs: 0,
    })

    const parsed = parseMarkdownFrontmatter(readFileSync(join(root, FILE), 'utf8'))
    expect((parsed!.data.image as Record<string, unknown>).src).toBe(BANNER)
    expect(event.notes.join('\n')).toContain('não foi possível espelhar')
    // The reviewer reads the failure where the decision is made.
    expect(renderSummary(event)).toContain('não foi possível espelhar')
    expect(() => readdirSync(join(root, 'public', 'img', 'events'))).toThrow()
  })
})

describe('the submission form', () => {
  it('declares every id the script reads', () => {
    for (const id of Object.values(ISSUE_FIELDS)) {
      expect(FORM.labelById[id], id).toBeTruthy()
    }
  })

  it('offers exactly the canonical category labels', () => {
    expect(FORM.optionsById[ISSUE_FIELDS.categories]).toEqual(Object.values(CATEGORY_LABELS))
  })
})
