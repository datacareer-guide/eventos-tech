/**
 * `jiti scripts/standardize-events.ts [--write]`
 *
 * Not a duplicate finder. A page shared by two events is usually correct: the
 * same conference runs in different cities, or in different years, and the
 * organiser keeps one home. What the import left behind is a *standardisation*
 * problem, and this pass names it:
 *
 * 1. names without the edition year, which is what makes "GambiConf" and
 *    "GambiConf 2025" look like a pair when they are neighbour editions;
 * 2. events whose only link is a social profile, which is not an official page;
 * 3. events whose link belongs to another event's site (different city and
 *    different date), which is a real error to fix.
 *
 * `--write` only applies the year suffix, because that part is mechanical. The
 * other two need a human or a site visit.
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parseMarkdownFrontmatter } from './events-validate'
import { renderEventFile } from './ingest/normalize'
import type { EventFrontmatter } from '../shared/event-schema'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EVENTS_DIR = join(ROOT, 'content', 'events')
const WRITE = process.argv.includes('--write')

export const SOCIAL_HOSTS = [
  'instagram.com', 'linkedin.com', 'facebook.com', 'fb.com', 'twitter.com', 'x.com',
  'youtube.com', 'youtu.be', 't.me', 'wa.me', 'whatsapp', 'discord', 'bsky.app',
  'mastodon', 'threads.net', 'tiktok.com', 'twitch.tv', 'linktr.ee',
]
export const AGGREGATOR_HOSTS = ['divulga.dev', 'raw.githubusercontent.com', 'agenda-tech-brasil']

interface EventFile {
  file: string
  data: Record<string, unknown>
  body: string
  links: string[]
  name: string
  startDate: string | null
  city: string | null
}

function load(): EventFile[] {
  const files: EventFile[] = []
  for (const year of readdirSync(EVENTS_DIR).filter(entry => /^\d{4}$/.test(entry))) {
    for (const file of readdirSync(join(EVENTS_DIR, year))) {
      if (!file.endsWith('.md')) continue
      const path = join(EVENTS_DIR, year, file)
      const { data, body } = parseMarkdownFrontmatter(readFileSync(path, 'utf8')) as {
        data: Record<string, unknown>
        body: string
      }
      const links = Array.isArray(data.links)
        ? (data.links as { url?: string }[]).map(link => link.url ?? '').filter(Boolean)
        : []
      files.push({
        file: path,
        data,
        body,
        links,
        name: typeof data.name === 'string' ? data.name : file,
        startDate: typeof data.startDate === 'string' ? data.startDate : null,
        city: typeof data.city === 'string' ? data.city : null,
      })
    }
  }
  return files.sort((a, b) => a.file.localeCompare(b.file))
}

/** Match by host, never by substring: "rogadx.com" contains "x.com". */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '')
  }
  catch {
    return ''
  }
}

export function isSocialUrl(url: string): boolean {
  const host = hostOf(url)
  return SOCIAL_HOSTS.some(social => host === social || host.endsWith(`.${social}`))
}

export function isAggregatorUrl(url: string): boolean {
  const host = hostOf(url)
  return AGGREGATOR_HOSTS.some(aggregator => host === aggregator || host.endsWith(`.${aggregator}`))
}

const SOCIAL_SET = isSocialUrl
const AGGREGATOR_SET = isAggregatorUrl

/** `GambiConf` -> `GambiConf (2025)`; never touches a name that states its year. */
export function withEditionYear(name: string, year: string | null): string | null {
  if (!year || !/^\d{4}$/.test(year)) return null
  if (/\b20\d\d\b/.test(name)) return null
  // "Afroya Tech Conf 22" already states its edition year in two digits.
  const short = year.slice(2)
  if (new RegExp(`(^|\\s)${short}$|(^|\\s)${short}(\\s|$|[-–—])`).test(name)) return null
  if (name.includes('(')) return null
  return `${name} (${year})`
}

const events = load()
const renames: { file: string, from: string, to: string }[] = []
const socialOnly: EventFile[] = []
const thirdParty: EventFile[] = []

for (const event of events) {
  const year = event.startDate?.slice(0, 4) ?? event.file.match(/events\/(\d{4})\//)?.[1] ?? null
  const renamed = withEditionYear(event.name, year)
  if (renamed) renames.push({ file: event.file, from: event.name, to: renamed })

  const official = event.links.filter(url => !SOCIAL_SET(url) && !AGGREGATOR_SET(url))
  if (event.links.length > 0 && official.length === 0) {
    socialOnly.push(event)
  }
  else if (official.length === 0 && event.links.length === 0) {
    thirdParty.push(event)
  }
}

/**
 * A link that belongs to another event: the same URL on two records that are in
 * different cities *and* on different days. Same city or same day is an edition
 * series and stays correct.
 */
const usage = new Map<string, EventFile[]>()
for (const event of events) {
  for (const url of event.links) {
    if (SOCIAL_SET(url) || AGGREGATOR_SET(url)) continue
    const key = url.toLowerCase().replace(/\/+$/, '')
    usage.set(key, [...(usage.get(key) ?? []), event])
  }
}

const suspects: { url: string, events: EventFile[] }[] = []
for (const [url, list] of usage) {
  if (list.length < 2) continue
  const distinctCity = new Set(list.map(event => (event.city ?? '').toLowerCase()))
  const distinctDay = new Set(list.map(event => event.startDate?.slice(0, 10) ?? ''))
  if (distinctCity.size > 1 && distinctDay.size > 1) suspects.push({ url, events: list })
}

console.log(`eventos: ${events.length}`)
console.log(`nomes sem ano da edição: ${renames.length}`)
console.log(`só com link social: ${socialOnly.length}`)
console.log(`link apontando para outro evento: ${suspects.length}`)

if (renames.length > 0) {
  console.log('\n-- amostra de nomes a padronizar')
  for (const rename of renames.slice(0, 10)) console.log(`   ${rename.from}  ->  ${rename.to}`)
}

if (socialOnly.length > 0) {
  console.log('\n-- eventos cujo único link é rede social')
  for (const event of socialOnly.slice(0, 15)) {
    console.log(`   ${(event.startDate ?? '').slice(0, 10)} | ${event.name} | ${event.links[0]}`)
  }
}

if (suspects.length > 0) {
  console.log('\n-- links a corrigir (outra cidade e outro dia)')
  for (const suspect of suspects) {
    console.log(`   ${suspect.url}`)
    for (const event of suspect.events) {
      console.log(`      ${(event.startDate ?? '').slice(0, 10)} | ${event.name} | ${event.city}`)
    }
  }
}

if (WRITE) {
  let applied = 0
  for (const rename of renames) {
    const event = events.find(candidate => candidate.file === rename.file)
    if (!event) continue
    const merged = { ...event.data, name: rename.to }
    writeFileSync(rename.file, renderEventFile(merged as unknown as EventFrontmatter, event.body))
    applied += 1
  }
  console.log(`\nescrito: ${applied} nome(s) com o ano da edição`)
}
else {
  console.log('\ndry-run: rode com --write para aplicar o ano nos nomes')
}
