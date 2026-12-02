/**
 * The signals that decide whether two records are the same edition.
 *
 * Shared by the dedupe pass and by the `validate:events` warning, so a pair the
 * merge keeps can never be the pair the warning ignores. A same-day-same-city
 * pair of genuinely different meetups is not a duplicate, and saying so was
 * noise: the evidence has to be the event's own page or the name itself.
 */

const STOPWORDS = new Set([
  'a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'no', 'na', 'para',
  'com', 'por', 'the', 'of', 'and', 'tech', 'tecnologia', 'technology', 'evento', 'event',
  'conferencia', 'conference', 'meetup', 'encontro', 'semana', 'week', 'festival', 'summit',
  'edicao', 'edition', 'brasil', 'brazil', 'brasileiro', 'brasileira', 'internacional',
  'international', 'online', 'presencial', 'sp', 'rj', 'mg', 'pr', 'sc', 'rs', 'ba', 'pe',
  'ce', 'df', 'go', 'es', 'pa', 'am', 'pb', 'rn', 'al', 'se', 'pi', 'ma', 'to', 'ac', 'ap',
  'ro', 'rr', 'ms', 'mt', '2022', '2023', '2024', '2025', '2026', '2027', '2028',
  'day', 'days', 'dia', 'dias', 'night', 'noite', 'talk', 'talks', 'palestra', 'palestras',
  'world', 'tour', 'roadshow', 'ai', 'ia', 'meet', 'online', 'edition',
])

/** A month in the longer name means another edition of the same series. */
const MONTHS = new Set([
  'janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto',
  'setembro', 'outubro', 'novembro', 'dezembro',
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

/** Hosts that publish a list, not an event: sharing one of these means nothing. */
const AGGREGATOR_HOSTS = [
  'raw.githubusercontent.com',
  'github.com',
  'divulga.dev',
  'agenda-tech-brasil',
]

export function deaccent(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

export function tokens(name: string): string[] {
  return deaccent(name)
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(token => token.length >= 2 && !STOPWORDS.has(token) && !PLACES.has(token))
}

export function acronym(name: string): string {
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
/** A word is distinctive when the corpus itself does not repeat it. */
export interface NameStats {
  isDistinctive: (token: string) => boolean
}

export function createNameStats(names: string[]): NameStats {
  const counts = new Map<string, number>()
  for (const name of names) {
    for (const token of new Set(tokens(name))) counts.set(token, (counts.get(token) ?? 0) + 1)
  }
  // "tdc" and "devpr" appear in dozens of editions; "hacktown" in two.
  const limit = Math.max(2, Math.round(names.length * 0.005))
  return { isDistinctive: token => (counts.get(token) ?? 0) <= limit }
}

/** `Python Brasil 2025` and `python brasil  2025` are the same string. */
export function normalizeName(name: string): string {
  return deaccent(name).replace(/[^a-z0-9]+/g, ' ').trim()
}

export interface Judged {
  name: string
  city?: string | null
  year?: string | null
  links?: { url?: string }[]
}

export interface JudgementContext {
  stats: NameStats
  /** The two records start on the same day. Supporting evidence only. */
  sameDay?: boolean
  /** How many records use the page they share. Two means "one event, two rows". */
  pageUseCount?: number
}

/**
 * The whole judgement, used by both the merge and the validator.
 *
 * The name is the signal; the day is not. Two rows are the same edition when:
 *
 * - the names normalize to the same string;
 * - one name contains the other ("HackTown" in "TDC HackTown");
 * - one name's acronym is a word in the other ("SBBD");
 * - or they point at the same event page, that page belongs to exactly those
 *   two rows, and they are in the same city on the same day. The last clause is
 *   what catches an organiser renaming a listing; a group profile is used by
 *   many rows and never qualifies.
 *
 * Word overlap alone is deliberately absent: "Confraria Web3 São Paulo" and
 * "Confraria ZN Bitcoin Web3" share the meetup's words and are two different
 * evenings. A pair that only overlaps in words goes to the review list instead
 * of being merged on a guess.
 *
 * Different edition years never merge.
 */
export function looksLikeSameEdition(a: Judged, b: Judged, context: JudgementContext): string | null {
  if (a.year && b.year && a.year !== b.year) return null

  if (normalizeName(a.name) === normalizeName(b.name)) return 'same name'

  const cityA = a.city ? deaccent(a.city).trim() : ''
  const cityB = b.city ? deaccent(b.city).trim() : ''
  const sameCity = cityA === cityB


  const shortName = normalizeName(a.name).length <= normalizeName(b.name).length ? normalizeName(a.name) : normalizeName(b.name)
  const longName = shortName === normalizeName(a.name) ? normalizeName(b.name) : normalizeName(a.name)
  if (shortName.length >= 8 && longName.includes(shortName) && sameCity) {
    // The extra words must not be a month: "Gittogether Fortaleza" and
    // "Gittogether Fortaleza Fevereiro" are two editions of a series.
    const added = tokens(longName).filter(token => !tokens(shortName).includes(token))
    if (!added.some(token => MONTHS.has(token))) return 'one name contains the other'
  }

  const shortA = acronym(a.name)
  const shortB = acronym(b.name)
  // An acronym only counts when the other name writes it in capitals and it has
  // at least four letters: "SBBD" spells the symposium, while "SEC" (Select
  // Experience Codecon) would otherwise match "Mind the Sec" by accident.
  if (shortA.length >= 4 && upperToken(b.name, shortA)) return 'acronym spelled out'
  if (shortB.length >= 4 && upperToken(a.name, shortB)) return 'acronym spelled out'

  const page = sharedEventLink(a, b)
  if (page && sameCity && context.sameDay && context.pageUseCount === 2) {
    return `same event page (${page})`
  }

  return null
}

/** At least one distinctive word in common; used by callers that need a hint. */
export function sharesWord(a: string, b: string, stats: NameStats): boolean {
  const right = new Set(tokens(b))
  return tokens(a).some(token => right.has(token) && stats.isDistinctive(token))
}

/** Is the acronym written in capitals in this name? */
function upperToken(name: string, acronym: string): boolean {
  const upper = acronym.toUpperCase()
  return name.split(/[^A-Za-z0-9]+/).some(part => part === upper)
}

/** A URL that belongs to the event itself, not to the list it came from. */
export function isEventUrl(url: string): boolean {
  const lower = url.toLowerCase()
  if (AGGREGATOR_HOSTS.some(host => lower.includes(host))) return false
  return /^https?:\/\//.test(lower)
}

export interface LinkableRecord {
  links?: { url?: string }[]
}

export function eventLinks(record: LinkableRecord): string[] {
  return (record.links ?? [])
    .map(link => link.url ?? '')
    .filter(url => isEventUrl(url))
}

/** `https://site/x/` and `https://www.site/x` are the same page. */
export function normalizeUrl(url: string): string {
  return url
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '')
    .split('?')[0]
    ?? ''
}

export function sharedEventLink(a: LinkableRecord, b: LinkableRecord): string | null {
  const right = new Set(eventLinks(b).map(normalizeUrl))
  for (const url of eventLinks(a)) {
    if (right.has(normalizeUrl(url))) return url
  }
  return null
}
