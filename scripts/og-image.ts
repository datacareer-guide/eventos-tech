/**
 * `npm run og` — the share cards, written at build time.
 *
 * Runs from `pregenerate`/`prebuild`, before nuxt reads `public/`, so the PNGs
 * land in `dist/` like any other public asset and no runtime code needs a canvas.
 * Every event still ahead gets a card of its own (`public/og/<segment>.png`), the
 * home page gets one per polarity, and `public/img/og-default.png` — the path the
 * head defaults and the event page fallback already use — becomes the home card.
 *
 * Nothing is cached: 52 cards take about a second and a half, and a hash manifest
 * would buy that second back at the price of a stale-card failure mode the build
 * could not see. What the run does do is drop the cards of events that have
 * passed, so `public/og/` never accumulates files nothing links to.
 *
 * Run with `npm run og`; `npm run generate` and `npm run build` call it first.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parseMarkdownFrontmatter } from './events-validate'
import {
  CARD_DIR,
  HOME_DARK_FILE,
  HOME_LIGHT_FILE,
  LEGACY_DEFAULT_FILE,
  eventCard,
  type CardEventSource,
  type EventCard,
} from './og/card'
import { createCardRenderer } from './og/render'
import { PALETTES, buildEventCardSvg, buildHomeCardSvg } from './og/svg'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Every event in `content/events/<year>/<file>.md`, as the card needs it. The
 * path is derived from the file exactly the way @nuxt/content derives the
 * route, so the page and the card agree on the file name without either
 * trusting the `slug` frontmatter (two legacy events have one that differs).
 */
export function readCardEvents(root: string): CardEventSource[] {
  const dir = join(root, 'content', 'events')
  if (!existsSync(dir)) return []

  const events: CardEventSource[] = []
  for (const year of readdirSync(dir).filter(entry => /^\d{4}$/.test(entry)).sort()) {
    const yearDir = join(dir, year)
    if (!statSync(yearDir).isDirectory()) continue

    for (const file of readdirSync(yearDir).filter(entry => entry.endsWith('.md')).sort()) {
      const parsed = parseMarkdownFrontmatter(readFileSync(join(yearDir, file), 'utf8'))
      if (!parsed) continue
      // The frontmatter is the schema's own output (content.config.ts validates
      // it at `nuxt prepare` and `npm run validate:events`), so this cast is the
      // narrowest way to hand it to the card without a second schema.
      events.push({ ...parsed.data, path: `/events/${year}/${file.slice(0, -3)}` } as CardEventSource)
    }
  }
  return events
}

function writePng(file: string, png: Buffer): number {
  mkdirSync(dirname(join(ROOT, file)), { recursive: true })
  writeFileSync(join(ROOT, file), png)
  return png.byteLength
}

/** Deletes the cards of events that no longer deserve one. Only `public/og/*.png`. */
function pruneCards(keep: ReadonlySet<string>): string[] {
  const dir = join(ROOT, CARD_DIR)
  if (!existsSync(dir)) return []

  const removed: string[] = []
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.png') || keep.has(`${CARD_DIR}/${file}`)) continue
    rmSync(join(dir, file), { force: true })
    removed.push(file)
  }
  return removed
}

async function main(): Promise<void> {
  const started = Date.now()
  const now = new Date()
  const cards = readCardEvents(ROOT)
    .map(event => eventCard(event, now))
    .filter((card): card is EventCard => card !== null)

  const renderer = await createCardRenderer(ROOT)
  let bytes = 0

  try {
    for (const [name, palette] of [['light', PALETTES.light], ['dark', PALETTES.dark]] as const) {
      const file = name === 'light' ? HOME_LIGHT_FILE : HOME_DARK_FILE
      const png = renderer.render(buildHomeCardSvg({ palette, faces: renderer.faces }))
      bytes += writePng(file, png)
      // One copy, not a fourth render: the legacy path is the light home card.
      if (name === 'light') bytes += writePng(LEGACY_DEFAULT_FILE, png)
    }

    for (const card of cards) {
      const svg = buildEventCardSvg({ card, palette: PALETTES.light, faces: renderer.faces })
      bytes += writePng(card.file, renderer.render(svg))
    }
  }
  finally {
    renderer.dispose()
  }

  const keep = new Set<string>([HOME_LIGHT_FILE, HOME_DARK_FILE, ...cards.map(card => card.file)])
  const removed = pruneCards(keep)

  const seconds = (Date.now() - started) / 1000
  const kilobytes = Math.round(bytes / 1024)
  console.log(
    `og: ${cards.length} event card(s) + 2 home card(s), ${kilobytes} KB in ${seconds.toFixed(1)}s`
    + (removed.length ? `, ${removed.length} stale card(s) removed` : ''),
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main()
}
