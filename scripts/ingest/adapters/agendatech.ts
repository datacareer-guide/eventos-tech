/**
 * agenda-tech-brasil adapter.
 *
 * The repository is a Brazilian community calendar with two different surfaces,
 * and the forward signal lives in the second one:
 *
 * 1. **Backfill** — `src/db/database.json` on `main`, a tree of
 *    `eventos[].meses[].eventos[]` plus a `tba[]` list. Merged facts only: the
 *    calendar is frozen since 2026-10-26 and has no 2027 block at all.
 * 2. **Radar** — open issues and pull requests. The bot opens a branch and a PR
 *    per accepted submission, so events that never reached `main` sit in PR
 *    diffs. `pull_request.diff_url` answers through `patch-diff.githubusercontent.com`
 *    and costs no API quota, so the diff — not the API — is read per PR.
 *
 * Facts only: the repository has **no licence**, so nothing here is prose. Every
 * field is one of the six the calendar publishes (`nome`, `data`, `url`,
 * `cidade`, `uf`, `tipo`) or the issue form's own answers, and the organiser URL
 * is the only link kept.
 *
 * Two known distortions are recorded as notes instead of being repaired into a
 * false fact:
 * - `data[]` holds day numbers, so a multi-day range ends at the *last submitted
 *   day*, not the real end date (Python Brasil 2026 says `["14"]` for a week that
 *   ran 14–19).
 * - a row with no date at all (`tba[]`, or a queue fragment without year/month)
 *   enters as `status: tbd` with the edition year only when the name states it.
 */

import {
  type AdapterOptions,
  type AdapterResult,
  type AdapterWarningCode,
  type CandidateEvent,
  type FilteredRecord,
  clock,
  http,
  stamp,
} from '../types'

const OWNER = 'agenda-tech-brasil'
const REPO = 'agenda-tech-brasil'
const BRANCH = 'main'
const DATABASE_PATH = 'src/db/database.json'
const DATABASE_URL = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${DATABASE_PATH}`
const ISSUES_URL = `https://api.github.com/repos/${OWNER}/${REPO}/issues?state=open&per_page=50`
const PULL_URL = `https://github.com/${OWNER}/${REPO}/pull`
const PROVIDER = 'agenda-tech-brasil'
const MAX_CANDIDATES = 40
/** One diff request per PR, bounded so a stalled queue cannot turn into a crawl. */
const MAX_DIFFS = 25

/** Portuguese month names, stored deaccented because the source spells `março`. */
const MONTHS: Record<string, number> = {
  janeiro: 1,
  fevereiro: 2,
  marco: 3,
  abril: 4,
  maio: 5,
  junho: 6,
  julho: 7,
  agosto: 8,
  setembro: 9,
  outubro: 10,
  novembro: 11,
  dezembro: 12,
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/** Comparison form: accents dropped, lowercase, inner whitespace collapsed. */
function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** `"dezembro"` / `"Março"` -> month number; anything else stays unknown. */
export function monthNumber(value: unknown): number | null {
  const name = text(value)
  if (!name) return null
  return MONTHS[fold(name).replace(/\.$/, '')] ?? null
}

function toYearNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 1990 && value <= 2100) {
    return value
  }
  const raw = text(value)
  if (!raw || !/^\d{4}$/.test(raw)) return null
  const year = Number(raw)
  return year >= 1990 && year <= 2100 ? year : null
}

/** Year stated in a title or URL, e.g. `Latinoware 2026`. */
export function yearFromText(value: string): number | null {
  const match = /\b(?:19|20)\d{2}\b/.exec(value)
  return match ? Number(match[0]) : null
}

/**
 * `data: ["05"]` or the issue form's `04, 05` -> day numbers. A piece that is not
 * a day of the month is dropped rather than coerced.
 */
export function parseDayNumbers(raw: unknown): number[] {
  const entries = Array.isArray(raw) ? raw : [raw]
  const days: number[] = []
  for (const entry of entries) {
    const piece = typeof entry === 'number' ? String(entry) : text(entry)
    if (!piece) continue
    for (const part of piece.split(/[^0-9]+/)) {
      if (!part) continue
      const day = Number(part)
      if (!Number.isInteger(day) || day < 1 || day > 31) continue
      if (!days.includes(day)) days.push(day)
    }
  }
  return days
}

/** A real calendar day, or `null` (2026-02-30 is not a date). */
export function isoDay(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || year < 1990 || year > 2100) return null
  if (!Number.isInteger(month) || month < 1 || month > 12) return null
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    return null
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** `presencial` / `híbrido` / `online`, tolerant of accents and case. */
export function formatFromTipo(value: unknown): CandidateEvent['format'] | null {
  const tipo = text(value)
  if (!tipo) return null
  switch (fold(tipo)) {
    case 'presencial':
      return 'in-person'
    case 'hibrido':
      return 'hybrid'
    case 'online':
      return 'online'
    default:
      return null
  }
}

/** The submission labels and titles spell the format; nothing else does. */
export function formatFromText(value: string | null): CandidateEvent['format'] | null {
  if (!value) return null
  const folded = fold(value)
  if (/\bpresencial\b/.test(folded)) return 'in-person'
  if (/\bhibrido\b/.test(folded)) return 'hybrid'
  if (/\bonline\b/.test(folded)) return 'online'
  return null
}

/**
 * Absolute http(s) URL, or `null`. Prefix checks are not enough: the bot once
 * wrote a delimiter inside the value, so `new URL` decides.
 */
export function safeHttpUrl(raw: unknown): string | null {
  const value = text(raw)
  if (!value) return null
  const match = /https?:\/\/[^\s"'<>]+/i.exec(value)
  if (!match?.[0]) return null
  try {
    const url = new URL(match[0])
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  }
  catch {
    return null
  }
}

/** Same as `safeHttpUrl`, but quote junk the bot appended is stripped first. */
export function safeImageUrl(raw: unknown): string | null {
  const value = text(raw)
  if (!value) return null
  const trimmed = value.replace(/^["'\s]+/, '').replace(/["'\s]+$/, '')
  return safeHttpUrl(trimmed)
}

/** `"Brasília · Espaço Dois Ipês"` -> city and venue, when the source fuses them. */
export function splitCityVenue(raw: string | null): { city: string | null, venue: string | null } {
  const value = raw?.trim() ?? ''
  if (!value) return { city: null, venue: null }
  const parts = value.split('·').map(part => part.trim()).filter(Boolean)
  if (parts.length < 2) return { city: value, venue: null }
  return { city: parts[0] ?? null, venue: parts.slice(1).join(' · ') }
}

/** `"Pernambuco (PE)"` / `"PE"` -> `PE`; a full state name stays unknown. */
export function stateFromForm(raw: string | null): string | null {
  const value = text(raw)
  if (!value) return null
  const inside = /\(([A-Za-z]{2})\)/.exec(value)?.[1]
  if (inside) return inside.toUpperCase()
  return /^[A-Za-z]{2}$/.test(value) ? value.toUpperCase() : null
}

export interface AgendaRecord {
  name: string
  url: string | null
  year: number | null
  month: number | null
  days: number[]
  /** `null` when the source has day numbers but no year/month to place them in. */
  startDate: string | null
  endDate: string | null
  format: CandidateEvent['format']
  /** Raw `tipo` spelling, kept for `signals[]` and the report. */
  tipo: string | null
  city: string | null
  state: string | null
  venue: string | null
  imageUrl: string | null
  notes: string[]
}

export type AgendaParse =
  | { kind: 'record', record: AgendaRecord }
  | { kind: 'filtered', filtered: FilteredRecord }

export interface RowContext {
  year: number | null
  month: number | null
  /** Set when year/month came from outside the row, so the caveat travels with it. */
  note?: string
}

interface ResolvedDates {
  startDate: string | null
  endDate: string | null
  notes: string[]
}

/**
 * Day list -> ISO dates. Days that arrive out of order may be a range crossing
 * the month boundary, so the end date is left out instead of being invented by
 * sorting.
 */
function datesFromDays(year: number | null, month: number | null, days: number[]): ResolvedDates {
  if (year === null || month === null || days.length === 0) {
    return { startDate: null, endDate: null, notes: [] }
  }
  const notes: string[] = []
  const startDate = isoDay(year, month, days[0]!)
  if (!startDate) {
    notes.push(`dia inválido na fonte: ${days[0]}/${month}/${year}`)
    return { startDate: null, endDate: null, notes }
  }

  const ascending = days.every((day, index) => index === 0 || day >= days[index - 1]!)
  if (!ascending) {
    notes.push('dias fora de ordem na fonte: o intervalo pode cruzar o mês, então o fim não foi registrado')
    return { startDate, endDate: null, notes }
  }

  if (days.length === 1) return { startDate, endDate: null, notes }
  const endDate = isoDay(year, month, days[days.length - 1]!)
  if (!endDate) {
    notes.push(`dia final inválido na fonte: ${days[days.length - 1]}/${month}/${year}`)
    return { startDate, endDate: null, notes }
  }
  return { startDate, endDate, notes }
}

/**
 * One `eventos[]`/`tba[]` row -> a record, or the reason it was dropped. Pure:
 * the tests call it with the repository's own payload shape.
 */
export function rowToRecord(raw: unknown, context: RowContext): AgendaParse {
  const row = asRecord(raw)
  if (!row) {
    return { kind: 'filtered', filtered: { name: '(linha inválida)', reason: 'a linha não é um objeto' } }
  }

  const name = text(row.nome)
  if (!name) {
    return { kind: 'filtered', filtered: { name: '(linha sem nome)', reason: 'a linha não traz "nome"' } }
  }

  const format = formatFromTipo(row.tipo)
  if (!format) {
    return {
      kind: 'filtered',
      filtered: { name, reason: `tipo desconhecido na fonte: "${String(row.tipo ?? '(vazio)')}"` },
    }
  }

  const notes: string[] = []
  if (context.note) notes.push(context.note)

  const year = toYearNumber(row.ano) ?? context.year
  const month = monthNumber(row.mes) ?? context.month
  const days = parseDayNumbers(row.data)
  const dates = datesFromDays(year, month, days)
  notes.push(...dates.notes)

  const rawUrl = text(row.url)
  const url = safeHttpUrl(rawUrl)
  if (rawUrl && !url) notes.push(`URL inválida na fonte, descartada: ${rawUrl}`)

  const rawImage = text(row.imagem)
  const imageUrl = safeImageUrl(rawImage)
  if (rawImage && !imageUrl) notes.push('a imagem da fonte não é uma URL http(s) válida; descartada')
  else if (rawImage && imageUrl && rawImage !== imageUrl) {
    notes.push('a URL da imagem veio com aspas sobrando na fonte; corrigida')
  }

  const { city, venue } = splitCityVenue(text(row.cidade))
  if (venue) notes.push('o local estava fundido no campo cidade na fonte; separado')

  const state = text(row.uf)
  if (state && !/^[A-Za-z]{2}$/.test(state)) notes.push(`UF inesperada na fonte: "${state}"`)

  return {
    kind: 'record',
    record: {
      name,
      url,
      year,
      month,
      days,
      startDate: dates.startDate,
      endDate: dates.endDate,
      format,
      tipo: text(row.tipo),
      city,
      state: state && /^[A-Za-z]{2}$/.test(state) ? state.toUpperCase() : null,
      venue,
      imageUrl,
      notes,
    },
  }
}

function rowsFrom(raw: unknown, context: RowContext): AgendaParse[] {
  if (!Array.isArray(raw)) return []
  return raw.map(row => rowToRecord(row, context))
}

/**
 * Rows that state a day but lost their year/month. A silently re-spelled `mes`
 * would otherwise turn a whole calendar into `tbd` without a report line.
 */
function undatedWithDays(parsed: AgendaParse[]): number {
  return parsed.filter(
    entry => entry.kind === 'record' && entry.record.days.length > 0 && entry.record.startDate === null,
  ).length
}

/**
 * `{ eventos: [{ ano, meses: [{ mes, eventos: [row] }] }], tba: [row] }` -> records.
 * `null` means the tree itself is gone, which is a `shape-changed` warning; an
 * empty tree is a legitimate `zero-results`.
 */
export function databaseRecords(payload: unknown): AgendaParse[] | null {
  const root = asRecord(payload)
  if (!root || !Array.isArray(root.eventos)) return null

  const parsed: AgendaParse[] = []
  for (const yearBlock of root.eventos) {
    const block = asRecord(yearBlock)
    if (!block || !Array.isArray(block.meses)) continue
    const year = toYearNumber(block.ano)
    for (const monthBlock of block.meses) {
      const month = asRecord(monthBlock)
      if (!month) continue
      parsed.push(...rowsFrom(month.eventos, { year, month: monthNumber(month.mes) }))
    }
  }
  parsed.push(...rowsFrom(root.tba, { year: null, month: null }))
  return parsed
}

export interface DiffExtraction {
  /** False for a PR that only touches docs, workflows or `src/*.py`. */
  touchesDatabase: boolean
  objects: unknown[]
  /** Added objects that did not parse (a hunk cut mid-object). */
  broken: number
}

/**
 * Added JSON objects from a pull-request diff, for one file only.
 *
 * The bot writes one field per line, so an added event is a complete JSON object
 * inside the hunk. The hunk's *context* lines matter too: GitHub reuses the
 * previous year block's closing `}` as context when a new `{ ano, meses }` block
 * is appended, so scanning only the `+` lines leaves every 2027 block unbalanced.
 * The new side of the hunk is therefore scanned whole, and an object is kept only
 * when at least one of its lines was added.
 */
export function extractAddedJson(diffText: string, target: string = DATABASE_PATH): DiffExtraction {
  const sections = diffText.split(/^diff --git /m).slice(1)
  const section = sections.find(part => part.split('\n', 1)[0]?.includes(target))
  if (!section) return { touchesDatabase: false, objects: [], broken: 0 }

  let source = ''
  const added: boolean[] = []
  for (const line of section.split('\n')) {
    if (line.startsWith('---') || line.startsWith('+++') || line.startsWith('\\')) continue
    const marker = line[0]
    // `-` is the old side, `@` the hunk header, and `index`/`new file` headers.
    if (marker !== '+' && marker !== ' ') continue
    const content = line.slice(1)
    source += `${content}\n`
    for (let index = 0; index < content.length; index += 1) added.push(marker === '+')
    // The joining newline is not part of any hunk line.
    added.push(false)
  }

  return { touchesDatabase: true, ...jsonObjectsIn(source, added) }
}

function jsonObjectsIn(source: string, added: boolean[]): { objects: unknown[], broken: number } {
  const objects: unknown[] = []
  let broken = 0
  let depth = 0
  let start = -1
  let touched = false
  let inString = false
  let escaped = false

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]!
    const fromAdd = added[index] === true

    if (inString) {
      if (fromAdd && depth > 0) touched = true
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      if (fromAdd && depth > 0) touched = true
      inString = true
      continue
    }
    if (char === '{') {
      if (depth === 0) {
        start = index
        touched = fromAdd
      }
      else if (fromAdd) {
        touched = true
      }
      depth += 1
      continue
    }
    if (char !== '}') continue
    if (depth === 0) continue
    if (fromAdd) touched = true
    depth -= 1
    if (depth > 0 || start < 0) continue

    const slice = source.slice(start, index + 1)
    const include = touched
    start = -1
    touched = false
    if (!include) continue
    try {
      objects.push(JSON.parse(slice))
    }
    catch {
      broken += 1
    }
  }

  // A hunk that ends inside an object it added leaves the scan open: that is a
  // broken fragment, not an event.
  if (depth > 0 && touched) broken += 1
  return { objects, broken }
}

/**
 * Objects extracted from one diff -> records. A diff either adds a whole
 * `{ ano, meses: [...] }` block (the 2027 case, year and month included) or one
 * event row whose year/month have to come from the submission form behind it.
 */
export function recordsFromAddedObject(
  object: unknown,
  fallback: RowContext = { year: null, month: null },
): AgendaParse[] {
  const block = asRecord(object)
  if (!block) return []

  const ownYear = toYearNumber(block.ano)
  const ownMonth = monthNumber(block.mes)
  const year = ownYear ?? fallback.year
  const month = ownMonth ?? fallback.month
  const note = ownYear !== null && ownMonth !== null ? undefined : fallback.note

  if (Array.isArray(block.meses)) {
    const parsed: AgendaParse[] = []
    for (const monthBlock of block.meses) {
      const entry = asRecord(monthBlock)
      if (!entry) continue
      const entryMonth = monthNumber(entry.mes)
      parsed.push(...rowsFrom(entry.eventos, {
        year,
        month: entryMonth ?? month,
        note: entryMonth !== null ? (ownYear !== null ? undefined : fallback.note) : note,
      }))
    }
    return parsed
  }

  if (Array.isArray(block.eventos)) {
    return rowsFrom(block.eventos, { year, month, note })
  }

  if (text(block.nome)) return [rowToRecord(block, { year, month, note })]
  return []
}

export interface IssueForm {
  name: string
  url: string | null
  city: string | null
  state: string | null
  year: number | null
  month: number | null
  days: number[]
  imageUrl: string | null
  /** The online template is the only one that never asks for city/state. */
  hasLocationFields: boolean
}

function issueFormSections(body: string): Map<string, string> {
  const sections = new Map<string, string>()
  let current: string | null = null
  for (const line of body.split('\n')) {
    const heading = /^#{2,4}\s+(.+?)\s*$/.exec(line)
    if (heading?.[1]) {
      current = fold(heading[1])
      sections.set(current, '')
      continue
    }
    if (current === null) continue
    sections.set(current, `${sections.get(current) ?? ''}\n${line}`)
  }
  return sections
}

function formField(sections: Map<string, string>, prefix: string): string | null {
  for (const [key, value] of sections) {
    if (!key.startsWith(prefix)) continue
    const cleaned = value.replace(/<!--[\s\S]*?-->/g, '').trim()
    if (!cleaned || fold(cleaned) === '_no response_') return null
    return cleaned
  }
  return null
}

function imageFromForm(value: string | null): string | null {
  if (!value) return null
  const src = /\ssrc=["']([^"']+)["']/i.exec(value)?.[1]
  if (src) return safeImageUrl(src)
  return safeImageUrl(value)
}

/**
 * The issue body is `### <label>\n\n<value>` per question, and the templates have
 * not changed their labels. Only answered fields are read: the free-text
 * description is prose and stays out.
 */
export function parseIssueForm(body: string): IssueForm | null {
  if (!body) return null
  const sections = issueFormSections(body)
  const name = formField(sections, 'nome do')
  if (!name) return null

  const days = parseDayNumbers(formField(sections, 'dia do'))
  return {
    name,
    url: safeHttpUrl(formField(sections, 'site do')),
    city: formField(sections, 'cidade do'),
    state: stateFromForm(formField(sections, 'estado federativo')),
    year: toYearNumber(formField(sections, 'ano do')),
    month: monthNumber(formField(sections, 'mes do')),
    days,
    imageUrl: imageFromForm(formField(sections, 'banner ou imagem')),
    hasLocationFields: [...sections.keys()].some(key => key.startsWith('cidade do')),
  }
}

function formToRecord(form: IssueForm, format: CandidateEvent['format'], issue: number): AgendaParse {
  const dates = datesFromDays(form.year, form.month, form.days)
  const notes = [
    ...dates.notes,
    `lead da fila de submissão (issue #${issue}), sem conferência na página do organizador`,
  ]
  const { city, venue } = splitCityVenue(form.city)

  return {
    kind: 'record',
    record: {
      name: form.name,
      url: form.url,
      year: form.year,
      month: form.month,
      days: form.days,
      startDate: dates.startDate,
      endDate: dates.endDate,
      format,
      tipo: null,
      city,
      state: form.state,
      venue,
      imageUrl: form.imageUrl,
      notes,
    },
  }
}

export interface QueueItem {
  number: number
  title: string
  labels: string[]
  isPullRequest: boolean
  diffUrl: string | null
  /** Issue number the PR says it closes; the form behind it carries year/month. */
  closes: number | null
  body: string
  htmlUrl: string
}

/** `Closes #1642` in the bot's PR body is the link back to the submission form. */
export function linkedIssue(body: string): number | null {
  const match = /closes\s+#(\d+)/i.exec(body)
  return match?.[1] ? Number(match[1]) : null
}

/** The `/issues` list holds issues and pull requests together; `null` means the shape moved. */
export function parseQueue(payload: unknown): QueueItem[] | null {
  if (!Array.isArray(payload)) return null

  const items: QueueItem[] = []
  for (const raw of payload) {
    const entry = asRecord(raw)
    if (!entry || typeof entry.number !== 'number') continue
    const pullRequest = asRecord(entry.pull_request)
    const labels = Array.isArray(entry.labels)
      ? entry.labels.map(label => text(asRecord(label)?.name) ?? '').filter(Boolean)
      : []
    const body = typeof entry.body === 'string' ? entry.body : ''

    items.push({
      number: entry.number,
      title: text(entry.title) ?? `#${entry.number}`,
      labels,
      isPullRequest: pullRequest !== null,
      diffUrl: pullRequest ? text(pullRequest.diff_url) : null,
      closes: linkedIssue(body),
      body,
      htmlUrl: safeHttpUrl(entry.html_url) ?? `${PULL_URL}/${entry.number}`,
    })
  }
  return items
}

export function toAgendaCandidate(
  record: AgendaRecord,
  context: { fetchedAt: string, sourceUrl: string },
): CandidateEvent {
  const online = record.format === 'online'
  const notes = [...record.notes]
  if (!record.startDate) notes.push('sem data na fonte: a agenda não publicou dia e mês')
  else if (record.endDate) {
    notes.push(`o fim em ${record.endDate} é o último dia submetido à agenda, não a data de término real`)
  }

  return {
    externalId: `${record.startDate ?? 'tba'}|${record.name}`,
    name: record.name,
    startDate: record.startDate,
    endDate: record.endDate,
    editionYear: record.startDate ? undefined : record.year ?? yearFromText(record.name) ?? undefined,
    status: record.startDate ? 'announced' : 'tbd',
    format: record.format,
    city: online ? null : record.city,
    state: online ? null : record.state,
    country: online ? undefined : 'BR',
    venue: online ? null : record.venue,
    links: record.url ? [{ title: 'Página do evento', url: record.url }] : undefined,
    image: record.imageUrl
      ? { src: record.imageUrl, alt: `Banner de ${record.name}`, credit: context.sourceUrl }
      : null,
    categories: [],
    signals: [record.name, record.tipo ?? '', record.city ?? ''],
    sources: [{ provider: PROVIDER, url: context.sourceUrl, fetchedAt: context.fetchedAt }],
    notes,
  }
}

/**
 * Fetches the merged calendar and then the submission queue, and emits the queue
 * first: the archive is a 2022-2026 backfill, the queue is where 2027 lives. A
 * source that refuses or changes shape becomes a warning; a queue that is empty
 * is a quiet week, not an error.
 */
export async function fetchAgendatech(options: AdapterOptions = {}): Promise<AdapterResult> {
  const now = clock(options)
  const fetchedAt = stamp(now)
  const fetchImpl = http(options)
  const limit = options.limit ?? MAX_CANDIDATES
  const token = process.env.GITHUB_TOKEN

  const warnings: AdapterResult['warnings'] = []
  const filtered: FilteredRecord[] = []
  const notes: string[] = []
  const candidates: CandidateEvent[] = []
  const seen = new Set<string>()
  let requests = 0
  let capped = false

  const ask = async (
    url: string,
    code: AdapterWarningCode,
    headers?: Record<string, string>,
  ): Promise<Response | null> => {
    requests += 1
    try {
      return await fetchImpl(url, headers ? { headers } : undefined)
    }
    catch (error) {
      warnings.push({
        code,
        url,
        message: `falha de rede: ${error instanceof Error ? error.message : String(error)}`,
      })
      return null
    }
  }

  const emit = (record: AgendaRecord, sourceUrl: string): void => {
    if (candidates.length >= limit) {
      capped = true
      return
    }
    const key = `${fold(record.name)}|${record.startDate ?? ''}|${fold(record.city ?? '')}`
    if (seen.has(key)) {
      filtered.push({ name: record.name, reason: 'já visto nesta execução' })
      return
    }
    seen.add(key)
    candidates.push(toAgendaCandidate(record, { fetchedAt, sourceUrl }))
  }

  const keep = (parsed: AgendaParse[], sourceUrl: string): void => {
    for (const entry of parsed) {
      if (entry.kind === 'filtered') filtered.push(entry.filtered)
      else emit(entry.record, sourceUrl)
    }
  }

  /**
   * Pull requests first: a PR carries the payload the bot validated, and its
   * linked issue is then skipped so one submission is one candidate. An issue
   * whose PR produced nothing stays in play, so a blocked diff degrades to the
   * form instead of losing the event.
   */
  const readQueue = async (queue: QueueItem[]): Promise<void> => {
    const forms = new Map<number, IssueForm>()
    for (const item of queue) {
      if (item.isPullRequest) continue
      const form = parseIssueForm(item.body)
      if (form) forms.set(item.number, form)
    }

    const consumed = new Set<number>()
    let diffs = 0

    for (const item of queue) {
      if (!item.isPullRequest) continue
      if (diffs >= MAX_DIFFS) {
        notes.push(`fila: limite de ${MAX_DIFFS} diffs atingido; o resto dos PRs ficou de fora`)
        break
      }
      const diffUrl = item.diffUrl ?? `${PULL_URL}/${item.number}.diff`
      diffs += 1

      const response = await ask(diffUrl, 'partial')
      if (!response) continue
      if (!response.ok) {
        warnings.push({ code: 'partial', url: diffUrl, message: `HTTP ${response.status}` })
        continue
      }

      const extraction = extractAddedJson(await response.text())
      if (!extraction.touchesDatabase) {
        filtered.push({ name: item.title, reason: `PR sem alteração em ${DATABASE_PATH}` })
        continue
      }

      const linked = item.closes === null ? undefined : forms.get(item.closes)
      const fallback: RowContext = linked && (linked.year !== null || linked.month !== null)
        ? {
            year: linked.year,
            month: linked.month,
            note: `ano/mês derivados do formulário da issue #${item.closes}; o diff só traz os dias`,
          }
        : { year: null, month: null }

      const parsed = extraction.objects.flatMap(object => recordsFromAddedObject(object, fallback))
      if (parsed.length === 0) {
        warnings.push({
          code: 'shape-changed',
          url: diffUrl,
          message: `o diff tocou ${DATABASE_PATH} mas nenhum objeto de evento foi lido (${extraction.broken} fragmento(s) inválido(s))`,
        })
        continue
      }

      notes.push(`fila: PR #${item.number} trouxe ${parsed.length} evento(s)`)
      const orphaned = undatedWithDays(parsed)
      if (orphaned > 0) {
        warnings.push({
          code: 'partial',
          url: diffUrl,
          message: `${orphaned} evento(s) do diff trazem dia mas não ano/mês; entraram como tbd`,
        })
      }
      keep(parsed, diffUrl)
      if (item.closes !== null) consumed.add(item.closes)
    }

    for (const item of queue) {
      if (item.isPullRequest || consumed.has(item.number)) continue
      const form = forms.get(item.number)
      if (!form) {
        filtered.push({ name: item.title, reason: 'corpo fora do formulário de evento' })
        continue
      }
      const format = formatFromText(item.labels.join(' '))
        ?? formatFromText(item.title)
        ?? (form.hasLocationFields ? null : 'online')
      if (!format) {
        filtered.push({ name: form.name, reason: 'formulário sem rótulo de formato (presencial/híbrido)' })
        continue
      }
      notes.push(`fila: issue #${item.number} (sem PR) respondeu pelo formulário`)
      keep([formToRecord(form, format, item.number)], item.htmlUrl)
    }
  }

  // 1. Backfill: merged facts, cheapest surface, no API quota. It is fetched
  // first but emitted last: `database.json` is a 2022-2026 archive, and the
  // candidate cap must not be spent on 2022 before the queue's 2027 radar.
  let backfill: AgendaParse[] = []
  const databaseResponse = await ask(DATABASE_URL, 'blocked')
  if (databaseResponse) {
    if (!databaseResponse.ok) {
      warnings.push({ code: 'blocked', url: DATABASE_URL, message: `HTTP ${databaseResponse.status}` })
    }
    else {
      const payload: unknown = await databaseResponse.json().catch(() => null)
      const parsed = databaseRecords(payload)
      if (!parsed) {
        warnings.push({
          code: 'shape-changed',
          url: DATABASE_URL,
          message: 'a base respondeu sem eventos[]; a árvore do database.json mudou',
        })
      }
      else if (parsed.length === 0) {
        warnings.push({ code: 'zero-results', url: DATABASE_URL, message: 'database.json respondeu sem nenhum evento' })
      }
      else {
        notes.push(`backfill: ${parsed.length} linha(s) em ${DATABASE_PATH} (${BRANCH})`)
        const orphaned = undatedWithDays(parsed)
        if (orphaned > 0) {
          warnings.push({
            code: 'partial',
            url: DATABASE_URL,
            message: `${orphaned} linha(s) trazem dia mas o mês/ano não foi reconhecido; entraram como tbd`,
          })
        }
        backfill = parsed
      }
    }
  }

  // 2. Radar: one API listing, one diff per PR (no quota), facts from the payload.
  const githubHeaders: Record<string, string> = { accept: 'application/vnd.github+json' }
  if (token) githubHeaders.authorization = `Bearer ${token}`

  const queueResponse = await ask(ISSUES_URL, 'blocked', githubHeaders)
  if (queueResponse) {
    if (!queueResponse.ok) {
      warnings.push({
        code: 'blocked',
        url: ISSUES_URL,
        message: `HTTP ${queueResponse.status}; a API do GitHub dá 60 requisições por hora sem GITHUB_TOKEN`,
      })
    }
    else {
      const payload: unknown = await queueResponse.json().catch(() => null)
      const queue = parseQueue(payload)
      if (!queue) {
        warnings.push({
          code: 'shape-changed',
          url: ISSUES_URL,
          message: 'a listagem de issues não é um array JSON',
        })
      }
      else {
        notes.push(`fila: ${queue.length} item(ns) aberto(s) na API do GitHub`)
        await readQueue(queue)
      }
    }
  }

  // 3. The archive, newest first, so the cap drops 2022 before 2027.
  const backfillRecords = backfill.flatMap(entry => (entry.kind === 'record' ? [entry.record] : []))
  filtered.push(...backfill.flatMap(entry => (entry.kind === 'filtered' ? [entry.filtered] : [])))
  const dated = backfillRecords
    .filter(record => record.startDate !== null)
    .sort((left, right) => (right.startDate ?? '').localeCompare(left.startDate ?? ''))
  const undated = backfillRecords.filter(record => record.startDate === null)
  for (const record of [...undated, ...dated]) emit(record, DATABASE_URL)

  if (capped) notes.push(`limite de ${limit} candidatos atingido; o resto foi ignorado`)
  if (candidates.length === 0) {
    warnings.push({
      code: 'zero-results',
      url: DATABASE_URL,
      message: 'nenhum evento lido de database.json nem da fila; a árvore ou o formulário mudou',
    })
  }

  return {
    source: 'agendatech',
    fetchedAt,
    candidates,
    filtered,
    warnings,
    requests,
    notes,
  }
}

export const agendatechAdapter = {
  name: 'agendatech',
  description: 'agenda-tech-brasil: database.json on main plus the open issue/PR submission queue',
  fetch: fetchAgendatech,
}
