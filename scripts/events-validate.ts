/**
 * `npm run validate:events` — the curation gate (ADR 003).
 *
 * Scans `content/events/<year>/<slug>.md`, parses the YAML frontmatter, and
 * checks it against the strict schema, the canonical taxonomy, the year folder
 * and the rest of the corpus (slug collisions and fuzzy duplicates). Content
 * problems are cheaper to catch here than in a review or a build.
 *
 * The pure helpers below are exported for `tests/events-validate.test.ts`; the
 * CLI entrypoint only runs when this file is executed directly, which keeps an
 * `import` from the test suite side-effect free.
 */

import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml } from 'yaml'

import { eventFrontmatterStrictSchema } from '../shared/event-schema'
import { CANONICAL_CATEGORIES, normalizeCategory } from '../shared/taxonomy'
import { createNameStats, looksLikeSameEdition } from './duplicate-signals'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EVENTS_DIR = 'content/events'
const TEMPLATE_FILE = 'template.md'
/** Two events closer than this, with the same normalized name and city, are duplicates. */
export const DUPLICATE_WINDOW_DAYS = 3

export interface Diagnostic {
  /** Path relative to the repository root, e.g. `content/events/2025/x.md`. */
  file: string
  /** Frontmatter path, e.g. `links.0.url`; `(file)` for whole-file problems. */
  field: string
  message: string
}

export interface EventRecord {
  file: string
  slug: string
  name: string
  city: string | null
  startDate: string | null
  status: string
  /** Year declared by the containing folder, or null when not in a year folder. */
  dirYear: number | null
}

export interface DuplicatePair {
  kind: 'slug' | 'fuzzy'
  files: [string, string]
  reason: string
}

export interface ValidateReport {
  root: string
  files: string[]
  events: EventRecord[]
  errors: Diagnostic[]
  warnings: Diagnostic[]
  duplicates: DuplicatePair[]
}

export interface ValidateOptions {
  /** Repository root to scan. Defaults to the repo this script lives in. */
  root?: string
}

/** `Diagnostic` -> one greppable line. */
export function formatDiagnostic(diagnostic: Diagnostic): string {
  return `${diagnostic.file}: ${diagnostic.field}: ${diagnostic.message}`
}

/**
 * Comparison key for event names: accent-free, lowercase, punctuation and year
 * tokens dropped, so `Python Brasil 2025!` and `Python  Brasil 2026` collapse to
 * `python brasil`.
 */
export function normalizeEventTitle(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(?:19|20)\d{2}\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

/** Comparison key for cities; keeps tokens, drops accents and punctuation. */
export function normalizeLocation(raw: string | null | undefined): string {
  if (!raw) return ''
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

export interface ParsedMarkdown {
  data: Record<string, unknown>
  body: string
}

/** Split `---` frontmatter from the body. `null` when the file has none. */
export function parseMarkdownFrontmatter(source: string): ParsedMarkdown | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source)
  if (!match) return null
  const parsed = parseYaml(match[1] ?? '') as unknown
  if (parsed === null || parsed === undefined) return { data: {}, body: source.slice(match[0].length) }
  if (typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('frontmatter must be a YAML mapping')
  }
  return { data: parsed as Record<string, unknown>, body: source.slice(match[0].length) }
}

/** Slug a file claims: its frontmatter `slug`, else its filename without `.md`. */
export function eventSlug(data: Record<string, unknown>, fileName: string): string {
  const declared = typeof data.slug === 'string' ? data.slug.trim() : ''
  return declared || fileName.replace(/\.md$/i, '')
}

/** The year as written in an ISO date string (`2025-10-21T...` -> 2025). */
function isoYear(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const match = /^(\d{4})-\d{2}-\d{2}/.exec(value)
  return match?.[1] ? Number(match[1]) : null
}

function startTime(value: string | null): number | null {
  if (!value) return null
  const parsed = new Date(value).getTime()
  return Number.isNaN(parsed) ? null : parsed
}

export function findDuplicateEvents(events: EventRecord[]): DuplicatePair[] {
  const duplicates: DuplicatePair[] = []
  const seen = new Map<string, EventRecord>()

  for (const event of events) {
    const existing = seen.get(event.slug)
    if (existing) {
      duplicates.push({
        kind: 'slug',
        files: [existing.file, event.file],
        reason: `both claim the slug "${event.slug}"`,
      })
      continue
    }
    seen.set(event.slug, event)
  }

  const reported = new Set(duplicates.map(entry => [...entry.files].sort().join('\u0000')))

  for (let i = 0; i < events.length; i += 1) {
    for (let j = i + 1; j < events.length; j += 1) {
      const left = events[i]!
      const right = events[j]!
      const key = [left.file, right.file].sort().join('\u0000')
      if (reported.has(key)) continue

      const title = normalizeEventTitle(left.name)
      if (!title || title !== normalizeEventTitle(right!.name)) continue
      if (normalizeLocation(left.city) !== normalizeLocation(right!.city)) continue

      // Distinct yearly editions are not duplicates, even at a year boundary.
      const leftYear = left.dirYear ?? isoYear(left.startDate)
      const rightYear = right!.dirYear ?? isoYear(right!.startDate)
      if (leftYear !== null && rightYear !== null && leftYear !== rightYear) continue

      const from = startTime(left.startDate)
      const to = startTime(right!.startDate)
      if (from === null || to === null) continue
      const days = Math.abs(from - to) / 86_400_000
      if (days > DUPLICATE_WINDOW_DAYS) continue

      duplicates.push({
        kind: 'fuzzy',
        files: [left.file, right!.file],
        reason: `same name and city, startDate within ${DUPLICATE_WINDOW_DAYS} days`,
      })
      reported.add(key)
    }
  }

  return duplicates
}

/**
 * Does `candidate` duplicate anything already in `corpus`?
 *
 * `findDuplicateEvents` compares the whole list pairwise, which is right for the
 * validator (n is the corpus) and wrong for the ingest planner, which calls it
 * once per candidate: 950 candidates against a 950-row corpus is ~430M title
 * comparisons and a run that never ends. This walks the corpus once per
 * candidate instead.
 */
export function findDuplicateOf(candidate: EventRecord, corpus: EventRecord[]): DuplicatePair | null {
  const candidateTitle = normalizeEventTitle(candidate.name)
  const candidateCity = normalizeLocation(candidate.city)
  const candidateYear = candidate.dirYear ?? isoYear(candidate.startDate)
  const candidateStart = startTime(candidate.startDate)

  for (const other of corpus) {
    // A record can legitimately match itself: re-planning the same event means
    // the file already exists, and that is the idempotency case, not a bug.
    if (other.slug === candidate.slug) {
      return {
        kind: 'slug',
        files: [other.file, candidate.file],
        reason: `both claim the slug "${candidate.slug}"`,
      }
    }

    if (!candidateTitle || candidateTitle !== normalizeEventTitle(other.name)) continue
    if (candidateCity !== normalizeLocation(other.city)) continue

    const otherYear = other.dirYear ?? isoYear(other.startDate)
    if (candidateYear !== null && otherYear !== null && candidateYear !== otherYear) continue

    const otherStart = startTime(other.startDate)
    if (candidateStart === null || otherStart === null) continue
    if (Math.abs(candidateStart - otherStart) / 86_400_000 > DUPLICATE_WINDOW_DAYS) continue

    return {
      kind: 'fuzzy',
      files: [other.file, candidate.file],
      reason: `same name and city, startDate within ${DUPLICATE_WINDOW_DAYS} days`,
    }
  }

  return null
}

function listMarkdownFiles(dir: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      found.push(...listMarkdownFiles(path))
      continue
    }
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue
    if (entry.name === TEMPLATE_FILE) continue
    found.push(path)
  }
  return found.sort()
}

/** Canonical-slug check; returns one diagnostic per offending category index. */
function categoryDiagnostics(
  file: string,
  raw: unknown,
): Diagnostic[] {
  if (!Array.isArray(raw)) return []
  const diagnostics: Diagnostic[] = []
  raw.forEach((entry, index) => {
    if (typeof entry !== 'string') return
    if ((CANONICAL_CATEGORIES as readonly string[]).includes(entry)) return
    const canonical = normalizeCategory(entry)
    diagnostics.push({
      file,
      field: `categories.${index}`,
      message: canonical
        ? `"${entry}" is not canonical; use "${canonical}" (aliases are for ingest, not frontmatter)`
        : `"${entry}" is not in content/taxonomy.yml; add it there and in shared/taxonomy.ts first`,
    })
  })
  return diagnostics
}

export function validateEventFiles(options: ValidateOptions = {}): ValidateReport {
  const sameDayAndCity = new Map<string, { file: string, name: string, links?: { url?: string }[] }>()
  const root = resolve(options.root ?? REPO_ROOT)
  const eventsRoot = join(root, EVENTS_DIR)
  const report: ValidateReport = {
    root,
    files: [],
    events: [],
    errors: [],
    warnings: [],
    duplicates: [],
  }

  if (!existsSync(eventsRoot) || !statSync(eventsRoot).isDirectory()) {
    report.errors.push({
      file: EVENTS_DIR,
      field: '(dir)',
      message: 'content/events/ is missing',
    })
    return report
  }

  for (const absolute of listMarkdownFiles(eventsRoot)) {
    const file = relative(root, absolute).split(sep).join('/')
    report.files.push(file)

    const segments = relative(eventsRoot, absolute).split(sep)
    const dirYear = segments.length >= 2 && /^\d{4}$/.test(segments[0] ?? '')
      ? Number(segments[0])
      : null

    if (dirYear === null) {
      report.errors.push({
        file,
        field: '(path)',
        message: `events must live in ${EVENTS_DIR}/<year>/<slug>.md`,
      })
    }

    let parsed: ParsedMarkdown | null
    try {
      parsed = parseMarkdownFrontmatter(readFileSync(absolute, 'utf8'))
    } catch (error) {
      report.errors.push({
        file,
        field: '(frontmatter)',
        message: error instanceof Error ? error.message : String(error),
      })
      continue
    }

    if (!parsed) {
      report.errors.push({ file, field: '(frontmatter)', message: 'missing --- frontmatter block' })
      continue
    }

    const { data } = parsed
    const fileName = absolute.slice(absolute.lastIndexOf(sep) + 1)
    const slug = eventSlug(data, fileName)

    const categoryIssues = categoryDiagnostics(file, data.categories)
    const schema = eventFrontmatterStrictSchema.safeParse(data)
    if (!schema.success) {
      for (const issue of schema.error.issues) {
        const field = issue.path.join('.') || '(root)'
        // Already reported with a friendlier message above.
        if (categoryIssues.some(categoryIssue => categoryIssue.field === field)) continue
        report.errors.push({ file, field, message: issue.message })
      }
    }
    report.errors.push(...categoryIssues)

    const startDate = typeof data.startDate === 'string' ? data.startDate : null
    const status = typeof data.status === 'string' ? data.status : 'confirmed'

    if (dirYear !== null) {
      const dateYear = isoYear(startDate)
      if (dateYear !== null && dateYear !== dirYear) {
        report.errors.push({
          file,
          field: 'startDate',
          message: `${startDate} is in ${dateYear}, but the folder says ${dirYear}`,
        })
      }
      if (dateYear === null && status !== 'tbd' && status !== 'announced') {
        report.errors.push({
          file,
          field: 'startDate',
          message: `a ${status} event needs a startDate to be placed in ${dirYear}`,
        })
      }
    }

    // Same day and city is not evidence on its own: two different meetups can
    // share an evening. The warning fires only when the names or the event page
    // already suggest the same edition, so the list stays actionable.
    const key = `${startDate ?? ''}|${normalizeLocation(typeof data.city === 'string' ? data.city : null)}`
    if (startDate) {
      const previous = sameDayAndCity.get(key)
      if (previous) {
        const signal = looksLikeSameEdition(
          {
            name: typeof data.name === 'string' ? data.name : '',
            city: typeof data.city === 'string' ? data.city : null,
            year: startDate?.slice(0, 4) ?? null,
            links: data.links as { url?: string }[] | undefined,
          },
          previous,
          { stats: createNameStats([...sameDayAndCity.values()].map(entry => entry.name)), sameDay: true },
        )
        if (signal) {
          report.warnings.push({
            file,
            field: 'startDate',
            message: `possible duplicate of ${previous.file}: ${signal}`,
          })
        }
      }
      else {
        sameDayAndCity.set(key, {
          file,
          name: typeof data.name === 'string' ? data.name : '',
          links: data.links as { url?: string }[] | undefined,
        })
      }
    }

    if (!Array.isArray(data.sources) || data.sources.length === 0) {
      report.warnings.push({
        file,
        field: 'sources',
        message: 'no sources[]; curators cannot re-verify this entry',
      })
    }
    if (!data.verifiedAt) {
      report.warnings.push({
        file,
        field: 'verifiedAt',
        message: 'no verifiedAt; the site cannot flag it as potentially stale',
      })
    }

    report.events.push({
      file,
      slug,
      name: typeof data.name === 'string' ? data.name : '',
      city: typeof data.city === 'string' ? data.city : null,
      startDate,
      status,
      dirYear,
    })
  }

  report.duplicates = findDuplicateEvents(report.events)
  return report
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

function main(): number {
  const report = validateEventFiles()
  const lines: string[] = [`events-validate: ${report.files.length} file(s) checked in ${EVENTS_DIR}`]

  if (report.warnings.length > 0) {
    lines.push(`warnings (${report.warnings.length}):`)
    for (const warning of report.warnings) lines.push(`  ${formatDiagnostic(warning)}`)
  }

  if (report.duplicates.length > 0) {
    lines.push(`duplicates (${report.duplicates.length}):`)
    for (const duplicate of report.duplicates) {
      lines.push(`  ${duplicate.kind}: ${duplicate.files.join(' <> ')} — ${duplicate.reason}`)
    }
  }

  if (report.errors.length > 0) {
    lines.push(`errors (${report.errors.length}):`)
    for (const error of report.errors) lines.push(`  ${formatDiagnostic(error)}`)
  }

  const failed = report.errors.length > 0 || report.duplicates.length > 0
  lines.push(
    failed
      ? `FAILED: ${report.errors.length} error(s), ${report.duplicates.length} duplicate(s)`
      : `OK: 0 errors, 0 duplicates, ${report.warnings.length} warning(s)`,
  )
  console.log(lines.join('\n'))
  return failed ? 1 : 0
}

if (isDirectRun()) {
  process.exitCode = main()
}
