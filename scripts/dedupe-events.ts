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

import { parseMarkdownFrontmatter } from './events-validate'
import { renderEventFile } from './ingest/normalize'
import type { EventFrontmatter } from '../shared/event-schema'

const ROOT = resolve(import.meta.dirname ?? '.', '..')
const EVENTS_DIR = join(ROOT, 'content', 'events')
const WRITE = process.argv.includes('--write')

const STOPWORDS = new Set([
  'a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'no', 'na', 'para',
  'com', 'por', 'the', 'of', 'and', 'tech', 'tecnologia', 'technology', 'evento', 'event',
  'conferencia', 'conference', 'meetup', 'encontro', 'semana', 'week', 'festival', 'summit',
  'edicao', 'edition', 'brasil', 'brazil', 'brasileiro', 'brasileira', ' internacional',
  'international', 'online', 'presencial', 'sp', 'rj', 'mg', 'pr', 'sc', 'rs', 'ba', 'pe',
  'ce', 'df', 'go', 'es', 'pa', 'am', 'pb', 'rn', 'al', 'se', 'pi', 'ma', 'to', 'ac', 'ap',
  'ro', 'rr', 'ms', 'mt', '2022', '2023', '2024', '2025', '2026', '2027', '2028',
  'day', 'days', 'dia', 'dias', 'night', 'noite', 'talk', 'talks', 'palestra', 'palestras',
])

/**
 * The pairing already guarantees the same city, so a shared place name says
 * nothing about the name. Without this, every pair in São Paulo on the same day
 * looks 60% identical.
 */
const PLACES = new Set([
  'sao', 'paulo', 'rio', 'janeiro', 'belo', 'horizonte', 'porto', 'alegre', 'curitiba',
  'florianopolis', 'floripa', 'vitoria', 'salvador', 'recife', 'fortaleza', 'brasilia',
  'goiania', 'manaus', 'belem', 'natal', 'maceio', 'joao', 'pessoa', 'aracaju', 'palmas',
  'cuiaba', 'campo', 'grande', 'londrina', 'maringa', 'santos', 'campinas', 'sorocaba',
  'ribeirao', 'preto', 'joinville', 'blumenau', 'caxias', 'sul', 'niteroi', 'guarulhos',
])

function deaccent(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

function tokens(name: string): string[] {
  return deaccent(name)
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(token => token.length >= 2 && !STOPWORDS.has(token) && !PLACES.has(token))
}

function acronym(name: string): string {
  return tokens(name).map(token => token[0]).join('')
}

/**
 * Same edition under two names. Three signals, in this order:
 *
 * - one name's acronym appears as a word in the other ("SBBD" against
 *   "41º Simpósio Brasileiro de Banco de Dados");
 * - the distinctive words overlap by at least 60% of the shorter name;
 * - and never when both names carry different numbers, which keeps
 *   "FIAP Meetup 147" away from "FIAP Meetup 148".
 */
export function sameEdition(a: string, b: string): boolean {
  const left = tokens(a)
  const right = tokens(b)
  if (left.length === 0 || right.length === 0) return false

  const numbers = (list: string[]) => new Set(list.filter(token => /^\d+$/.test(token)))
  const numbersLeft = numbers(left)
  const numbersRight = numbers(right)
  if (numbersLeft.size > 0 && numbersRight.size > 0) {
    const shared = [...numbersLeft].some(value => numbersRight.has(value))
    if (!shared) return false
  }

  const shortA = acronym(a)
  const shortB = acronym(b)
  if (shortA.length >= 3 && left.includes(shortB)) return true
  if (shortB.length >= 3 && right.includes(shortA)) return true

  const shared = left.filter(token => right.includes(token)).length
  return shared / Math.min(left.length, right.length) >= 0.6
}

interface Record_ {
  file: string
  data: Record<string, unknown>
  body: string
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
const groups = new Map<string, Record_[]>()

for (const record of records) {
  const start = typeof record.data.startDate === 'string' ? record.data.startDate.slice(0, 10) : null
  const city = typeof record.data.city === 'string' ? deaccent(record.data.city).trim() : ''
  if (!start || !city) continue
  const key = `${start}|${city}`
  groups.set(key, [...(groups.get(key) ?? []), record])
}

const merged: { keeper: Record_, donated: Record_ }[] = []
const removed = new Set<string>()

for (const group of groups.values()) {
  if (group.length < 2) continue
  const ordered = [...group].sort((a, b) => richness(b) - richness(a) || a.file.localeCompare(b.file))
  const keeper = ordered[0]!
  for (const candidate of ordered.slice(1)) {
    if (!sameEdition(String(keeper.data.name), String(candidate.data.name))) continue
    if (removed.has(keeper.file)) continue
    merged.push({ keeper, donated: candidate })
    removed.add(candidate.file)
    keeper.data = merge(keeper, candidate)
  }
}

for (const { keeper, donated } of merged) {
  console.log(`${keeper.file.replace(`${ROOT}/`, '')}  <-  ${donated.file.replace(`${ROOT}/`, '')}`)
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
