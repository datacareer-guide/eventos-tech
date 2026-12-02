/**
 * `jiti scripts/find-official-links.ts`
 *
 * For every event whose only link is a social profile, look for the official
 * site: first inside the page we already have (a Linktree lists them, an
 * Instagram bio sometimes links one), then nowhere else — this script never
 * guesses a URL.
 *
 * A YouTube or Twitch link is not a missing site: a live happens there, so those
 * events are left alone. Output is a review file; nothing is rewritten.
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parseMarkdownFrontmatter } from './events-validate'
import { hostOf, isAssetUrl, isLiveUrl, isOfficialSiteUrl } from './link-hosts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EVENTS_DIR = join(ROOT, 'content', 'events')
const OUT = join(ROOT, 'docs', 'review', `links-${new Date().toISOString().slice(0, 10)}.md`)

const UA = 'EventosTechBot/1.0 (+https://eventos.cadumagalhaes.dev/sobre)'

interface Row {
  path: string
  name: string
  startDate: string | null
  links: string[]
}

function load(): Row[] {
  const rows: Row[] = []
  for (const year of readdirSync(EVENTS_DIR).filter(entry => /^\d{4}$/.test(entry))) {
    for (const file of readdirSync(join(EVENTS_DIR, year))) {
      if (!file.endsWith('.md')) continue
      const path = join(EVENTS_DIR, year, file)
      const { data } = parseMarkdownFrontmatter(readFileSync(path, 'utf8')) as { data: Record<string, unknown> }
      rows.push({
        path: `/events/${year}/${file.slice(0, -3)}`,
        name: typeof data.name === 'string' ? data.name : file,
        startDate: typeof data.startDate === 'string' ? data.startDate : null,
        links: Array.isArray(data.links)
          ? (data.links as { url?: string }[]).map(link => link.url ?? '').filter(Boolean)
          : [],
      })
    }
  }
  return rows
}

const isOfficialSite = isOfficialSiteUrl
const isLive = isLiveUrl
const lastCall = new Map<string, number>()

/** One request per second per host, same manners as the ingest pipeline. */
async function politeFetch(url: string): Promise<string | null> {
  const h = hostOf(url)
  const wait = (lastCall.get(h) ?? 0) + 1000 - Date.now()
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait))
  lastCall.set(h, Date.now())

  try {
    const response = await fetch(url, {
      headers: { 'user-agent': UA, 'accept': 'text/html' },
      signal: AbortSignal.timeout(15_000),
      redirect: 'follow',
    })
    if (!response.ok) return null
    return await response.text()
  }
  catch {
    return null
  }
}

/** External links on the page, official sites first, in order of appearance. */
function outboundLinks(html: string): string[] {
  const found: string[] = []
  const pattern = /href=["']([^"']+)["']/gi
  for (const match of html.matchAll(pattern)) {
    const raw = match[1]
    if (!raw) continue
    let url = raw
    if (url.startsWith('//')) url = `https:${url}`
    if (url.startsWith('/')) continue
    if (!url.startsWith('http')) continue
    if (!isOfficialSite(url) || isAssetUrl(url)) continue
    if (!found.includes(url)) found.push(url)
  }
  return found
}

const rows = load()
const needsSite: Row[] = []

for (const row of rows) {
  if (row.links.length === 0) continue
  const hasOfficial = row.links.some(isOfficialSite) || row.links.some(isLive)
  if (hasOfficial) continue
  needsSite.push(row)
}

console.log(`events with no official site link: ${needsSite.length}`)

interface Finding {
  row: Row
  candidates: { url: string, source: string }[]
  read: boolean
}

const findings: Finding[] = []

for (const row of needsSite) {
  const candidates: { url: string, source: string }[] = []
  let read = false

  for (const link of row.links) {
    const html = await politeFetch(link)
    if (!html) continue
    read = true
    for (const url of outboundLinks(html).slice(0, 5)) {
      candidates.push({ url, source: link })
    }
  }

  findings.push({ row, candidates, read })
}

/** One row per event: the candidate whose host resembles the event name wins. */
function bestCandidate(row: Row, candidates: { url: string, source: string }[]): { url: string, source: string } | null {
  if (candidates.length === 0) return null
  const words = row.name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(word => word.length >= 4)

  const scored = candidates.map((candidate) => {
    const host = hostOf(candidate.url).replace(/[^a-z0-9]+/g, '')
    const score = words.filter(word => host.includes(word)).length
    return { candidate, score }
  })

  scored.sort((a, b) => b.score - a.score)
  return scored[0]?.candidate ?? null
}

const lines: string[] = [
  `# Links oficiais a revisar (${new Date().toISOString().slice(0, 10)})`,
  '',
  `${needsSite.length} evento(s) cujo único link é rede social. Para cada um, os links externos encontrados na própria página. Nada foi alterado: revise e diga quais entram.`,
  '',
  '| Evento | Data | Link atual | Site oficial encontrado | Onde apareceu |',
  '| --- | --- | --- | --- | --- |',
]

for (const finding of findings) {
  const { row, candidates, read } = finding
  const best = bestCandidate(row, candidates)
  if (!best) {
    const status = read ? 'nenhum link externo' : 'página não legível sem login'
    lines.push(`| ${row.name} | ${row.startDate ?? 'sem data'} | ${row.links[0]} | ${status} | — |`)
    continue
  }
  lines.push(`| ${row.name} | ${row.startDate ?? 'sem data'} | ${row.links[0]} | ${best.url} | ${best.source} |`)
}

lines.push('', `Total com candidato encontrado: ${findings.filter(f => f.candidates.length > 0).length}. Sem candidato: ${findings.filter(f => f.candidates.length === 0).length}.`, '')

writeFileSync(OUT, lines.join('\n'))
console.log(`review: ${OUT.replace(`${ROOT}/`, '')}`)
