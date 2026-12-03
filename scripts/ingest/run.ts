/**
 * `jiti scripts/ingest/run.ts [--source <name|all>] [--dry-run | --write]`
 *
 * The only side-effecting module in `scripts/ingest/`: it runs the adapters,
 * funnels every candidate through one plan (so two adapters finding the same
 * event collide once, not twice) and prints what it did. Default is `--dry-run`;
 * `--write` creates files under `content/events/<year>/` and mirrors their
 * banners into `public/img/events/` (the same `mirrorEventFile` the CLI and the
 * submit form use), so a fresh record never hotlinks the organiser's server. A
 * PR is still the curation decision (ADR 003).
 */

import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { agendatechAdapter } from './adapters/agendatech'
import { cncfAdapter } from './adapters/cncf'
import { devopsdaysAdapter } from './adapters/devopsdays'
import { divulgaAdapter } from './adapters/divulga'
import { lumaAdapter } from './adapters/luma'
import { meetupAdapter } from './adapters/meetup'
import { codeconAdapter } from './adapters/codecon'
import { frontinAdapter } from './adapters/frontin'
import { guildAdapter } from './adapters/guild'
import { gdgAdapter } from './adapters/gdg'
import { campuspartyAdapter } from './adapters/campusparty'
import { sessionizeAdapter } from './adapters/sessionize'
import { symplaAdapter } from './adapters/sympla'
import { findOfficialLink, type LinkFinderStats } from './link-finder'
import { createImageFetcher, mirrorEventFile, type MirrorResult } from '../mirror-images'
import { planIngest, writePlannedEvents } from './normalize'
import { verifyCandidate } from './verify'
import type { AdapterWarning, CandidateEvent, SourceAdapter } from './types'

export const ADAPTERS: readonly SourceAdapter[] = [
  devopsdaysAdapter as SourceAdapter,
  lumaAdapter as SourceAdapter,
  cncfAdapter as SourceAdapter,
  sessionizeAdapter as SourceAdapter,
  agendatechAdapter as SourceAdapter,
  symplaAdapter as SourceAdapter,
  divulgaAdapter as SourceAdapter,
  meetupAdapter as SourceAdapter,
  codeconAdapter as SourceAdapter,
  campuspartyAdapter as SourceAdapter,
  frontinAdapter as SourceAdapter,
  guildAdapter as SourceAdapter,
  gdgAdapter as SourceAdapter,
]

export interface SourceReport {
  source: string
  requests: number
  /** Candidates the adapter kept. */
  fetched: number
  /** Candidates the adapter itself dropped (non-tech listing, cancelled edition). */
  filtered: number
  /** Candidates dropped because the event already ended. */
  past: number
  /** Candidates dropped because the corpus already has them. */
  duplicate: number
  /** Candidates the strict schema refused. */
  invalid: number
  written: number
  notes: string[]
  warnings: AdapterWarning[]
}

export interface RunReport {
  root: string
  dryRun: boolean
  nowIso: string
  sources: SourceReport[]
  planned: { name: string; path: string }[]
  duplicates: { name: string; reason: string }[]
  invalid: { name: string; reason: string }[]
  past: { name: string; reason: string }[]
  verification: { name: string; decision: string; url: string | null; note: string }[]
  /** Present only when `--find-links` ran: a silent zero looks like success. */
  linkFinder?: LinkFinderStats
  /** Images localised after the write: one row per record that had a src. */
  mirrored: MirrorResult[]
  /** Records that stayed remote; each row is also printed by `formatReport`. */
  imageWarnings: MirrorResult[]
  written: string[]
  notes: string[]
}

export interface RunOptions {
  root: string
  now?: Date
  dryRun?: boolean
  /** Backfill: write events that already ended instead of dropping them. */
  includePast?: boolean
  /** `YYYY-MM-DD`: on a backfill, ignore events that ended before this day. */
  since?: string | null
  /** Adapter names to run; omitted means every adapter. */
  sources?: string[]
  /** Upper bound on candidates per adapter, for a backfill run. */
  limit?: number
  /** Open the organiser page before writing. Off by default so library callers
   * and tests stay offline; the CLI turns it on unless `--skip-verify`. */
  verify?: boolean
  /** Read the social page of a candidate that has no site of its own and adopt
   * the official link it lists. Off by default: it is one extra request per
   * social-only candidate. */
  findLinks?: boolean
  /** `fetch` injection point for every adapter and for the image downloads;
   * tests pass a fake so no run touches the network. */
  fetchImpl?: typeof fetch
  /** Per-host spacing forwarded to the adapters and to the image fetcher. */
  throttleMs?: number
  /**
   * Mirror the images of the files this run wrote. On by default; ignored in a
   * dry run, where there is no file to point at a local image. A refusal is a
   * warning and the record keeps the organiser's URL.
   */
  mirror?: boolean
}

/**
 * Runs the selected adapters and plans the writes. Throws only when an adapter
 * itself throws; provider failures arrive as warnings, so the report always
 * reflects what actually happened.
 */
export async function runIngest(options: RunOptions): Promise<RunReport> {
  const now = options.now ?? new Date()
  const nowIso = now.toISOString()
  const dryRun = options.dryRun ?? true
  const selected = options.sources?.length
    ? ADAPTERS.filter(adapter => options.sources!.includes(adapter.name))
    : [...ADAPTERS]

  if (options.sources?.length && selected.length !== new Set(options.sources).size) {
    const known = ADAPTERS.map(adapter => adapter.name).join(', ')
    const unknown = options.sources.filter(name => !ADAPTERS.some(adapter => adapter.name === name))
    throw new Error(`unknown source(s): ${unknown.join(', ')}; known: ${known}`)
  }

  const perSource = new Map<string, SourceReport>()
  const owner = new Map<CandidateEvent, string>()
  const allCandidates: CandidateEvent[] = []

  for (const adapter of selected) {
    const result = await adapter.fetch({
      now,
      limit: options.limit,
      includePast: options.includePast,
      since: options.since ?? null,
      fetchImpl: options.fetchImpl,
      throttleMs: options.throttleMs,
    })
    for (const candidate of result.candidates) {
      owner.set(candidate, adapter.name)
      allCandidates.push(candidate)
    }
    perSource.set(adapter.name, {
      source: adapter.name,
      requests: result.requests,
      fetched: result.candidates.length,
      filtered: result.filtered.length,
      past: 0,
      duplicate: 0,
      invalid: 0,
      written: 0,
      notes: [...(result.notes ?? [])],
      warnings: result.warnings,
    })
  }

  // Before verification, so the page it opens is the organiser's own and not an
  // Instagram profile that answers with a login wall.
  let linkFinder: LinkFinderStats | undefined
  if (options.findLinks) {
    linkFinder = { considered: 0, pagesRead: 0, blocked: 0, found: 0 }
    for (const candidate of allCandidates) {
      const link = await findOfficialLink(candidate, {}, linkFinder)
      if (!link) continue
      candidate.links = [link, ...(candidate.links ?? [])]
      const source = owner.get(candidate)
      const target = source ? perSource.get(source) : undefined
      target?.notes.push(`site oficial encontrado: ${link.url}`)
    }
  }

  const verification: RunReport['verification'] = []
  let kept = allCandidates

  if (options.verify) {
    kept = []
    for (const candidate of allCandidates) {
      const result = await verifyCandidate(candidate, { now })
      verification.push({
        name: candidate.name,
        decision: result.decision,
        url: result.url,
        note: result.note,
      })

      if (result.decision === 'descartado') continue

      if (result.decision === 'ignorado') {
        // A past event needs no live check, but it does need the right label: a
        // 2022 edition marked "announced" reads as a promise nobody kept.
        if (candidate.startDate) candidate.status = 'confirmed'
        kept.push(candidate)
        continue
      }

      if (result.decision === 'corrigido' && result.official) {
        candidate.startDate = result.official.startDate
        candidate.endDate = result.official.endDate ?? candidate.endDate
        candidate.city = result.official.city ?? candidate.city
        candidate.status = 'confirmed'
      }
      else if (result.decision === 'confirmado') {
        candidate.status = 'confirmed'
      }
      else {
        candidate.status = 'tbd'
      }

      kept.push(candidate)
    }
  }

  const plan = planIngest(kept, { root: options.root, now, includePast: options.includePast })

  const report: RunReport = {
    root: options.root,
    dryRun,
    nowIso,
    sources: [...perSource.values()],
    planned: plan.planned.map(event => ({ name: event.frontmatter.name, path: event.path })),
    duplicates: plan.duplicates.map(entry => ({ name: entry.candidate.name, reason: entry.reason })),
    invalid: plan.invalid.map(entry => ({ name: entry.candidate.name, reason: entry.reason })),
    past: plan.past.map(entry => ({ name: entry.candidate.name, reason: entry.reason })),
    verification,
    ...(linkFinder ? { linkFinder } : {}),
    mirrored: [],
    imageWarnings: [],
    written: [],
    notes: plan.notes.map(note => `${note.candidate}: ${note.message}`),
  }

  for (const entry of plan.duplicates) {
    const source = owner.get(entry.candidate)
    const target = source ? perSource.get(source) : undefined
    if (target) target.duplicate += 1
  }
  for (const entry of plan.invalid) {
    const source = owner.get(entry.candidate)
    const target = source ? perSource.get(source) : undefined
    if (target) target.invalid += 1
  }
  for (const entry of plan.past) {
    const source = owner.get(entry.candidate)
    const target = source ? perSource.get(source) : undefined
    if (target) target.past += 1
  }

  if (!dryRun) {
    report.written = writePlannedEvents(plan)
    for (const event of plan.planned) {
      const source = owner.get(event.candidate)
      const target = source ? perSource.get(source) : undefined
      if (target) target.written += 1
    }

    // The record is on disk now, so its `image.src` is a path that can be made
    // local. One downloader for the whole run keeps the per-host throttle
    // shared, and no refusal aborts the run: the file is already written and a
    // broken banner must not cost the event.
    if (options.mirror !== false) {
      const fetchImage = createImageFetcher({
        fetchImpl: options.fetchImpl,
        throttleMs: options.throttleMs,
      })
      for (const event of plan.planned) {
        const outcome = await mirrorEventFile(event.absolutePath, {
          root: options.root,
          write: true,
          fetchImage,
          // The report is printed once, at the end; a warning belongs there.
          log: () => {},
        })
        if (outcome.status === 'mirrored') report.mirrored.push(outcome)
        else if (outcome.status === 'skipped' || outcome.status === 'unreadable') {
          report.imageWarnings.push(outcome)
        }
      }
    }
  }

  return report
}

/** Adapters that came back with nothing, the one failure mode that must be loud. */
export function zeroResultWarnings(report: RunReport): string[] {
  const lines: string[] = []
  for (const source of report.sources) {
    const reported = source.warnings.some(warning => warning.code === 'zero-results')
    if (source.fetched === 0 || reported) {
      lines.push(
        `!! ${source.source}: 0 candidatos — a fonte respondeu vazia, bloqueada ou mudou de formato; reavalie o adaptador antes de confiar no silêncio`,
      )
    }
  }
  return lines
}

/** The run as greppable lines. Order: per source, then totals, then detail. */
export function formatReport(report: RunReport): string[] {
  const lines: string[] = []
  const mode = report.dryRun ? 'dry-run' : 'write'
  lines.push(`ingest: ${mode} root=${report.root} at=${report.nowIso}`)

  for (const source of report.sources) {
    lines.push(
      `  ${source.source.padEnd(11)} fetched=${source.fetched} filtered=${source.filtered} past=${source.past} duplicate=${source.duplicate} invalid=${source.invalid} written=${source.written} requests=${source.requests}`,
    )
    for (const note of source.notes) lines.push(`    . ${note}`)
  }

  const totals = report.sources.reduce(
    (sum, source) => ({
      fetched: sum.fetched + source.fetched,
      duplicate: sum.duplicate + source.duplicate,
      invalid: sum.invalid + source.invalid,
      past: sum.past + source.past,
    }),
    { fetched: 0, duplicate: 0, invalid: 0, past: 0 },
  )
  lines.push(
    `  total       fetched=${totals.fetched} past=${totals.past} duplicate=${totals.duplicate} invalid=${totals.invalid} ${report.dryRun ? 'would-write' : 'written'}=${report.dryRun ? report.planned.length : report.written.length}`,
  )

  for (const entry of report.planned) lines.push(`  + ${entry.path} (${entry.name})`)
  for (const image of report.mirrored) lines.push(`  i imagem ${image.target} (${image.file})`)
  for (const image of report.imageWarnings) {
    lines.push(
      `  !! imagem ${image.file}: ${image.failure ?? 'falhou'} em ${image.url} — o registro mantém a URL remota${image.detail ? ` (${image.detail})` : ''}`,
    )
  }
  for (const entry of report.duplicates) lines.push(`  = duplicate ${entry.name}: ${entry.reason}`)
  for (const entry of report.invalid) lines.push(`  ! invalid ${entry.name}: ${entry.reason}`)
  for (const entry of report.past) lines.push(`  - past ${entry.name}: ${entry.reason}`)
  for (const entry of report.verification ?? []) {
    lines.push(`  v ${entry.decision} ${entry.name}: ${entry.note}`)
  }
  if (report.linkFinder) {
    const { considered, pagesRead, blocked, found } = report.linkFinder
    lines.push(`  l links: ${considered} candidate(s) with no site, ${pagesRead} page(s) read, ${blocked} blocked, ${found} official link(s) found`)
  }
  for (const note of report.notes) lines.push(`  . ${note}`)

  for (const source of report.sources) {
    for (const warning of source.warnings) {
      const url = warning.url ? ` ${warning.url}` : ''
      lines.push(`  !! ${source.source} [${warning.code}]${url}: ${warning.message}`)
    }
  }

  return lines
}

const USAGE = `Usage: jiti scripts/ingest/run.ts [options]

  --source <name|all>  adapter to run (${ADAPTERS.map(adapter => adapter.name).join(', ')}); default all
  --include-past       also write events that already ended (backfill)
  --since <YYYY-MM-DD> backfill window: ignore events that ended before this day
  --skip-verify        write provider facts without opening the organiser page
  --find-links         read the social page of an event with no site and adopt the official link it lists
  --no-mirror          write the event but keep the organiser's image URL
  --limit <n>          cap candidates per adapter (default: the adapter's own cap)
  --dry-run            plan only, write nothing (default)
  --write              create the planned files under content/events/<year>/
  --help               this text
`

interface CliArgs {
  dryRun: boolean
  includePast: boolean
  since: string | null
  skipVerify: boolean
  findLinks: boolean
  mirror: boolean
  limit?: number
  sources?: string[]
  help: boolean
}

export function parseArgs(argv: string[]): CliArgs | { error: string } {
  const args: CliArgs = {
    dryRun: true,
    includePast: false,
    since: null,
    skipVerify: false,
    findLinks: false,
    mirror: true,
    help: false,
  }
  let explicitMode = false

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--help' || arg === '-h') {
      args.help = true
      continue
    }
    if (arg === '--dry-run') {
      if (explicitMode) return { error: '--dry-run and --write are mutually exclusive' }
      explicitMode = true
      args.dryRun = true
      continue
    }
    if (arg === '--write') {
      if (explicitMode) return { error: '--dry-run and --write are mutually exclusive' }
      explicitMode = true
      args.dryRun = false
      continue
    }
    if (arg === '--include-past') {
      args.includePast = true
      continue
    }

    if (arg === '--since') {
      const value = argv[index + 1]
      if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { error: '--since expects YYYY-MM-DD' }
      args.since = value
      index += 1
      continue
    }
    if (arg === '--skip-verify') {
      args.skipVerify = true
      continue
    }
    if (arg === '--find-links') {
      args.findLinks = true
      continue
    }
    if (arg === '--no-mirror') {
      args.mirror = false
      continue
    }
    if (arg === '--limit') {
      const value = argv[index + 1]
      const parsed = Number(value)
      if (!value || !Number.isInteger(parsed) || parsed <= 0) return { error: '--limit needs a positive integer' }
      index += 1
      args.limit = parsed
      continue
    }
    if (arg === '--source') {
      const value = argv[index + 1]
      if (!value) return { error: '--source needs a value' }
      index += 1
      if (value !== 'all') args.sources = value.split(',').map(name => name.trim()).filter(Boolean)
      continue
    }
    return { error: `unrecognized argument: ${arg}` }
  }

  return args
}

function repoRoot(): string {
  const here = dirname(fileURLToPath(import.meta.url))
  // scripts/ingest/run.ts -> repository root
  return resolve(here, '..', '..')
}

async function main(): Promise<number> {
  const parsed = parseArgs(process.argv.slice(2))
  if ('error' in parsed) {
    console.error(`${parsed.error}\n\n${USAGE}`)
    return 2
  }
  if (parsed.help) {
    console.log(USAGE)
    return 0
  }

  const root = repoRoot()
  if (!existsSync(resolve(root, 'content', 'events'))) {
    console.error(`ingest: ${root} does not look like the site repository (content/events missing)`)
    return 2
  }

  let report: RunReport
  try {
    report = await runIngest({
      root,
      dryRun: parsed.dryRun,
      includePast: parsed.includePast,
      since: parsed.since,
      verify: !parsed.skipVerify,
      findLinks: parsed.findLinks,
      mirror: parsed.mirror,
      limit: parsed.limit,
      sources: parsed.sources,
    })
  } catch (error) {
    console.error(`ingest: ${error instanceof Error ? error.message : String(error)}`)
    return 1
  }

  console.log(formatReport(report).join('\n'))

  const loud = zeroResultWarnings(report)
  if (loud.length > 0) {
    console.error(`\n${loud.join('\n')}`)
  }

  if (report.dryRun) {
    console.error(`\ningest: dry-run, ${report.planned.length} file(s) would be created; re-run with --write`)
  }

  return 0
}

const invokedDirectly = (): boolean => {
  const entry = process.argv[1]
  if (!entry) return false
  // `node`'s type stripping and `jiti` both leave `import.meta.url` intact.
  return resolve(entry) === resolve(fileURLToPath(import.meta.url))
}

if (invokedDirectly()) {
  main().then(code => {
    process.exitCode = code
  })
}
