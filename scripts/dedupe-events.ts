/**
 * `jiti scripts/dedupe-events.ts [--write]`
 *
 * Two sources listing the same edition under different names ("TDCX Porto
 * Alegre" and "TDC Experience Porto Alegre 2026", "SBBD" and "41º Simpósio
 * Brasileiro de Banco de Dados") is the normal consequence of importing from
 * aggregators. Slug and title checks cannot see it, so this pairs events by the
 * same day and city and then requires a second signal before touching anything:
 * a shared distinctive word, or an acronym that spells the other name.
 *
 * The keeper is the richer record. The other one donates every field the keeper
 * lacks and is deleted. Dry run by default.
 */

import { readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { createNameStats, looksLikeSameEdition, normalizeName, sharedEventLink } from './duplicate-signals'
import { parseMarkdownFrontmatter } from './events-validate'
import { renderEventFile } from './ingest/normalize'
import type { EventFrontmatter } from '../shared/event-schema'

const ROOT = resolve(import.meta.dirname ?? '.', '..')
const EVENTS_DIR = join(ROOT, 'content', 'events')
const WRITE = process.argv.includes('--write')

interface Record_ {
  file: string
  data: Record<string, unknown>
  body: string
}

/** The folder is the edition year when the record has no date. */
function editionYear(record: Record_): string | null {
  const fromPath = record.file.match(/content\/events\/(\d{4})\//)?.[1]
  if (fromPath) return fromPath
  const start = record.data.startDate
  return typeof start === 'string' ? start.slice(0, 4) : null
}

const FILLED_FIELDS = [
  'image', 'venue', 'price', 'tickets', 'c4p', 'city', 'state', 'links', 'categories',
] as const

function richness(record: Record_): number {
  let score = 0
  for (const field of FILLED_FIELDS) {
    const value = record.data[field]
    if (value === null || value === undefined) continue
    if (Array.isArray(value)) score += value.length > 0 ? 1 + (field === 'links' ? value.length : 0) : 0
    else score += 1
  }
  if (Array.isArray(record.data.links)) score += (record.data.links as unknown[]).length
  if (Array.isArray(record.data.categories)) {
    const extra = (record.data.categories as string[]).filter(category => category !== 'community')
    score += extra.length
  }
  return score
}

function listFiles(): string[] {
  const files: string[] = []
  for (const year of readdirSync(EVENTS_DIR).filter(entry => /^\d{4}$/.test(entry))) {
    for (const file of readdirSync(join(EVENTS_DIR, year))) {
      if (file.endsWith('.md')) files.push(join(EVENTS_DIR, year, file))
    }
  }
  return files.sort()
}

function load(file: string): Record_ {
  const source = readFileSync(file, 'utf8')
  const { data, body } = parseMarkdownFrontmatter(source) as { data: Record<string, unknown>, body: string }
  return { file, data, body }
}

function unionBy<T>(left: T[] = [], right: T[] = [], key: (value: T) => string): T[] {
  const seen = new Map<string, T>()
  for (const value of [...left, ...right]) {
    const id = key(value)
    if (!seen.has(id)) seen.set(id, value)
  }
  return [...seen.values()]
}

/** Field-by-field merge: the keeper wins, the loser fills what is missing. */
function merge(keeper: Record_, donated: Record_): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...keeper.data }

  for (const [key, value] of Object.entries(donated.data)) {
    if (value === null || value === undefined) continue
    const current = merged[key]
    const empty = current === null || current === undefined
      || (Array.isArray(current) && current.length === 0)
    if (!empty) continue
    merged[key] = value
  }

  merged.links = unionBy(
    keeper.data.links as { url: string }[] | undefined,
    donated.data.links as { url: string }[] | undefined,
    link => link.url,
  )
  merged.sources = unionBy(
    keeper.data.sources as { url: string, fetchedAt: string }[] | undefined,
    donated.data.sources as { url: string, fetchedAt: string }[] | undefined,
    source => source.url,
  )
  // `community` is what the ingest writes when it cannot infer anything, so it
  // must not dilute a keeper that already has specific categories.
  const keeperCategories = (keeper.data.categories as string[] | undefined) ?? []
  const donatedCategories = (donated.data.categories as string[] | undefined) ?? []
  merged.categories = [...new Set([
    ...keeperCategories,
    ...donatedCategories.filter(category => category !== 'community' || keeperCategories.length === 0),
  ])]

  return merged
}

const records = listFiles().map(load)

/**
 * Candidate pairs, from the two signals that mean something: the same name, and
 * the same city (where a name variant can still be the same edition). The day
 * is not used to pair anything, because two different meetups share an evening.
 */
const candidatePairs: [Record_, Record_][] = []
const seenPairs = new Set<string>()

function addPair(a: Record_, b: Record_): void {
  const key = [a.file, b.file].sort().join('\u0000')
  if (seenPairs.has(key)) return
  seenPairs.add(key)
  candidatePairs.push([a, b])
}

const byName = new Map<string, Record_[]>()
const byCity = new Map<string, Record_[]>()

for (const record of records) {
  const name = normalizeName(String(record.data.name ?? ''))
  if (name) byName.set(name, [...(byName.get(name) ?? []), record])

  const city = typeof record.data.city === 'string' ? record.data.city.toLowerCase().trim() : ''
  if (city) byCity.set(city, [...(byCity.get(city) ?? []), record])
}

for (const group of byName.values()) {
  for (let i = 0; i < group.length; i += 1) {
    for (let j = i + 1; j < group.length; j += 1) addPair(group[i]!, group[j]!)
  }
}

for (const group of byCity.values()) {
  for (let i = 0; i < group.length; i += 1) {
    for (let j = i + 1; j < group.length; j += 1) addPair(group[i]!, group[j]!)
  }
}

const stats = createNameStats(records.map(record => String(record.data.name ?? '')))

const pageUses = new Map<string, number>()
for (const record of records) {
  for (const link of (record.data.links as { url?: string }[] | undefined) ?? []) {
    const url = link.url
    if (!url) continue
    pageUses.set(url, (pageUses.get(url) ?? 0) + 1)
  }
}

const merged: { keeper: Record_, donated: Record_, reason: string }[] = []
const removed = new Set<string>()

for (const [a, b] of candidatePairs) {
  const startA = typeof a.data.startDate === 'string' ? a.data.startDate.slice(0, 10) : null
  const startB = typeof b.data.startDate === 'string' ? b.data.startDate.slice(0, 10) : null
  const shared = sharedEventLink(
    { links: a.data.links as { url?: string }[] | undefined },
    { links: b.data.links as { url?: string }[] | undefined },
  )

  const reason = looksLikeSameEdition(
    {
      name: String(a.data.name ?? ''),
      city: typeof a.data.city === 'string' ? a.data.city : null,
      year: editionYear(a),
      links: a.data.links as { url?: string }[] | undefined,
    },
    {
      name: String(b.data.name ?? ''),
      city: typeof b.data.city === 'string' ? b.data.city : null,
      year: editionYear(b),
      links: b.data.links as { url?: string }[] | undefined,
    },
    {
      stats,
      sameDay: Boolean(startA && startB && startA === startB),
      pageUseCount: shared ? (pageUses.get(shared) ?? 0) : undefined,
    },
  )
  if (!reason) continue

  const ordered = [a, b].sort((x, y) => richness(y) - richness(x) || x.file.localeCompare(y.file))
  const keeper = ordered[0]!
  const donated = ordered[1]!
  if (removed.has(donated.file)) continue

  merged.push({ keeper, donated, reason })
  removed.add(donated.file)
  keeper.data = merge(keeper, donated)
}

for (const { keeper, donated, reason } of merged) {
  console.log(`${keeper.file.replace(`${ROOT}/`, '')}  <-  ${donated.file.replace(`${ROOT}/`, '')}   [${reason}]`)
}

console.log(`\n${merged.length} par(es) para mesclar, ${removed.size} arquivo(s) a remover`)

if (WRITE) {
  for (const { keeper, donated } of merged) {
    writeFileSync(keeper.file, renderEventFile(keeper.data as unknown as EventFrontmatter, keeper.body))
    unlinkSync(donated.file)
  }
  console.log(`escrito: ${merged.length} arquivo(s) mesclado(s), ${removed.size} removido(s)`)
}
else {
  console.log('dry-run: rode com --write para aplicar')
}
