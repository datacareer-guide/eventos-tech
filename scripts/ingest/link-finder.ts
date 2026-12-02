/**
 * The official site of an event whose provider only published a social link.
 *
 * Plenty of candidates arrive with an Instagram or LinkedIn URL and nothing
 * else. The one-time pass in `scripts/find-official-links.ts` showed the site is
 * usually one hop away: the social page we already have links it. This is that
 * step for a single candidate, small enough to run inside `runIngest` behind
 * `--find-links`.
 *
 * It never guesses. A URL comes back only when a page we were allowed to read
 * actually links it *and* its host shares a distinctive word with the event
 * name; anything else is `null` and the candidate keeps the links it came with.
 * A blocked page is not an error: it is silence, and silence changes nothing.
 */

import { hostOf, isAggregatorUrl, isAssetUrl, isOfficialSiteUrl, isSocialUrl } from '../link-hosts'
import { http, type AdapterOptions, type CandidateEvent, type CandidateLink } from './types'

/** The label a found site is written under: the reader's name for it, in Portuguese. */
export const OFFICIAL_LINK_TITLE = 'Site oficial'

/** Pages one candidate may cost us. Two is enough; ten is a crawler. */
const MAX_PAGES = 2

/** What a run of the finder actually did, so an empty result is not silence. */
export interface LinkFinderStats {
  considered: number
  pagesRead: number
  blocked: number
  found: number
}

/**
 * Words any event name shares with somebody's site: matching one of these proves
 * nothing, so a host that only contains them is not the event's own.
 */
const GENERIC_WORDS = new Set([
  'evento', 'eventos', 'event', 'events', 'tech', 'tecnologia', 'technology',
  'brasil', 'brazil', 'meetup', 'meetups', 'encontro', 'conferencia', 'conference',
  'summit', 'forum', 'semana', 'week', 'online', 'gratis', 'gratuito', 'free',
  'edicao', 'edition', 'comunidade', 'community', 'developer', 'developers',
  'palestra', 'palestras', 'workshop', 'workshops', 'oficial', 'official',
])

function deaccent(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '')
}

/**
 * The words of the event name that can identify its site: long enough to mean
 * something (`>= 4`), not a year, not boilerplate.
 */
export function distinctiveWords(name: string): string[] {
  const words = deaccent(name.toLowerCase())
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(word => word.length >= 4 && !/^\d+$/.test(word) && !GENERIC_WORDS.has(word))
  return [...new Set(words)]
}

/** `https://devopsdays.org/recife` -> `devopsdaysorgrecife`: dots and dashes must not hide a word. */
function compactHost(url: string): string {
  return hostOf(url).replace(/[^a-z0-9]+/g, '')
}

/**
 * Absolute http(s) links on a page that could be an event's own site, in order
 * of appearance and without duplicates. Platform furniture, CDN assets and other
 * social profiles are dropped by `isOfficialSiteUrl`.
 */
export function outboundLinks(html: string): string[] {
  const found: string[] = []
  const pattern = /href=["']([^"']+)["']/gi

  for (const match of html.matchAll(pattern)) {
    const raw = match[1]
    if (!raw) continue
    const url = raw.startsWith('//') ? `https:${raw}` : raw
    if (!/^https?:\/\//i.test(url)) continue
    if (!isOfficialSiteUrl(url) || isAssetUrl(url)) continue
    if (!found.includes(url)) found.push(url)
  }

  return found
}

/**
 * The best link found for this candidate, or `null` when there is nothing to do
 * or nothing trustworthy was found.
 *
 * Skips candidates that already carry a non-social link (a live page counts as
 * the event's own page), reads up to two social pages through the same `http()`
 * client every adapter uses, and scores each outbound link by how many
 * distinctive name words its host contains. Highest score wins, first appearance
 * breaks a tie, and a score of zero is not a candidate at all.
 */
export async function findOfficialLink(
  candidate: CandidateEvent,
  options: AdapterOptions = {},
  stats?: LinkFinderStats,
): Promise<CandidateLink | null> {
  const links = (candidate.links ?? []).filter(link => /^https?:\/\//i.test(link.url))
  if (links.some(link => isOfficialSiteUrl(link.url))) return null
  if (stats) stats.considered += 1

  // A social profile hides its bio from an anonymous client; an aggregator page
  // for this very event lists the organiser openly, and it is where most of the
  // historical finds came from. Neither can be the answer itself.
  const pages = links
    .filter(link => isSocialUrl(link.url) || isAggregatorUrl(link.url))
    .slice(0, MAX_PAGES)
  if (pages.length === 0) return null

  const words = distinctiveWords(candidate.name)
  if (words.length === 0) return null

  const fetchImpl = http(options)
  let best: { url: string, score: number } | null = null

  for (const page of pages) {
    let html: string
    try {
      const response = await fetchImpl(page.url, { headers: { accept: 'text/html' } })
      if (!response.ok) {
        if (stats) stats.blocked += 1
        continue
      }
      html = await response.text()
      if (stats) stats.pagesRead += 1
    }
    catch {
      // A login wall, a 4xx or a dead host: the candidate stays as it was.
      if (stats) stats.blocked += 1
      continue
    }

    for (const url of outboundLinks(html)) {
      const host = compactHost(url)
      const score = words.filter(word => host.includes(word)).length
      if (score === 0) continue
      if (!best || score > best.score) best = { url, score }
    }
  }

  if (!best) return null
  if (stats) stats.found += 1
  return { title: OFFICIAL_LINK_TITLE, url: best.url }
}
