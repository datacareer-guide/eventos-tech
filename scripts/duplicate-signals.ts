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

/**
 * At least one distinctive word in common, or a word whose first four letters
 * match ("frontin" against "front in floripa"). Weaker than `sameEdition`, and
 * only ever used alongside a shared event page.
 */
export function sharesWord(a: string, b: string): boolean {
  const left = tokens(a)
  const right = tokens(b)
  if (left.some(token => right.includes(token))) return true
  return left.some(x => right.some(y => x.length >= 4 && y.length >= 4 && x.slice(0, 4) === y.slice(0, 4)))
}

/** The whole judgement, used by both the merge and the validator. */
export function looksLikeSameEdition(a: { name: string, links?: { url?: string }[] }, b: { name: string, links?: { url?: string }[] }): string | null {
  if (sameEdition(a.name, b.name)) return 'same name'
  // A shared page alone is not enough: the aggregator data contains records
  // pointing at the wrong site (a TDC edition carrying the SBSC link), so the
  // page only supports a pair whose names already have something in common.
  const shared = sharedEventLink(a, b)
  if (shared && sharesWord(a.name, b.name)) return `same event page and a shared word (${shared})`
  return null
}
