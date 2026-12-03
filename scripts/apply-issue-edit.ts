/**
 * `npx jiti scripts/apply-issue-edit.ts` — "editar evento existente por issue" (#15).
 *
 * The ingest pipeline goes one way: a source produces a new file. This goes the
 * other way: a curator opens an issue that says "this event moved to a new
 * date", and the change becomes a pull request instead of a hand edit. The
 * rules that make that safe are the rules of the corpus itself:
 *
 * 1. **One field.** The editable list is closed (`EDITABLE_FIELDS`); anything
 *    else is refused, and the rewritten frontmatter is compared against the
 *    original so a renderer that drops or invents a key fails loudly instead of
 *    shipping a diff nobody asked for.
 * 2. **The same renderer as the ingest.** `renderEventFile` writes the file, so
 *    the result is canonical: key order, quoting and the body bytes the curator
 *    did not touch stay exactly as they were.
 * 3. **The schema is the judge.** The new value is parsed by the field's own
 *    schema and the whole file is re-checked by `eventFrontmatterStrictSchema`,
 *    which is what carries the cross-field rules (endDate after startDate, a
 *    confirmed event having a date).
 * 4. **A source or nothing.** The issue form demands a URL proving the change;
 *    the script refuses the request without one.
 *
 * The issue body arrives as Markdown rendered by GitHub from the form, so the
 * `### <label>` headings are the only structure there is. The label -> id map is
 * read from `.github/ISSUE_TEMPLATE/edit_event.yml` itself, so renaming a label
 * in the form cannot silently break the parser.
 *
 * The pure helpers are exported for `tests/apply-issue-edit.test.ts`; the CLI
 * entrypoint only runs when this file is executed directly, which keeps an
 * `import` from the test suite side-effect free.
 */

import { existsSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parse as parseYaml } from 'yaml'
import { z } from 'zod'

import {
  eventC4pSchema,
  eventFrontmatterStrictSchema,
  eventLinkSchema,
  eventPriceSchema,
  eventStatusSchema,
  eventTicketsSchema,
  httpUrlSchema,
  isoDateSchema,
  type EventFrontmatter,
} from '../shared/event-schema'
import { parseMarkdownFrontmatter } from './events-validate'
import { EVENTS_DIR, renderEventFile } from './ingest/normalize'

const REPO_ROOT = resolveRoot()
export const DEFAULT_TEMPLATE = '.github/ISSUE_TEMPLATE/edit_event.yml'

/**
 * The fields a curator may change through an issue. Deliberately narrow: `name`,
 * `categories` and `image` are identity, and moving an event to another year is
 * a file move that a review should see as one.
 */
export const EDITABLE_FIELDS = [
  'startDate',
  'endDate',
  'status',
  'city',
  'state',
  'venue',
  'links',
  'tickets',
  'c4p',
  'isFree',
  'price',
] as const

export type EditableField = (typeof EDITABLE_FIELDS)[number]

/** Issue-form ids the script reads; the labels for them come from the template. */
export const ISSUE_FIELDS = {
  slug: 'slug',
  field: 'field',
  value: 'value',
  source: 'source',
} as const

export type IssueEditErrorCode =
  | 'invalid-issue'
  | 'unknown-field'
  | 'unknown-slug'
  | 'invalid-value'
  | 'no-change'
  | 'render-drift'

export class IssueEditError extends Error {
  readonly code: IssueEditErrorCode

  constructor(code: IssueEditErrorCode, message: string) {
    super(message)
    this.name = 'IssueEditError'
    this.code = code
  }
}

function resolveRoot(): string {
  return join(dirname(fileURLToPath(import.meta.url)), '..')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Structural equality; order-insensitive for objects, so YAML key order is not a diff. */
export function sameValue(left: unknown, right: unknown): boolean {
  if (left === right) return true
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right)) return false
    if (left.length !== right.length) return false
    return left.every((entry, index) => sameValue(entry, right[index]))
  }
  if (isRecord(left) && isRecord(right)) {
    const leftKeys = Object.keys(left).sort()
    const rightKeys = Object.keys(right).sort()
    if (leftKeys.length !== rightKeys.length) return false
    return leftKeys.every((key, index) => key === rightKeys[index] && sameValue(left[key], right[key]))
  }
  return false
}

export interface IssueFormTemplate {
  /** id -> label, i.e. how the id is rendered back into the issue body. */
  labelById: Record<string, string>
  /** label -> id, i.e. how a `### heading` is read back into an id. */
  idByLabel: Record<string, string>
  /** ids of the `dropdown` items, in template order. */
  optionsById: Record<string, string[]>
}

interface RawTemplateItem {
  id?: unknown
  type?: unknown
  attributes?: { label?: unknown, options?: unknown }
}

/** Reads the issue form so the parser and the form cannot drift apart. */
export function loadIssueFormTemplate(path: string): IssueFormTemplate {
  let raw: unknown
  try {
    raw = parseYaml(readFileSync(path, 'utf8'))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new IssueEditError('invalid-issue', `não foi possível ler ${path}: ${message}`)
  }
  const items = isRecord(raw) && Array.isArray(raw.body) ? (raw.body as RawTemplateItem[]) : []
  const labelById: Record<string, string> = {}
  const idByLabel: Record<string, string> = {}
  const optionsById: Record<string, string[]> = {}

  for (const item of items) {
    const id = typeof item.id === 'string' ? item.id : ''
    const label = typeof item.attributes?.label === 'string' ? item.attributes.label : ''
    if (!id || !label) continue
    labelById[id] = label
    idByLabel[label] = id

    if (item.type === 'dropdown' && Array.isArray(item.attributes?.options)) {
      optionsById[id] = (item.attributes.options as unknown[])
        .map(option => (typeof option === 'string' ? option : isRecord(option) && typeof option.label === 'string' ? option.label : ''))
        .filter(Boolean)
    }
  }

  if (Object.keys(labelById).length === 0) {
    throw new IssueEditError('invalid-issue', `${path} não declara nenhum campo de formulário`)
  }
  return { labelById, idByLabel, optionsById }
}

/**
 * GitHub renders each form answer under its label as a `### heading`. Only
 * headings that are a known label switch sections, so a value that happens to
 * contain a `###` line stays where it was typed.
 */
export function issueSections(body: string, labels: string[]): Map<string, string> {
  const known = new Set(labels)
  const sections = new Map<string, string>()
  let current: string | null = null
  let buffer: string[] = []

  const flush = () => {
    if (current === null) return
    const value = buffer.join('\n').trim()
    // GitHub fills an empty answer with this, and it is not a value.
    sections.set(current, value === '_No response_' ? '' : value)
  }

  for (const line of body.split(/\r?\n/)) {
    const heading = /^#{1,6}\s+(.+?)\s*$/.exec(line)
    const title = heading?.[1]
    if (title && known.has(title)) {
      flush()
      current = title
      buffer = []
      continue
    }
    if (current !== null) buffer.push(line)
  }
  flush()
  return sections
}

export interface IssueEditRequest {
  slug: string
  field: string
  value: string
  source: string
}

function pick(sections: Map<string, string>, form: IssueFormTemplate, id: string): string {
  const label = form.labelById[id]
  if (!label) {
    throw new IssueEditError('invalid-issue', `o formulário não declara o campo "${id}"`)
  }
  const value = sections.get(label) ?? ''
  if (!value) {
    throw new IssueEditError('invalid-issue', `a issue não preencheu o campo "${label}"`)
  }
  return value
}

/**
 * The slug the form asks for is the file name without `.md`; a pasted path or a
 * pasted file name is accepted and reduced to it, then checked against the same
 * regex the frontmatter schema uses. Nothing else can reach the filesystem.
 */
export function normalizeSlug(raw: string): string {
  const value = raw.trim()
  // A pasted path is fine as long as it is a path to a file; `..` never is.
  if (value.includes('..')) {
    throw new IssueEditError('invalid-issue', `slug inválido: "${value}"`)
  }
  const last = value.split(/[\\/]/).pop() ?? ''
  const slug = last.replace(/\.md$/i, '').trim()
  const parsed = z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'use o slug em minúsculas, separado por hífen')
    .safeParse(slug)
  if (!parsed.success) {
    throw new IssueEditError('invalid-issue', `slug inválido: "${raw.trim()}" — ${parsed.error.issues[0]?.message ?? ''}`)
  }
  return parsed.data
}

export function readIssueEdit(body: string, form: IssueFormTemplate): IssueEditRequest {
  const sections = issueSections(body, Object.keys(form.idByLabel))
  const source = pick(sections, form, ISSUE_FIELDS.source)
  const url = httpUrlSchema.safeParse(source)
  if (!url.success) {
    throw new IssueEditError('invalid-value', `fonte: "${source}" não é uma URL http(s)`)
  }
  return {
    slug: normalizeSlug(pick(sections, form, ISSUE_FIELDS.slug)),
    field: pick(sections, form, ISSUE_FIELDS.field).trim(),
    value: pick(sections, form, ISSUE_FIELDS.value),
    source: url.data,
  }
}

function invalidValue(field: string, message: string): IssueEditError {
  return new IssueEditError('invalid-value', `${field}: ${message}`)
}

function describeIssues(issues: z.ZodIssue[]): string {
  return issues
    .map(issue => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('; ')
}

function fromYaml(field: string, raw: string): unknown {
  try {
    return parseYaml(raw)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw invalidValue(field, `YAML inválido — ${message}`)
  }
}

function parseStructured<Schema extends z.ZodTypeAny>(
  field: string,
  raw: string,
  schema: Schema,
): z.infer<Schema> {
  const parsed = schema.safeParse(fromYaml(field, raw))
  if (!parsed.success) throw invalidValue(field, describeIssues(parsed.error.issues))
  return parsed.data
}

function isRealIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2}))?$/.exec(value)
  if (!match) return false
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, , offset] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return false
  if (hourText === undefined) return true
  const hour = Number(hourText)
  const minute = Number(minuteText)
  const second = Number(secondText ?? 0)
  if (hour > 23 || minute > 59 || second > 59) return false
  if (offset !== 'Z' && offset !== undefined) {
    const offsetParts = /[+-](\d{2}):(\d{2})$/.exec(offset)
    if (!offsetParts || Number(offsetParts[1]) > 23 || Number(offsetParts[2]) > 59) return false
  }
  return true
}

function parseCheckbox(raw: string): boolean {
  const value = raw.trim().toLowerCase()
  if (['sim', 'true', 'yes'].includes(value)) return true
  if (['não', 'nao', 'false', 'no'].includes(value)) return false
  throw invalidValue('isFree', `"${raw.trim()}" não é sim nem não`)
}

/**
 * One field -> the value that will be written. The per-field schema is the
 * scalar's own schema from `shared/event-schema.ts`, so a value the corpus would
 * reject can never be produced here.
 */
export function parseFieldValue(field: EditableField, raw: string): unknown {
  if (['startDate', 'endDate'].includes(field)) {
    const parsed = isoDateSchema.safeParse(raw.trim())
    if (!parsed.success) throw invalidValue(field, parsed.error.issues[0]?.message ?? 'data inválida')
    // The schema checks the shape; validate calendar/time ranges too, so an
    // impossible date such as 2026-02-31 cannot reach the file.
    if (!isRealIsoDate(parsed.data)) throw invalidValue(field, `"${parsed.data}" não é uma data real`)
    return parsed.data
  }
  if (field === 'status') {
    const parsed = eventStatusSchema.safeParse(raw.trim())
    if (!parsed.success) throw invalidValue(field, describeIssues(parsed.error.issues))
    return parsed.data
  }
  if (['city', 'state', 'venue'].includes(field)) {
    const parsed = z.string().trim().min(1).safeParse(raw)
    if (!parsed.success) throw invalidValue(field, 'valor vazio')
    return parsed.data
  }
  if (field === 'isFree') return parseCheckbox(raw)
  if (field === 'links') return parseStructured(field, raw, z.array(eventLinkSchema))
  if (field === 'tickets') {
    const value = parseStructured(field, raw, eventTicketsSchema)
    if (value === undefined) throw invalidValue(field, 'informe um mapeamento YAML ou null')
    return value
  }
  if (field === 'c4p') {
    const value = parseStructured(field, raw, eventC4pSchema)
    if (value === undefined) throw invalidValue(field, 'informe um mapeamento YAML ou null')
    return value
  }
  const price = parseStructured(field, raw, eventPriceSchema)
  if (price === undefined) throw invalidValue(field, 'informe um mapeamento YAML ou null')
  return price
}

function listEventFiles(dir: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      found.push(...listEventFiles(path))
      continue
    }
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue
    if (entry.name === 'template.md') continue
    found.push(path)
  }
  return found.sort()
}

interface LocatedFile {
  absolutePath: string
  file: string
  source: string
  data: Record<string, unknown>
  body: string
}

/**
 * The slug is a file name, but the site also reads a `slug:` from frontmatter,
 * so both are honoured. An ambiguous slug is an error, never a guess: editing
 * the wrong edition is exactly the bug this feature exists to avoid.
 */
function locateEvent(root: string, slug: string): LocatedFile {
  const eventsRoot = join(root, EVENTS_DIR)
  if (!existsSync(eventsRoot) || !statSync(eventsRoot).isDirectory()) {
    throw new IssueEditError('unknown-slug', `${EVENTS_DIR}/ não existe em ${root}`)
  }

  const files = listEventFiles(eventsRoot)
  const byName = files.filter(absolute => basename(absolute, '.md') === slug)
  const candidates = byName.length > 0
    ? byName
    : files.filter(absolute => {
        const parsed = parseMarkdownFrontmatter(readFileSync(absolute, 'utf8'))
        return parsed !== null && typeof parsed.data.slug === 'string' && parsed.data.slug.trim() === slug
      })

  if (candidates.length === 0) {
    throw new IssueEditError('unknown-slug', `nenhum evento com o slug "${slug}" em ${EVENTS_DIR}/`)
  }
  if (candidates.length > 1) {
    const list = candidates.map(absolute => relative(root, absolute).split(sep).join('/')).join(', ')
    throw new IssueEditError('unknown-slug', `o slug "${slug}" é ambíguo: ${list}`)
  }

  const absolutePath = candidates[0]!
  const source = readFileSync(absolutePath, 'utf8')
  const parsed = parseMarkdownFrontmatter(source)
  if (!parsed) {
    throw new IssueEditError('unknown-slug', `${slug}: arquivo sem frontmatter`)
  }
  return {
    absolutePath,
    file: relative(root, absolutePath).split(sep).join('/'),
    source,
    data: parsed.data,
    body: parsed.body,
  }
}

export interface IssueEdit {
  root: string
  /** Repo-relative path of the file that will be written, e.g. `content/events/2026/x.md`. */
  file: string
  absolutePath: string
  slug: string
  field: EditableField
  previous: unknown
  next: unknown
  source: string
  /** The whole file, already rendered by `renderEventFile`. */
  markdown: string
  /** Strict-schema problems that belong to other fields and predate this edit. */
  warnings: string[]
}

export interface PrepareOptions {
  /** Repository root. Defaults to the repo this script lives in. */
  root?: string
  /** Issue body, as GitHub rendered it from the form. */
  body: string
  /** Template path; defaults to the repo's `edit_event.yml`. */
  templatePath?: string
}

/**
 * Issue body -> the exact file a `--write` would produce. Reads, validates, and
 * renders; never writes. Every refusal is an `IssueEditError` with a code.
 */
export function prepareIssueEdit(options: PrepareOptions): IssueEdit {
  const root = options.root ?? REPO_ROOT
  const form = loadIssueFormTemplate(options.templatePath ?? join(REPO_ROOT, DEFAULT_TEMPLATE))
  const request = readIssueEdit(options.body, form)

  const field = EDITABLE_FIELDS.find(candidate => candidate === request.field)
  if (!field) {
    throw new IssueEditError(
      'unknown-field',
      `"${request.field}" não é editável por issue; use um destes: ${EDITABLE_FIELDS.join(', ')}`,
    )
  }

  const located = locateEvent(root, request.slug)
  const previous = located.data[field]
  const next = parseFieldValue(field, request.value)

  if (sameValue(next, previous ?? null)) {
    throw new IssueEditError(
      'no-change',
      `${field} já é ${JSON.stringify(previous ?? null)}: nada a alterar`,
    )
  }

  // Only this key is replaced; every other key is carried over untouched.
  const nextData: Record<string, unknown> = { ...located.data, [field]: next }

  const warnings: string[] = []
  const schema = eventFrontmatterStrictSchema.safeParse(nextData)
  if (!schema.success) {
    const related = schema.error.issues.filter(
      issue => issue.path.length === 0 || issue.path[0] === field,
    )
    if (related.length > 0) {
      throw invalidValue(field, describeIssues(related))
    }
    warnings.push(...schema.error.issues.map(issue => describeIssues([issue])))
  }

  const markdown = renderEventFile(nextData as EventFrontmatter, located.body)

  // The renderer re-emits the whole frontmatter. Prove it touched nothing else
  // before the file is written: a key dropped here would be a silent deletion.
  const rewritten = parseMarkdownFrontmatter(markdown)
  if (!rewritten) {
    throw new IssueEditError('render-drift', `${field}: o renderer não produziu frontmatter`)
  }
  const drifted = new Set([
    ...Object.keys(located.data),
    ...Object.keys(rewritten.data),
  ].filter(key => key !== field && !sameValue(rewritten.data[key], located.data[key])))
  if (drifted.size > 0) {
    throw new IssueEditError(
      'render-drift',
      `o renderer alteraria outros campos: ${[...drifted].join(', ')}`,
    )
  }
  if (rewritten.body !== located.body) {
    throw new IssueEditError('render-drift', `${field}: o renderer alteraria o corpo do arquivo`)
  }

  return {
    root,
    file: located.file,
    absolutePath: located.absolutePath,
    slug: request.slug,
    field,
    previous: previous ?? null,
    next: next ?? null,
    source: request.source,
    markdown,
    warnings,
  }
}

export function writeIssueEdit(edit: IssueEdit): IssueEdit {
  writeFileSync(edit.absolutePath, edit.markdown, 'utf8')
  return edit
}

/** Issue body -> validated, rewritten file on disk. */
export function applyIssueEdit(options: PrepareOptions): IssueEdit {
  return writeIssueEdit(prepareIssueEdit(options))
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '_ausente_'
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return `\`${value}\``
  }
  return `\n\n\`\`\`yaml\n${JSON.stringify(value, null, 2)}\n\`\`\``
}

export interface PrBodyContext {
  edit: IssueEdit
  issueNumber?: number | null
  /** The issue body, quoted so the reviewer reads the request, not a summary. */
  issueBody: string
}

/** The pull request body: the field, the old value, the new value, and the issue. */
export function buildPrBody(context: PrBodyContext): string {
  const { edit, issueNumber, issueBody } = context
  const lines: string[] = [
    `Aplica a edição pedida${issueNumber ? ` em #${issueNumber}` : ''} em \`${edit.file}\`.`,
    '',
    `- **Campo:** \`${edit.field}\``,
    `- **Valor anterior:**${formatValue(edit.previous)}`,
    `- **Valor novo:**${formatValue(edit.next)}`,
    `- **Fonte:** ${edit.source}`,
    '',
    'O arquivo foi reescrito por `renderEventFile`, o mesmo renderer do ingest: só o campo acima',
    'muda, o resto do frontmatter e o corpo do evento ficam como estavam. A curadoria revisa e',
    'faz o merge; nada é publicado sem essa revisão.',
  ]
  if (issueNumber) lines.push('', `Closes #${issueNumber}.`)
  if (edit.warnings.length > 0) {
    lines.push('', 'Avisos do schema que já existiam no arquivo:', '')
    for (const warning of edit.warnings) lines.push(`- ${warning}`)
  }

  const quote = issueBody
    .split(/\r?\n/)
    .map(line => (line.trim() ? `> ${line}` : '>'))
    .join('\n')
  lines.push('', '<details><summary>Issue original</summary>', '', quote, '', '</details>')
  return `${lines.join('\n')}\n`
}

/** The issue comment posted when no pull request is opened. */
export function buildFailureComment(code: string, message: string, edit?: IssueEdit | null): string {
  return [
    'Não foi possível aplicar esta edição automaticamente, então nenhum pull request foi aberto.',
    '',
    `**Motivo (\`${code}\`):** ${message}`,
    ...(edit ? ['', `Arquivo: \`${edit.file}\``] : []),
    '',
    'O formulário pede um campo por issue, um valor no formato do schema e uma fonte que comprove',
    'o valor novo. Corrija a issue ou abra outra; a curadoria também pode aplicar a mudança à mão.',
  ].join('\n')
}

interface CliOptions {
  bodyFile: string | null
  root: string | null
  issueNumber: number | null
  prBody: string | null
  comment: string | null
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    bodyFile: null,
    root: null,
    issueNumber: null,
    prBody: null,
    comment: null,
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
  throw new IssueEditError('invalid-issue', 'sem corpo de issue: use --body-file ou ISSUE_BODY')
}

function isDirectRun(): boolean {
  const entry = process.argv[1]
  if (!entry) return false
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
}

function main(argv: string[]): number {
  let options: CliOptions | undefined
  let body: string
  try {
    options = parseArgs(argv)
    body = readIssueBody(options)
    const edit = applyIssueEdit({ root: options.root ?? undefined, body })
    if (options.prBody) {
      writeFileSync(
        options.prBody,
        buildPrBody({ edit, issueNumber: options.issueNumber, issueBody: body }),
        'utf8',
      )
    }
    console.log(JSON.stringify({
      ok: true,
      slug: edit.slug,
      file: edit.file,
      field: edit.field,
      previous: edit.previous,
      next: edit.next,
      source: edit.source,
      warnings: edit.warnings,
    }, null, 2))
    return 0
  } catch (error) {
    const code = error instanceof IssueEditError ? error.code : 'internal'
    const message = error instanceof Error ? error.message : String(error)
    if (options?.comment) {
      writeFileSync(options.comment, `${buildFailureComment(code, message)}\n`, 'utf8')
    }
    console.log(JSON.stringify({ ok: false, error: { code, message } }, null, 2))
    console.error(`apply-issue-edit: ${code}: ${message}`)
    return 1
  }
}

if (isDirectRun()) {
  process.exitCode = main(process.argv.slice(2))
}
