/**
 * `jiti scripts/verify-content.ts [--strict] [--limit <n>]`
 *
 * The weekly pass over what is already published. Discovery is cheap and
 * verification is not, so this exists to catch the case that costs trust: an
 * event that moved, was cancelled, or whose page died after we wrote it.
 *
 * A past event is skipped without a request: its date is history, and the
 * verifier already answers `ignorado` for it. Divergence never edits content,
 * because a cancelled event needs a decision, not a silent rewrite.
 */

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parseMarkdownFrontmatter } from './events-validate'
import { verifyCandidate } from './ingest/verify'
import { buildVerificationReport, divergenceCount, type VerificationEntry } from './verify-report'
import type { CandidateEvent } from './ingest/types'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EVENTS_DIR = join(ROOT, 'content', 'events')
const REPORT_DIR = join(ROOT, 'reports')

function eventFiles(): string[] {
  const files: string[] = []
  for (const year of readdirSync(EVENTS_DIR).filter(entry => /^\d{4}$/.test(entry))) {
    for (const file of readdirSync(join(EVENTS_DIR, year))) {
      if (file.endsWith('.md')) files.push(join(EVENTS_DIR, year, file))
    }
  }
  return files.sort()
}

function toCandidate(path: string, data: Record<string, unknown>): CandidateEvent {
  const links = Array.isArray(data.links)
    ? (data.links as { title?: string, url?: string }[])
        .filter(link => typeof link.url === 'string')
        .map(link => ({ title: link.title ?? 'Website', url: link.url as string }))
    : []
  const sources = Array.isArray(data.sources)
    ? (data.sources as { provider?: string, url?: string, fetchedAt?: string }[])
        .filter(source => typeof source.url === 'string')
        .map(source => ({
          provider: source.provider ?? 'desconhecido',
          url: source.url as string,
          fetchedAt: source.fetchedAt ?? '1970-01-01',
        }))
    : []

  return {
    externalId: path,
    name: typeof data.name === 'string' ? data.name : path,
    startDate: typeof data.startDate === 'string' ? data.startDate : null,
    endDate: typeof data.endDate === 'string' ? data.endDate : null,
    timezone: typeof data.timezone === 'string' ? data.timezone : undefined,
    format: (data.format as CandidateEvent['format']) ?? 'in-person',
    city: typeof data.city === 'string' ? data.city : null,
    state: typeof data.state === 'string' ? data.state : null,
    categories: [],
    links,
    sources,
  }
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2)
  const strict = argv.includes('--strict')
  const limitIndex = argv.indexOf('--limit')
  const limit = limitIndex >= 0 ? Number(argv[limitIndex + 1]) : Number.POSITIVE_INFINITY

  const now = new Date()

  // Future events first, so `--limit` spends its budget where a live check
  // matters instead of walking 800 archived editions.
  const candidates = eventFiles()
    .map((file) => {
      const { data } = parseMarkdownFrontmatter(readFileSync(file, 'utf8')) as { data: Record<string, unknown> }
      return { file, candidate: toCandidate(file, data) }
    })
    .sort((a, b) => (b.candidate.startDate ?? '').localeCompare(a.candidate.startDate ?? ''))

  const entries: VerificationEntry[] = []

  for (const { file, candidate } of candidates) {
    if (entries.length >= limit) break

    const result = await verifyCandidate(candidate)
    entries.push({
      path: file.replace(`${ROOT}/`, ''),
      name: candidate.name,
      startDate: candidate.startDate,
      verdict: result.decision,
      url: result.url,
      status: result.status,
      note: result.note,
    })

    process.stderr.write(`.${result.decision === 'confirmado' ? '' : ` ${result.decision}`}`)
  }

  process.stderr.write('\n')

  const report = buildVerificationReport(entries, { now })
  mkdirSync(REPORT_DIR, { recursive: true })
  const reportPath = join(REPORT_DIR, `verification-${now.toISOString().slice(0, 10)}.md`)
  writeFileSync(reportPath, report)

  console.log(report)
  console.log(`\nrelatório: ${reportPath.replace(`${ROOT}/`, '')}`)

  const divergences = divergenceCount(entries)
  if (strict && divergences > 0) {
    console.error(`\nverificação: ${divergences} evento(s) precisam de decisão humana`)
    return 1
  }
  return 0
}

process.exitCode = await main()
