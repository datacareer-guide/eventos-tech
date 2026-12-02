/**
 * Build-time metadata for a fully static site.
 *
 * Two things a static build cannot ask for at runtime: when each event file was
 * added and last touched (that lives in git), and how many stars the repository
 * has (that lives in the GitHub API). Both are collected here, once, and written
 * to `app/data/meta.json`, which the pages import. A failure in either source
 * leaves the field null instead of failing the build: metadata is not worth a
 * broken deploy.
 *
 * Run by `pregenerate`/`prebuild` in package.json, so `npm run generate` always
 * sees a fresh file.
 */

import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EVENTS_DIR = join(ROOT, 'content', 'events')
const OUT_FILE = join(ROOT, 'app', 'data', 'meta.json')
const REPO = 'datacareer-guide/eventos-tech'

interface EventDates {
  /** ISO date of the commit that created the file. */
  addedAt: string | null
  /** ISO date of the last commit that touched it. */
  updatedAt: string | null
}

interface Meta {
  generatedAt: string
  repo: {
    url: string
    stars: number | null
    pushedAt: string | null
  }
  events: Record<string, EventDates>
}

function git(args: string[]): string | null {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  }
  catch {
    return null
  }
}

/** `git log` needs a full history; a shallow CI clone answers nothing. */
function eventDates(path: string): EventDates {
  const added = git(['log', '--diff-filter=A', '--follow', '--format=%cI', '-1', '--', path])
  const updated = git(['log', '-1', '--format=%cI', '--', path])
  return {
    addedAt: added ? added.split('T')[0] ?? null : null,
    updatedAt: updated ? updated.split('T')[0] ?? null : null,
  }
}

function collectEvents(): Record<string, EventDates> {
  const events: Record<string, EventDates> = {}
  let years: string[]
  try {
    years = readdirSync(EVENTS_DIR).filter(entry => /^\d{4}$/.test(entry))
  }
  catch {
    return events
  }

  for (const year of years) {
    for (const file of readdirSync(join(EVENTS_DIR, year))) {
      if (!file.endsWith('.md')) continue
      const relative = join('content', 'events', year, file)
      events[`/events/${year}/${file.slice(0, -3)}`] = eventDates(relative)
    }
  }
  return events
}

async function repoStats(): Promise<Meta['repo']> {
  const base: Meta['repo'] = { url: `https://github.com/${REPO}`, stars: null, pushedAt: null }
  try {
    const response = await fetch(`https://api.github.com/repos/${REPO}`, {
      headers: {
        accept: 'application/vnd.github+json',
        'user-agent': 'EventosTechBot/1.0 (+https://eventos.cadumagalhaes.dev/sobre)',
        ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
      },
    })
    if (!response.ok) return base
    const body = await response.json() as { stargazers_count?: number, pushed_at?: string }
    return {
      ...base,
      stars: typeof body.stargazers_count === 'number' ? body.stargazers_count : null,
      pushedAt: body.pushed_at?.slice(0, 10) ?? null,
    }
  }
  catch {
    return base
  }
}

const meta: Meta = {
  generatedAt: new Date().toISOString().slice(0, 10),
  repo: await repoStats(),
  events: collectEvents(),
}

mkdirSync(dirname(OUT_FILE), { recursive: true })
writeFileSync(OUT_FILE, `${JSON.stringify(meta, null, 2)}\n`)

const dated = Object.values(meta.events).filter(entry => entry.addedAt).length
console.log(`meta: ${dated}/${Object.keys(meta.events).length} events with git dates, stars ${meta.repo.stars ?? 'unknown'}`)
