/**
 * Candidate -> validated frontmatter -> a file under `content/events/<year>/`.
 *
 * Everything here is pure except `readExistingEvents` / `writePlannedEvents`,
 * which take the repository root explicitly so the tests can run against a
 * throwaway directory and the unit suite never touches the real corpus.
 *
 * Two invariants the rest of the pipeline relies on:
 *
 * 1. **Nothing is invented.** A field the adapter did not read stays absent, and
 *    the strict schema (not this module) is the judge of whether that is legal.
 * 2. **Nothing is duplicated.** Dedupe reuses the exact rule the curation gate
 *    uses (`findDuplicateEvents`), so "the ingest thinks it is new" and "the
 *    validator thinks it is a duplicate" can never disagree.
 */

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { stringify as stringifyYaml } from 'yaml'

import {
  eventFrontmatterStrictSchema,
  type EventFrontmatter,
  type EventFrontmatterInput,
} from '../../shared/event-schema'
import { type CanonicalCategory, getCategoryLabel, normalizeCategory } from '../../shared/taxonomy'
import {
  findDuplicateOf,
  parseMarkdownFrontmatter,
  type EventRecord,
} from '../events-validate'
import type { CandidateEvent } from './types'

export const EVENTS_DIR = 'content/events'
export const TEMPLATE_FILE = 'template.md'

const MONTHS_PT = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const

/**
 * Keyword -> canonical category, used only to fill `categories[]` for providers
 * that publish no taxonomy of their own (Luma, CNCF chapter feeds). Anything a
 * provider does publish goes through `normalizeCategory` instead.
 */
const CATEGORY_KEYWORDS: readonly { pattern: RegExp; category: CanonicalCategory }[] = [
  { pattern: /\b(ia|i\.a\.|ai|llm|genai|machine learning|intelig[êe]ncia artificial)\b/i, category: 'ai' },
  { pattern: /\b(dados|data science|big data|analytics|dataops)\b/i, category: 'data' },
  { pattern: /\b(kubernetes|k8s|cloud native|cncf|kcd|docker|containers|service mesh)\b/i, category: 'cloud-native' },
  { pattern: /\b(devops|sre|observabilidade|observability|gitops|platform engineering|plataforma)\b/i, category: 'devops' },
  { pattern: /\bpython\b/i, category: 'python' },
  { pattern: /\b(backend|back-end)\b/i, category: 'backend' },
  { pattern: /\b(frontend|front-end|react|vue|angular|css|javascript|typescript)\b/i, category: 'frontend' },
  { pattern: /\b(mobile|android|ios|flutter)\b/i, category: 'mobile' },
  { pattern: /\b(seguran[çc]a|security|appsec|infosec)\b/i, category: 'security' },
  { pattern: /\b(ux|design system|design de produto|acessibilidade|a11y)\b/i, category: 'ux' },
  { pattern: /\b(arquitetura|architecture|microsservi[çc]os|system design)\b/i, category: 'architecture' },
  { pattern: /\b(open source|opensource|oss)\b/i, category: 'open-source' },
  { pattern: /\b(web|webdev|web dev)\b/i, category: 'web' },
]

const FORMAT_LABEL: Record<EventFrontmatter['format'], string> = {
  'in-person': 'presencial',
  online: 'online',
  hybrid: 'híbrido',
}

/** Lowercase, accent-free, dash-separated. `DevOpsDays Recife 2026` -> `devopsdays-recife-2026`. */
export function slugify(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
}

function truncateSlug(slug: string, max = 72): string {
  if (slug.length <= max) return slug
  const cut = slug.slice(0, max)
  const lastDash = cut.lastIndexOf('-')
  return (lastDash > 0 ? cut.slice(0, lastDash) : cut).replace(/-+$/, '')
}

/** `2026-12-12T08:00:00-03:00` -> 2026. Only the written date is trusted. */
export function isoYear(value: string | null | undefined): number | null {
  if (!value) return null
  const match = /^(\d{4})-\d{2}-\d{2}/.exec(value)
  return match?.[1] ? Number(match[1]) : null
}

/** `2026-12-04T17:00:00.000Z` -> `2026-12-04T17:00:00Z`: same instant, less noise. */
export function trimMillis(value: string | null | undefined): string | null {
  if (!value) return null
  return value.replace(/\.\d{3}(?=Z$|[+-]\d{2}:\d{2}$)/, '')
}

/** `2026-12-02T...` -> `2026-12-02`, the shape `verifiedAt` expects. */
export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

interface DateParts {
  year: number
  month: number
  day: number
}

function dateParts(value: string): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return null
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
}

/** pt-BR date range for the generated body: `3 a 5 de agosto de 2027`. */
export function humanDatePtBr(start: string | null, end?: string | null): string {
  const from = start ? dateParts(start) : null
  if (!from) return 'data ainda não anunciada'
  const to = end ? dateParts(end) : null
  const month = MONTHS_PT[from.month - 1] ?? ''
  if (!to || (to.day === from.day && to.month === from.month && to.year === from.year)) {
    return `${from.day} de ${month} de ${from.year}`
  }
  if (to.month === from.month && to.year === from.year) {
    return `${from.day} a ${to.day} de ${month} de ${from.year}`
  }
  const toMonth = MONTHS_PT[to.month - 1] ?? ''
  return `${from.day} de ${month} a ${to.day} de ${toMonth} de ${to.year}`
}

/** Categories inferred from free text. Empty when the text says nothing useful. */
export function inferCategories(text: string): CanonicalCategory[] {
  const found: CanonicalCategory[] = []
  for (const { pattern, category } of CATEGORY_KEYWORDS) {
    if (pattern.test(text) && !found.includes(category)) found.push(category)
  }
  return found
}

export interface CategoryResolution {
  categories: CanonicalCategory[]
  /** Raw spellings no alias knows. Surfaced in the run report instead of dropped silently. */
  unknown: string[]
}

/**
 * Provider spellings -> canonical slugs, with free-text inference as a fallback
 * and `community` as the last resort (an event with no category cannot render).
 */
export function resolveCategories(candidate: CandidateEvent): CategoryResolution {
  const categories: CanonicalCategory[] = []
  const unknown: string[] = []

  for (const raw of candidate.categories) {
    const canonical = normalizeCategory(raw)
    if (!canonical) {
      unknown.push(raw)
      continue
    }
    if (!categories.includes(canonical)) categories.push(canonical)
  }

  if (categories.length === 0) {
    const text = [candidate.name, ...(candidate.signals ?? [])].join(' \n ')
    categories.push(...inferCategories(text))
  }

  if (categories.length === 0) categories.push('community')
  return { categories, unknown }
}

/** `DevOpsDays Recife 2026` -> `devopsdays-recife-2026`; the year keeps editions apart. */
export function eventSlugFor(candidate: CandidateEvent, fallbackYear: number): string {
  const year = isoYear(candidate.startDate) ?? candidate.editionYear ?? fallbackYear
  const base = truncateSlug(slugify(candidate.name))
  if (!base) return `evento-${year}`
  return base.endsWith(`-${year}`) ? base : `${base}-${year}`
}

/** Folder year: the start date's year, else the edition year the provider declared. */
export function eventYearFor(candidate: CandidateEvent, now: Date): number {
  return isoYear(candidate.startDate) ?? candidate.editionYear ?? now.getUTCFullYear()
}

export function eventPath(year: number, slug: string): string {
  return `${EVENTS_DIR}/${year}/${slug}.md`
}

export interface BuildFrontmatterContext {
  slug: string
  verifiedAt: string
}

/**
 * Candidate -> the frontmatter object, canonical categories already resolved.
 * The result is *not* validated here: `planIngest` runs the strict schema so a
 * provider change surfaces as an `invalid` row instead of a broken file.
 */
export function buildFrontmatterInput(
  candidate: CandidateEvent,
  context: BuildFrontmatterContext,
): EventFrontmatterInput {
  const { categories } = resolveCategories(candidate)
  const status = candidate.status ?? (candidate.startDate ? 'confirmed' : 'announced')

  return {
    name: candidate.name,
    slug: context.slug,
    status,
    startDate: trimMillis(candidate.startDate),
    endDate: trimMillis(candidate.endDate),
    timezone: candidate.timezone ?? 'America/Sao_Paulo',
    allDay: /^\d{4}-\d{2}-\d{2}$/.test(candidate.startDate ?? ''),
    format: candidate.format,
    city: candidate.city ?? null,
    state: candidate.state ?? null,
    country: candidate.country ?? 'BR',
    venue: candidate.venue ?? null,
    ...(candidate.isFree === undefined ? {} : { isFree: candidate.isFree }),
    price: candidate.price ?? null,
    links: candidate.links ?? [],
    tickets: candidate.tickets
      ? {
          ...candidate.tickets,
          ...(candidate.tickets.startDate === undefined
            ? {}
            : { startDate: trimMillis(candidate.tickets.startDate) }),
          ...(candidate.tickets.endDate === undefined
            ? {}
            : { endDate: trimMillis(candidate.tickets.endDate) }),
        }
      : null,
    c4p: candidate.c4p
      ? {
          ...candidate.c4p,
          ...(candidate.c4p.startDate === undefined
            ? {}
            : { startDate: trimMillis(candidate.c4p.startDate) }),
          ...(candidate.c4p.endDate === undefined
            ? {}
            : { endDate: trimMillis(candidate.c4p.endDate) }),
        }
      : null,
    categories,
    image: candidate.image ?? null,
    sources: candidate.sources,
    verifiedAt: context.verifiedAt,
  }
}

/**
 * The prose a curator would otherwise type by hand, written from structured
 * facts only. Provider copy is never reused: the provider is cited, not quoted.
 */
export function renderBody(frontmatter: EventFrontmatter, now: Date = new Date()): string {
  const place = frontmatter.city
    ? frontmatter.state
      ? `${frontmatter.city}, ${frontmatter.state}`
      : frontmatter.city
    : null
  const when = humanDatePtBr(frontmatter.startDate ?? null, frontmatter.endDate ?? null)
  const where = place ? `, em ${place}` : ''
  const venue = frontmatter.venue ? `, no ${frontmatter.venue}` : ''

  const paragraphs: string[] = [
    `${frontmatter.name} acontece em ${when}${where}${venue}. O formato é ${FORMAT_LABEL[frontmatter.format]}.`,
  ]

  const labels = frontmatter.categories.map(category => getCategoryLabel(category)).filter(Boolean)
  if (labels.length > 0) {
    paragraphs.push(`A curadoria classifica o evento nas trilhas de ${labels.join(', ')}.`)
  }

  if (frontmatter.c4p?.endDate) {
    const deadline = humanDatePtBr(frontmatter.c4p.endDate)
    const closed = Date.parse(frontmatter.c4p.endDate) < now.getTime()
    const form = frontmatter.c4p.url ? ', no formulário oficial indicado abaixo' : ''
    paragraphs.push(
      closed
        ? `A chamada de propostas encerrou em ${deadline}${form}.`
        : `A chamada de propostas fica aberta até ${deadline}${form}.`,
    )
  } else if (frontmatter.tickets?.url) {
    paragraphs.push('Inscrições, valores e política de ingressos estão na página oficial de ingressos.')
  } else {
    paragraphs.push('Datas, local e inscrições são confirmados apenas na página oficial do evento.')
  }

  const providers = [...new Set(frontmatter.sources?.map(source => source.provider) ?? [])]
  const provenance = providers.length > 0 ? providers.join(', ') : 'fontes oficiais'
  const verified = frontmatter.verifiedAt ? humanDatePtBr(frontmatter.verifiedAt) : 'data recente'
  paragraphs.push(
    `Texto escrito pela curadoria a partir de ${provenance}, conferido em ${verified}.`,
  )

  return `${paragraphs.join('\n\n')}\n`
}

/**
 * `yaml` writes an ISO timestamp unquoted; other YAML readers (and YAML 1.1
 * parsers) then hand back a `Date` and the schema rejects the file. Quoting
 * date-shaped scalars keeps the frontmatter a mapping of strings everywhere.
 */
export function quoteIsoScalars(yamlSource: string): string {
  return yamlSource.replace(
    /^(\s*(?:-\s+)?[A-Za-z0-9_]+:\s*)(\d{4}-\d{2}-\d{2}(?:T[\d:.]+(?:Z|[+-]\d{2}:\d{2}))?)$/gm,
    (_match, prefix: string, value: string) => `${prefix}"${value}"`,
  )
}

function frontmatterToYaml(frontmatter: EventFrontmatter): string {
  const ordered: Record<string, unknown> = {}
  const lead = [
    'name',
    'slug',
    'status',
    'startDate',
    'endDate',
    'timezone',
    'allDay',
    'format',
    'city',
    'state',
    'country',
    'venue',
    'isFree',
    'price',
    'links',
    'tickets',
    'c4p',
    'categories',
    'image',
    'submitter',
    'sources',
    'verifiedAt',
  ] as const
  for (const key of lead) {
    const value = frontmatter[key]
    if (value === undefined) continue
    ordered[key] = value
  }
  return quoteIsoScalars(stringifyYaml(ordered, { lineWidth: 0 }))
}

/**
 * The canonical file: frontmatter, a closing fence, one blank line, the body.
 *
 * A body read back from disk starts with its own newline, so it is trimmed
 * here. Without that, every pass that reads and rewrites a file adds a blank
 * line to it, which is invisible until the diff is 573 files of whitespace.
 */
export function renderEventFile(frontmatter: EventFrontmatter, body: string): string {
  const yamlSource = frontmatterToYaml(frontmatter).replace(/\n+$/, '')
  const content = body.replace(/^\n+/, '')
  return `---\n${yamlSource}\n---\n\n${content}`
}

export interface ExistingCorpus {
  /** Absolute root the corpus was read from. */
  root: string
  files: string[]
  records: EventRecord[]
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
    if (entry.name === TEMPLATE_FILE) continue
    found.push(path)
  }
  return found.sort()
}

/**
 * The corpus as `EventRecord`s, using the same field extraction as
 * `events-validate.ts` so dedupe sees exactly what the gate sees.
 */
export function readExistingEvents(root: string): ExistingCorpus {
  const eventsRoot = join(root, EVENTS_DIR)
  const files: string[] = []
  const records: EventRecord[] = []

  let absoluteFiles: string[]
  try {
    absoluteFiles = listEventFiles(eventsRoot)
  } catch {
    return { root, files, records }
  }

  for (const absolute of absoluteFiles) {
    const file = relative(root, absolute).split(sep).join('/')
    files.push(file)
    const parsed = parseMarkdownFrontmatter(readFileSync(absolute, 'utf8'))
    if (!parsed) continue

    const { data } = parsed
    const fileName = absolute.slice(absolute.lastIndexOf(sep) + 1)
    const declared = typeof data.slug === 'string' ? data.slug.trim() : ''
    const segments = relative(eventsRoot, absolute).split(sep)
    records.push({
      file,
      slug: declared || fileName.replace(/\.md$/i, ''),
      name: typeof data.name === 'string' ? data.name : '',
      city: typeof data.city === 'string' ? data.city : null,
      startDate: typeof data.startDate === 'string' ? data.startDate : null,
      status: typeof data.status === 'string' ? data.status : 'confirmed',
      dirYear: segments.length >= 2 && /^\d{4}$/.test(segments[0] ?? '') ? Number(segments[0]) : null,
    })
  }

  return { root, files, records }
}

export interface PlannedEvent {
  candidate: CandidateEvent
  /** Repo-relative path, e.g. `content/events/2026/devopsdays-recife-2026.md`. */
  path: string
  absolutePath: string
  frontmatter: EventFrontmatter
  body: string
  markdown: string
}

export interface SkippedCandidate {
  candidate: CandidateEvent
  reason: string
}

export interface IngestPlan {
  root: string
  existingFiles: number
  planned: PlannedEvent[]
  duplicates: SkippedCandidate[]
  past: SkippedCandidate[]
  invalid: SkippedCandidate[]
  notes: { candidate: string; message: string }[]
}

export interface PlanContext {
  root: string
  now?: Date
  /** Backfill: keep events that already ended instead of reporting them as past. */
  includePast?: boolean
}

function startOfUtcDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
}

/**
 * A candidate whose last known day is behind the run's day is an archive entry,
 * not a discovery: the run reports it instead of opening a PR for a past event.
 */
export function hasFinished(candidate: CandidateEvent, now: Date): boolean {
  const last = candidate.endDate ?? candidate.startDate
  if (!last) return false
  const parsed = Date.parse(last)
  if (Number.isNaN(parsed)) return false
  return parsed < startOfUtcDay(now)
}

function duplicateReason(record: EventRecord, corpus: EventRecord[]): string | null {
  const pair = findDuplicateOf(record, corpus)
  if (!pair) return null
  const other = pair.files.find(file => file !== record.file) ?? pair.files[0]
  return `${pair.kind}: ${pair.reason} (${other})`
}

/**
 * Candidate list -> the exact files a `--write` run would create.
 *
 * Order matters: a past event and an existing file are both reported before the
 * strict schema runs, so re-running an adapter is a no-op even after a curator
 * has hand-edited the seeded file.
 */
export function planIngest(candidates: CandidateEvent[], context: PlanContext): IngestPlan {
  const now = context.now ?? new Date()
  const verifiedAt = isoDay(now)
  const corpus = readExistingEvents(context.root)

  const plan: IngestPlan = {
    root: context.root,
    existingFiles: corpus.files.length,
    planned: [],
    duplicates: [],
    past: [],
    invalid: [],
    notes: [],
  }

  const liveRecords: EventRecord[] = [...corpus.records]

  for (const candidate of candidates) {
    if (hasFinished(candidate, now) && !context.includePast) {
      plan.past.push({ candidate, reason: 'o evento já terminou' })
      continue
    }

    const year = eventYearFor(candidate, now)
    const slug = eventSlugFor(candidate, year)
    const path = eventPath(year, slug)
    const status = candidate.status ?? (candidate.startDate ? 'confirmed' : 'announced')

    const record: EventRecord = {
      file: path,
      slug,
      name: candidate.name,
      city: candidate.city ?? null,
      startDate: candidate.startDate,
      status,
      dirYear: year,
    }

    const reason = duplicateReason(record, liveRecords)
    if (reason) {
      plan.duplicates.push({ candidate, reason })
      continue
    }

    const input = buildFrontmatterInput(candidate, { slug, verifiedAt })
    const parsed = eventFrontmatterStrictSchema.safeParse(input)
    if (!parsed.success) {
      const message = parsed.error.issues
        .map(issue => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
        .join('; ')
      plan.invalid.push({ candidate, reason: message })
      continue
    }

    const { unknown } = resolveCategories(candidate)
    if (unknown.length > 0) {
      plan.notes.push({
        candidate: candidate.name,
        message: `categoria(s) sem alias, ignorada(s): ${unknown.join(', ')}`,
      })
    }
    if (candidate.notes && candidate.notes.length > 0) {
      plan.notes.push({ candidate: candidate.name, message: candidate.notes.join('; ') })
    }

    const frontmatter = parsed.data
    const body = renderBody(frontmatter, now)
    liveRecords.push(record)
    plan.planned.push({
      candidate,
      path,
      absolutePath: join(context.root, path),
      frontmatter,
      body,
      markdown: renderEventFile(frontmatter, body),
    })
  }

  return plan
}

/** Writes the plan. Existing paths are never overwritten: an upgrade is a review edit. */
export function writePlannedEvents(plan: IngestPlan): string[] {
  const written: string[] = []
  for (const event of plan.planned) {
    mkdirSync(dirname(event.absolutePath), { recursive: true })
    writeFileSync(event.absolutePath, event.markdown, { encoding: 'utf8', flag: 'wx' })
    written.push(event.path)
  }
  return written
}
