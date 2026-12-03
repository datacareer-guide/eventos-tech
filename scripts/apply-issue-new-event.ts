/**
 * `npx jiti scripts/apply-issue-new-event.ts` — "submeter evento por issue".
 *
 * `.github/ISSUE_TEMPLATE/new_event.yml` is the form behind the site's
 * "Submeter" button: it opens an issue labeled `event` and, until now, nothing
 * read it. An event existed only when a human wrote
 * `content/events/<year>/<slug>.md` by hand. This script is the missing half:
 * the issue becomes a file, the file becomes a pull request, and a curator
 * decides (ADR 003: the merge is the curation decision).
 *
 * It is the sibling of `apply-issue-edit.ts` and follows the same rules:
 *
 * 1. **The form is read, not guessed.** The label -> id map comes from
 *    `new_event.yml` itself, so renaming a label cannot silently break the
 *    parser. The field ids are the contract older links point at.
 * 2. **The ingest writes the file.** The answers become a `CandidateEvent`, and
 *    `buildFrontmatterInput` + `renderBody` + `renderEventFile` produce the
 *    frontmatter, the prose and the byte layout. A submitted event is
 *    indistinguishable from an ingested one: same key order, same slug rule
 *    (`name-year`), same generated body.
 * 3. **The schema is the judge.** `eventFrontmatterStrictSchema` has the last
 *    word, so a payload the corpus would reject can never reach a file.
 * 4. **Nothing is overwritten.** The file is created with `wx`; an existing
 *    slug is refused, because an existing event is an edit (`edit_event.yml`),
 *    not a submission.
 * 5. **A source or nothing.** The form requires a URL proving the event, and it
 *    is the only thing that goes into `sources[]`.
 * 6. **The banner comes with the event.** The submitted image is downloaded by
 *    `mirrorEventFile` before the script reports success, so a pull request from
 *    the form never carries a hotlinked cover. A download that fails is a note
 *    in the summary and the pull request body, not a lost submission.
 *
 * What the form cannot express is said out loud instead of invented: `notes[]`
 * carries the answers that have no field in the file, and the pull request body
 * states the one assumption (`format: in-person`).
 *
 * The pure helpers are exported for `tests/apply-issue-new-event.test.ts`; the
 * CLI entrypoint only runs when this file is executed directly.
 */

import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parse as parseYaml } from 'yaml'

import {
  eventFrontmatterStrictSchema,
  httpUrlSchema,
  isoDateSchema,
  type EventFrontmatter,
} from '../shared/event-schema'
import {
  CANONICAL_CATEGORIES,
  CATEGORY_LABELS,
  type CanonicalCategory,
} from '../shared/taxonomy'
import { issueSections, loadIssueFormTemplate, type IssueFormTemplate } from './apply-issue-edit'
import { createImageFetcher, mirrorEventFile } from './mirror-images'
import {
  buildFrontmatterInput,
  eventPath,
  eventSlugFor,
  eventYearFor,
  isoDay,
  isoYear,
  renderBody,
  renderEventFile,
} from './ingest/normalize'
import type { CandidateC4p, CandidateEvent, CandidateLink, CandidateTickets } from './ingest/types'

const REPO_ROOT = resolveRoot()
export const DEFAULT_TEMPLATE = '.github/ISSUE_TEMPLATE/new_event.yml'

/**
 * The form does not ask for the format, and the strict schema only allows a
 * missing city for online events while the form requires a city. In practice
 * every submission is a presencial one, and the pull request says so.
 */
export const ASSUMED_FORMAT = 'in-person' as const

/** Issue-form ids this script reads; their labels come from the template. */
export const ISSUE_FIELDS = {
  name: 'name',
  startDate: 'startDate',
  endDate: 'endDate',
  city: 'city',
  venue: 'location',
  isFree: 'isFree',
  image: 'image',
  categories: 'category',
  links: 'links',
  ticketsUrl: 'tickets_link',
  ticketsStartDate: 'tickets_startDate',
  ticketsEndDate: 'tickets_endDate',
  ticketsPrice: 'tickets_price',
  ticketsCoupon: 'tickets_coupon',
  c4pUrl: 'c4p_link',
  c4pDescription: 'c4p_description',
  c4pRequirements: 'c4p_requirements',
  c4pSuggestions: 'c4p_suggestions',
  c4pStartDate: 'c4p_startDate',
  c4pEndDate: 'c4p_endDate',
  submitter: 'submitter',
  source: 'source',
  description: 'description',
} as const

/** The dropdown offers the UI labels; frontmatter carries the canonical slugs. */
const CATEGORY_BY_LABEL = new Map<string, CanonicalCategory>(
  Object.entries(CATEGORY_LABELS).map(([slug, label]) => [label, slug as CanonicalCategory]),
)

export type NewEventErrorCode =
  | 'invalid-issue'
  | 'invalid-submission'
  | 'schema'
  | 'already-exists'

export class NewEventError extends Error {
  readonly code: NewEventErrorCode
  /**
   * Every problem found in one pass. A submitter who must fix the issue reads
   * one comment, not one comment per attempt.
   */
  readonly problems: string[]

  constructor(code: NewEventErrorCode, problems: string[]) {
    super(problems.join('; '))
    this.name = 'NewEventError'
    this.code = code
    this.problems = problems
  }
}

function resolveRoot(): string {
  return join(dirname(fileURLToPath(import.meta.url)), '..')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** The form as a label map; a broken template is the issue's problem, not a crash. */
function loadForm(path: string): IssueFormTemplate {
  try {
    return loadIssueFormTemplate(path)
  }
  catch (error) {
    throw new NewEventError('invalid-issue', [`não foi possível ler ${path}: ${messageOf(error)}`])
  }
}

function labelFor(form: IssueFormTemplate, id: string): string {
  return form.labelById[id] ?? id
}

function answer(
  sections: Map<string, string>,
  form: IssueFormTemplate,
  id: string,
): string | undefined {
  const label = form.labelById[id]
  if (label === undefined) {
    throw new NewEventError('invalid-issue', [`o formulário não declara o campo "${id}"`])
  }
  const value = sections.get(label)?.trim() ?? ''
  return value || undefined
}

function required(
  sections: Map<string, string>,
  form: IssueFormTemplate,
  id: string,
  problems: string[],
): string {
  const value = answer(sections, form, id)
  if (!value) problems.push(`${labelFor(form, id)}: campo obrigatório não preenchido`)
  return value ?? ''
}

/**
 * `[Event]: DevOpsDays Recife` -> `DevOpsDays Recife`. The form's own answer
 * wins when it is filled; the title is only a fallback for a blank field, never
 * a guess at the name.
 */
export function nameFromTitle(title: string): string {
  return title.replace(/^\s*\[[^\]]*\]\s*:?\s*/, '').trim()
}

function isRealCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2}))?$/.exec(value)
  if (!match) return false
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, , offset] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return false
  if (hourText === undefined) return true
  if (Number(hourText) > 23 || Number(minuteText) > 59 || Number(secondText ?? 0) > 59) return false
  if (offset !== 'Z' && offset !== undefined) {
    const parts = /[+-](\d{2}):(\d{2})$/.exec(offset)
    if (!parts || Number(parts[1]) > 23 || Number(parts[2]) > 59) return false
  }
  return true
}

/** The schema checks the shape; a real calendar date is checked here so 2026-02-31 cannot pass. */
function parseDate(
  raw: string | undefined,
  field: string,
  problems: string[],
): string | undefined {
  if (!raw) return undefined
  const parsed = isoDateSchema.safeParse(raw)
  if (!parsed.success) {
    problems.push(
      `${field}: "${raw}" não é ISO 8601 com fuso — use 2026-11-28T09:00:00-03:00`,
    )
    return undefined
  }
  if (!isRealCalendarDate(parsed.data)) {
    problems.push(`${field}: "${parsed.data}" não é uma data real`)
    return undefined
  }
  return parsed.data
}

function parseUrl(raw: string, field: string, problems: string[]): string {
  const parsed = httpUrlSchema.safeParse(raw)
  if (!parsed.success) {
    problems.push(`${field}: "${raw}" não é uma URL http(s) absoluta`)
    return ''
  }
  return parsed.data
}

function parseIsFree(raw: string, field: string, problems: string[]): boolean {
  const value = raw.trim().toLowerCase()
  if (['sim', 'true', 'yes'].includes(value)) return true
  if (['não', 'nao', 'false', 'no'].includes(value)) return false
  problems.push(`${field}: "${raw}" não é "Sim" nem "Não"`)
  return false
}

function parseCategories(
  raw: string | undefined,
  field: string,
  problems: string[],
): CanonicalCategory[] {
  if (!raw) return []
  const categories: CanonicalCategory[] = []
  // A multi-select renders either one answer per line or comma-separated; the
  // canonical labels contain no comma, so both shapes are unambiguous.
  for (const entry of raw.split(/[\r\n,]+/).map(line => line.trim()).filter(Boolean)) {
    const canonical = CATEGORY_BY_LABEL.get(entry)
      ?? (CANONICAL_CATEGORIES.includes(entry as CanonicalCategory) ? entry as CanonicalCategory : null)
    if (!canonical) {
      problems.push(
        `${field}: "${entry}" não é uma categoria canônica (${CANONICAL_CATEGORIES.join(', ')})`,
      )
      continue
    }
    if (!categories.includes(canonical)) categories.push(canonical)
  }
  return categories
}

/**
 * The textarea is a YAML list, and its default row has an empty `url`.
 * An entry without a URL is not a link; an entry without a title is an error,
 * because the site renders the title and the schema refuses an empty one.
 */
function parseLinks(
  raw: string | undefined,
  field: string,
  problems: string[],
): CandidateLink[] {
  if (!raw) return []
  let parsed: unknown
  try {
    parsed = parseYaml(raw)
  }
  catch (error) {
    problems.push(`${field}: YAML inválido — ${messageOf(error)}`)
    return []
  }
  if (parsed === null || parsed === undefined) return []
  if (!Array.isArray(parsed)) {
    problems.push(`${field}: informe uma lista YAML no formato "- title: ... / url: ..."`)
    return []
  }
  const links: CandidateLink[] = []
  for (const [index, entry] of parsed.entries()) {
    if (!isRecord(entry)) {
      problems.push(`${field}: o link ${index + 1} não é um mapeamento com title e url`)
      continue
    }
    const url = typeof entry.url === 'string' ? entry.url.trim() : ''
    const title = typeof entry.title === 'string' ? entry.title.trim() : ''
    if (!url) continue
    if (!title) {
      problems.push(`${field}: o link ${index + 1} precisa de um título`)
      continue
    }
    links.push({ title, url })
  }
  return links
}

function parsePrice(raw: string | undefined, field: string, problems: string[]): number | undefined {
  if (!raw) return undefined
  const value = Number(raw.replace(',', '.'))
  if (!Number.isFinite(value) || value < 0) {
    problems.push(`${field}: "${raw}" não é um valor em reais (número não negativo, sem símbolo)`)
    return undefined
  }
  return value
}

function listLines(raw: string | undefined): string[] | undefined {
  const items = raw?.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  return items && items.length > 0 ? items : undefined
}

function buildTickets(
  sections: Map<string, string>,
  form: IssueFormTemplate,
  problems: string[],
): CandidateTickets | null {
  const url = answer(sections, form, ISSUE_FIELDS.ticketsUrl)
  const startDate = parseDate(
    answer(sections, form, ISSUE_FIELDS.ticketsStartDate),
    labelFor(form, ISSUE_FIELDS.ticketsStartDate),
    problems,
  )
  const endDate = parseDate(
    answer(sections, form, ISSUE_FIELDS.ticketsEndDate),
    labelFor(form, ISSUE_FIELDS.ticketsEndDate),
    problems,
  )
  const price = parsePrice(
    answer(sections, form, ISSUE_FIELDS.ticketsPrice),
    labelFor(form, ISSUE_FIELDS.ticketsPrice),
    problems,
  )
  const couponCodes = answer(sections, form, ISSUE_FIELDS.ticketsCoupon)
    ?.split(',')
    .map(code => code.trim())
    .filter(Boolean)

  if (!url && !startDate && !endDate && price === undefined && !couponCodes) return null
  return {
    ...(url ? { url } : {}),
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
    ...(couponCodes ? { couponCodes } : {}),
    ...(price === undefined ? {} : { price: { from: price, currency: 'BRL' } }),
  }
}

function buildC4p(
  sections: Map<string, string>,
  form: IssueFormTemplate,
  problems: string[],
): CandidateC4p | null {
  const url = answer(sections, form, ISSUE_FIELDS.c4pUrl)
  const description = answer(sections, form, ISSUE_FIELDS.c4pDescription)
  const requirements = listLines(answer(sections, form, ISSUE_FIELDS.c4pRequirements))
  const suggestions = listLines(answer(sections, form, ISSUE_FIELDS.c4pSuggestions))
  const startDate = parseDate(
    answer(sections, form, ISSUE_FIELDS.c4pStartDate),
    labelFor(form, ISSUE_FIELDS.c4pStartDate),
    problems,
  )
  const endDate = parseDate(
    answer(sections, form, ISSUE_FIELDS.c4pEndDate),
    labelFor(form, ISSUE_FIELDS.c4pEndDate),
    problems,
  )

  if (!url && !description && !requirements && !suggestions && !startDate && !endDate) return null
  return {
    ...(url ? { url } : {}),
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
    ...(description ? { description } : {}),
    ...(requirements ? { requirements } : {}),
    ...(suggestions ? { suggestions } : {}),
  }
}

function providerOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  }
  catch {
    return 'issue submission'
  }
}

export interface NewEventIssue {
  /** Issue title; only a fallback for a blank name answer. */
  title: string
  /** Issue body, as GitHub rendered the form. */
  body: string
  number?: number | null
  author?: string | null
}

interface IssueInput {
  title: string
  number?: number | null
}

/** The form answers -> the candidate the ingest would have produced. */
function toCandidate(
  issue: IssueInput,
  sections: Map<string, string>,
  form: IssueFormTemplate,
  now: Date,
  problems: string[],
  notes: string[],
): CandidateEvent {
  const name = answer(sections, form, ISSUE_FIELDS.name) ?? nameFromTitle(issue.title)
  if (!name) problems.push(`${labelFor(form, ISSUE_FIELDS.name)}: campo obrigatório não preenchido`)

  const startDate = parseDate(
    required(sections, form, ISSUE_FIELDS.startDate, problems),
    labelFor(form, ISSUE_FIELDS.startDate),
    problems,
  )
  const endDate = parseDate(
    required(sections, form, ISSUE_FIELDS.endDate, problems),
    labelFor(form, ISSUE_FIELDS.endDate),
    problems,
  )
  const city = required(sections, form, ISSUE_FIELDS.city, problems)
  const venue = required(sections, form, ISSUE_FIELDS.venue, problems)
  const sourceRaw = required(sections, form, ISSUE_FIELDS.source, problems)
  const source = sourceRaw
    ? parseUrl(sourceRaw, labelFor(form, ISSUE_FIELDS.source), problems)
    : ''
  const categories = parseCategories(
    required(sections, form, ISSUE_FIELDS.categories, problems),
    labelFor(form, ISSUE_FIELDS.categories),
    problems,
  )
  const freeRaw = required(sections, form, ISSUE_FIELDS.isFree, problems)
  const isFree = freeRaw ? parseIsFree(freeRaw, labelFor(form, ISSUE_FIELDS.isFree), problems) : false
  const imageSrc = answer(sections, form, ISSUE_FIELDS.image)
  const links = parseLinks(answer(sections, form, ISSUE_FIELDS.links), labelFor(form, ISSUE_FIELDS.links), problems)

  const submitter = answer(sections, form, ISSUE_FIELDS.submitter)
  if (submitter) {
    notes.push(
      `${labelFor(form, ISSUE_FIELDS.submitter)}: "${submitter}" não vai para o arquivo — o schema aceita submitter, mas renderEventFile não escreve esse campo`,
    )
  }
  if (answer(sections, form, ISSUE_FIELDS.description)) {
    notes.push(
      `${labelFor(form, ISSUE_FIELDS.description)}: o texto enviado não é copiado; o corpo é o de renderBody, escrito a partir dos fatos estruturados`,
    )
  }

  return {
    externalId: `issue-${issue.number ?? 'new'}`,
    name,
    startDate: startDate ?? null,
    endDate: endDate ?? null,
    format: ASSUMED_FORMAT,
    city: city || null,
    venue: venue || null,
    isFree,
    categories,
    links,
    tickets: buildTickets(sections, form, problems),
    c4p: buildC4p(sections, form, problems),
    image: imageSrc ? { src: imageSrc, alt: name } : null,
    sources: [{
      provider: source ? providerOf(source) : 'issue submission',
      url: source,
      fetchedAt: now.toISOString(),
    }],
  }
}

export interface NewEvent {
  root: string
  /** Repo-relative path that will be written, e.g. `content/events/2026/x.md`. */
  file: string
  absolutePath: string
  slug: string
  year: number
  frontmatter: EventFrontmatter
  /** The whole file, already rendered by `renderEventFile`. */
  markdown: string
  /** Form answers that have no place in the file, stated instead of dropped. */
  notes: string[]
}

export interface PrepareOptions {
  /** Repository root. Defaults to the repo this script lives in. */
  root?: string
  /** Issue body, as GitHub rendered the form. */
  body: string
  /** Issue title, the fallback for a blank name answer. */
  title?: string
  number?: number | null
  /** Template path; defaults to the repo's `new_event.yml`. */
  templatePath?: string
  now?: Date
  /**
   * Mirror the submitted image before reporting success. Default true; a dry run
   * never mirrors, because it writes nothing for the image path to point into.
   */
  mirror?: boolean
  /** `fetch` injection point for the download; tests pass a fake. */
  fetchImpl?: typeof fetch
  /** Per-host spacing, default 1000 ms. */
  throttleMs?: number
}

/**
 * Issue body -> the exact file a `--write` would create. Reads, validates, and
 * renders; never writes. Every refusal is a `NewEventError` with a code and the
 * full list of problems.
 */
export function prepareNewEvent(options: PrepareOptions): NewEvent {
  const root = options.root ?? REPO_ROOT
  const now = options.now ?? new Date()
  const form = loadForm(options.templatePath ?? join(REPO_ROOT, DEFAULT_TEMPLATE))
  const sections = issueSections(options.body, Object.keys(form.idByLabel))

  const problems: string[] = []
  const notes: string[] = []
  const candidate = toCandidate(
    { title: options.title ?? '', number: options.number ?? null },
    sections,
    form,
    now,
    problems,
    notes,
  )
  if (problems.length > 0) throw new NewEventError('invalid-submission', problems)

  // The year folder follows the start date, the same rule the ingest uses; a
  // dateless candidate can only fall back to the run's year.
  const year = isoYear(candidate.startDate) ?? eventYearFor(candidate, now)
  const slug = eventSlugFor(candidate, year)
  const file = eventPath(year, slug)
  const absolutePath = join(root, file)

  if (existsSync(absolutePath)) {
    throw new NewEventError('already-exists', [
      `${file} já existe: para um evento existente use o formulário de edição, não uma submissão`,
    ])
  }

  const input = buildFrontmatterInput(candidate, { slug, verifiedAt: isoDay(now) })
  const parsed = eventFrontmatterStrictSchema.safeParse(input)
  if (!parsed.success) {
    throw new NewEventError(
      'schema',
      parsed.error.issues.map(issue => `${issue.path.join('.') || '(root)'}: ${issue.message}`),
    )
  }

  const frontmatter = parsed.data
  return {
    root,
    file,
    absolutePath,
    slug,
    year,
    frontmatter,
    markdown: renderEventFile(frontmatter, renderBody(frontmatter, now)),
    notes,
  }
}

export function writeNewEvent(event: NewEvent): NewEvent {
  mkdirSync(dirname(event.absolutePath), { recursive: true })
  try {
    // `wx`: the existence check above is a race with a concurrent run, this is not.
    writeFileSync(event.absolutePath, event.markdown, { encoding: 'utf8', flag: 'wx' })
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
      throw new NewEventError('already-exists', [`${event.file} já existe: nada foi sobrescrito`])
    }
    throw error
  }
  return event
}

/**
 * The submitted banner, localised in place. The file is already on disk, so this
 * runs the same `mirrorEventFile` the ingest runs and updates the in-memory copy
 * the summary and the pull request body are built from. A refusal keeps the
 * remote URL and becomes a note: the submission itself is never lost to a 404.
 */
async function mirrorSubmittedImage(event: NewEvent, options: PrepareOptions): Promise<NewEvent> {
  if (options.mirror === false) return event

  const outcome = await mirrorEventFile(event.absolutePath, {
    root: event.root,
    write: true,
    fetchImage: createImageFetcher({
      fetchImpl: options.fetchImpl,
      throttleMs: options.throttleMs,
    }),
    // The warnings are notes here: the summary and the PR body print them once.
    log: () => {},
  })

  if (outcome.status === 'mirrored' && outcome.target) {
    event.markdown = readFileSync(event.absolutePath, 'utf8')
    event.frontmatter = {
      ...event.frontmatter,
      image: { ...event.frontmatter.image, src: outcome.target, origin: outcome.url },
    }
    return event
  }

  if (outcome.status === 'skipped' || outcome.status === 'unreadable') {
    event.notes.push(
      `imagem: não foi possível espelhar ${outcome.url || event.absolutePath} (${outcome.failure}${outcome.detail ? `: ${outcome.detail}` : ''}); o arquivo mantém a URL remota`,
    )
  }
  return event
}

/** Issue body -> validated file on disk, banner included. */
export async function applyNewEvent(options: PrepareOptions): Promise<NewEvent> {
  return await mirrorSubmittedImage(writeNewEvent(prepareNewEvent(options)), options)
}

/** The readable summary the CLI prints: what would be written, and what was left out. */
/** `image.src`, and where it came from once it is a local copy. */
function imageSummary(frontmatter: EventFrontmatter): string {
  const image = frontmatter.image
  if (!image?.src) return '(sem imagem)'
  return image.origin ? `${image.src} (baixada de ${image.origin})` : image.src
}

export function renderSummary(event: NewEvent): string {
  const { frontmatter } = event
  const place = [frontmatter.city, frontmatter.venue].filter(Boolean).join(', ')
  const when = `${frontmatter.startDate ?? '(sem data)'} → ${frontmatter.endDate ?? '(sem data)'}`
  const lines = [
    `Novo evento validado: "${frontmatter.name}"`,
    `  arquivo:    ${event.file}`,
    `  diff:       novo arquivo (+${event.markdown.trimEnd().split('\n').length} linhas)`,
    `  slug:       ${event.slug} (pasta ${event.year})`,
    `  quando:     ${when}`,
    `  onde:       ${place || '(sem local)'}`,
    `  formato:    ${frontmatter.format} (assumido: o formulário não pergunta o formato)`,
    `  grátis:     ${frontmatter.isFree ? 'sim' : 'não'}`,
    `  categorias: ${frontmatter.categories.join(', ')}`,
    `  fonte:      ${(frontmatter.sources ?? []).map(source => `${source.url} (${source.provider})`).join('; ') || '(nenhuma)'}`,
    `  links:      ${frontmatter.links.length}`,
    `  tickets:    ${frontmatter.tickets ? 'sim' : 'não'}`,
    `  c4p:        ${frontmatter.c4p ? 'sim' : 'não'}`,
    `  imagem:     ${imageSummary(frontmatter)}`,
  ]
  if (event.notes.length > 0) {
    lines.push('  avisos:')
    for (const note of event.notes) lines.push(`    - ${note}`)
  }
  lines.push('', '--- conteúdo ---', event.markdown)
  return `${lines.join('\n')}\n`
}

export interface PrBodyContext {
  event: NewEvent
  issueNumber?: number | null
  /** The issue body, quoted so the reviewer reads the request, not a summary. */
  issueBody: string
}

/** The pull request body: the file, the facts, the assumption, and the issue. */
export function buildPrBody(context: PrBodyContext): string {
  const { event, issueNumber, issueBody } = context
  const { frontmatter } = event
  const place = [frontmatter.city, frontmatter.venue].filter(Boolean).join(', ')
  const lines = [
    `Evento novo a partir da submissão${issueNumber ? ` em #${issueNumber}` : ''}.`,
    '',
    `- **Arquivo:** \`${event.file}\``,
    `- **Slug:** \`${event.slug}\` (pasta ${event.year}, derivada do início)`,
    `- **Quando:** ${frontmatter.startDate ?? '_sem data_'} → ${frontmatter.endDate ?? '_sem data_'}`,
    `- **Onde:** ${place || '_sem local_'}`,
    `- **Formato:** ${frontmatter.format} — o formulário não pergunta o formato; presencial é a única leitura possível de uma submissão com cidade obrigatória`,
    `- **Categorias:** ${frontmatter.categories.join(', ')}`,
    `- **Fonte:** ${(frontmatter.sources ?? []).map(source => `${source.url} (${source.provider})`).join('; ')}`,
    `- **Imagem:** ${imageSummary(frontmatter)}`,
    '',
    'O arquivo foi montado por `buildFrontmatterInput` + `renderEventFile`, o mesmo caminho do',
    'ingest: mesmo slug, mesma ordem de chaves e o corpo que `renderBody` escreve a partir dos',
    'fatos estruturados. O payload passou em `eventFrontmatterStrictSchema`, e a curadoria',
    'revisa antes do merge; nada é publicado sem essa revisão.',
  ]
  if (event.notes.length > 0) {
    lines.push('', 'O que o formulário perguntou e o arquivo não guarda:', '')
    for (const note of event.notes) lines.push(`- ${note}`)
  }
  if (issueNumber) lines.push('', `Closes #${issueNumber}.`)

  const quote = issueBody
    .split(/\r?\n/)
    .map(line => (line.trim() ? `> ${line}` : '>'))
    .join('\n')
  lines.push('', '<details><summary>Issue original</summary>', '', quote, '', '</details>')
  return `${lines.join('\n')}\n`
}

/** The issue comment posted when no pull request is opened. */
export function buildFailureComment(code: string, problems: string[]): string {
  const lines = [
    'Não foi possível transformar esta submissão em um arquivo de evento, então nenhum pull request foi aberto.',
    '',
    `**Motivo (\`${code}\`):**`,
    '',
    ...problems.map(problem => `- ${problem}`),
    '',
    'O formulário exige nome, início e término em ISO 8601 com fuso, cidade, local, se é grátis,',
    'as categorias da lista e uma URL oficial que comprove o evento. Corrija a issue ou abra',
    'outra; a curadoria também pode criar o arquivo à mão.',
  ]
  return lines.join('\n')
}

interface CliOptions {
  bodyFile: string | null
  title: string | null
  root: string | null
  issueNumber: number | null
  prBody: string | null
  comment: string | null
  result: string | null
  dryRun: boolean
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    bodyFile: null,
    title: null,
    root: null,
    issueNumber: null,
    prBody: null,
    comment: null,
    result: null,
    dryRun: false,
  }
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index]
    const value = argv[index + 1]
    switch (flag) {
      case '--body-file':
        if (!value) throw new Error('--body-file precisa de um caminho')
        options.bodyFile = value
        index += 1
        break
      case '--title':
        if (!value) throw new Error('--title precisa de um texto')
        options.title = value
        index += 1
        break
      case '--root':
        if (!value) throw new Error('--root precisa de um caminho')
        options.root = value
        index += 1
        break
      case '--issue-number':
        if (!value) throw new Error('--issue-number precisa de um número')
        options.issueNumber = Number(value)
        index += 1
        break
      case '--pr-body':
        if (!value) throw new Error('--pr-body precisa de um caminho')
        options.prBody = value
        index += 1
        break
      case '--comment':
        if (!value) throw new Error('--comment precisa de um caminho')
        options.comment = value
        index += 1
        break
      case '--result':
        if (!value) throw new Error('--result precisa de um caminho')
        options.result = value
        index += 1
        break
      case '--dry-run':
        options.dryRun = true
        break
      default:
        throw new Error(`argumento desconhecido: ${flag}`)
    }
  }
  return options
}

function readIssueBody(options: CliOptions): string {
  if (options.bodyFile) return readFileSync(options.bodyFile, 'utf8')
  // The workflow passes the body as an env var: `${{ }}` inside a `run:` block
  // would let an issue author inject shell, an env var cannot.
  const fromEnv = process.env.ISSUE_BODY
  if (typeof fromEnv === 'string' && fromEnv.trim()) return fromEnv
  throw new NewEventError('invalid-issue', ['sem corpo de issue: use --body-file ou ISSUE_BODY'])
}

function readTitle(options: CliOptions): string {
  if (options.title) return options.title
  return process.env.ISSUE_TITLE ?? ''
}

function readIssueNumber(options: CliOptions): number | null {
  if (options.issueNumber !== null) return options.issueNumber
  const fromEnv = Number(process.env.ISSUE_NUMBER ?? '')
  return Number.isInteger(fromEnv) && fromEnv > 0 ? fromEnv : null
}

function isDirectRun(): boolean {
  const entry = process.argv[1]
  if (!entry) return false
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url))
  }
  catch {
    return false
  }
}

async function main(argv: string[]): Promise<number> {
  let options: CliOptions | undefined
  try {
    options = parseArgs(argv)
    const body = readIssueBody(options)
    const issueNumber = readIssueNumber(options)
    const event = options.dryRun
      ? prepareNewEvent({
          root: options.root ?? undefined,
          body,
          title: readTitle(options),
          number: issueNumber,
        })
      : await applyNewEvent({
          root: options.root ?? undefined,
          body,
          title: readTitle(options),
          number: issueNumber,
        })

    if (options.prBody) {
      writeFileSync(
        options.prBody,
        buildPrBody({ event, issueNumber, issueBody: body }),
        'utf8',
      )
    }
    if (options.result) {
      writeFileSync(
        options.result,
        `${JSON.stringify({
          ok: true,
          file: event.file,
          slug: event.slug,
          year: event.year,
          name: event.frontmatter.name,
          notes: event.notes,
        }, null, 2)}\n`,
        'utf8',
      )
    }
    process.stdout.write(renderSummary(event))
    return 0
  }
  catch (error) {
    const code = error instanceof NewEventError ? error.code : 'internal'
    const problems = error instanceof NewEventError
      ? error.problems
      : [messageOf(error)]
    if (options?.comment) {
      writeFileSync(options.comment, `${buildFailureComment(code, problems)}\n`, 'utf8')
    }
    if (options?.result) {
      writeFileSync(options.result, `${JSON.stringify({ ok: false, error: { code, problems } }, null, 2)}\n`, 'utf8')
    }
    console.error(`apply-issue-new-event: ${code}: ${problems.join('; ')}`)
    return 1
  }
}

if (isDirectRun()) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code
  }, (error: unknown) => {
    console.error(`apply-issue-new-event: internal: ${messageOf(error)}`)
    process.exitCode = 1
  })
}
