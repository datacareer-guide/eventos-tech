import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parse as parseYaml } from 'yaml'

import {
  CANONICAL_CATEGORIES,
  CATEGORY_ALIASES,
  CATEGORY_LABELS,
  getCategoryLabel,
  normalizeCategory,
} from '../shared/taxonomy'
import {
  eventFrontmatterBaseSchema,
  eventFrontmatterStrictSchema,
} from '../shared/event-schema'

const root = fileURLToPath(new URL('..', import.meta.url))
const eventsDir = join(root, 'content/events/2025')

/** Minimal frontmatter splitter: the four fixtures are flat YAML documents. */
function frontmatter(file: string): Record<string, unknown> {
  const source = readFileSync(file, 'utf8')
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)
  if (!match?.[1]) throw new Error(`no frontmatter in ${file}`)
  return parseYaml(match[1]) as Record<string, unknown>
}

const eventFiles = readdirSync(eventsDir)
  .filter(name => name.endsWith('.md'))
  .sort()

function strictErrors(input: unknown) {
  const parsed = eventFrontmatterStrictSchema.safeParse(input)
  return parsed.success
    ? []
    : parsed.error.issues.map(issue => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
}

describe('taxonomy', () => {
  const yml = parseYaml(readFileSync(join(root, 'content/taxonomy.yml'), 'utf8')) as {
    categories: { slug: string, label: string, aliases?: string[] }[]
  }

  it('content/taxonomy.yml agrees with shared/taxonomy.ts', () => {
    const ymlSlugs = yml.categories.map(entry => entry.slug)
    expect(ymlSlugs.sort()).toEqual([...CANONICAL_CATEGORIES].sort())

    for (const entry of yml.categories) {
      expect(CATEGORY_LABELS[entry.slug as keyof typeof CATEGORY_LABELS]).toBe(entry.label)
    }

    const ymlAliasPairs = yml.categories.flatMap(entry =>
      (entry.aliases ?? []).map(alias => `${alias.toLowerCase()} -> ${entry.slug}`),
    )
    const tsAliasPairs = Object.entries(CATEGORY_ALIASES)
      .map(([alias, slug]) => `${alias.toLowerCase()} -> ${slug}`)
      .sort()

    expect(ymlAliasPairs.sort()).toEqual(tsAliasPairs)
  })

  it('normalizes aliases onto canonical slugs', () => {
    expect(normalizeCategory('IA')).toBe('ai')
    expect(normalizeCategory('Dados')).toBe('data')
    expect(normalizeCategory('dados')).toBe('data')
    expect(normalizeCategory('Kubernetes')).toBe('cloud-native')
    expect(normalizeCategory('cloud')).toBe('cloud-native')
    expect(normalizeCategory('cloud-native')).toBe('cloud-native')
    expect(normalizeCategory('Cloud Native')).toBe('cloud-native')
    expect(normalizeCategory('I.A.')).toBe('ai')
    expect(normalizeCategory('  python  ')).toBe('python')
  })

  it('rejects unknown categories', () => {
    expect(normalizeCategory('blockchain')).toBeNull()
    expect(normalizeCategory('')).toBeNull()
  })

  it('labels canonical slugs in pt-BR', () => {
    expect(getCategoryLabel('ai')).toBe('Inteligência Artificial')
    expect(getCategoryLabel('IA')).toBe('Inteligência Artificial')
    expect(getCategoryLabel('blockchain')).toBe('')
    expect(getCategoryLabel(null)).toBe('')
  })
})

describe('eventFrontmatterBaseSchema', () => {
  it('is a plain object schema so @nuxt/content can convert it to JSON Schema', () => {
    // A top-level effect (superRefine/transform) is what breaks zod-to-json-schema.
    expect(eventFrontmatterBaseSchema._def.typeName).toBe('ZodObject')
    expect(eventFrontmatterStrictSchema._def.typeName).toBe('ZodEffects')
  })

  it('applies the documented defaults', () => {
    const parsed = eventFrontmatterBaseSchema.parse({
      name: 'Evento',
      format: 'online',
      categories: ['web'],
    })
    expect(parsed.status).toBe('confirmed')
    expect(parsed.timezone).toBe('America/Sao_Paulo')
    expect(parsed.allDay).toBe(false)
    expect(parsed.country).toBe('BR')
    expect(parsed.isFree).toBe(false)
    expect(parsed.links).toEqual([])
  })
})

describe('content/events/2025 fixtures', () => {
  it('keeps the four curated fixtures after the backfill', () => {
    // 2025 also holds the events backfilled from the aggregators, so the four
    // hand-migrated files are asserted by presence, not by being the whole list.
    expect(eventFiles).toEqual(expect.arrayContaining([
      'kcd_rio_de_janeiro.md',
      'python_brasil_2025.md',
      'tdc_florianopolis.md',
      'tdc_summit_sp.md',
    ]))
    expect(eventFiles.length).toBeGreaterThanOrEqual(4)
  })

  it('validates every event file against the strict schema', () => {
    const failures: string[] = []
    for (const name of eventFiles) {
      const errors = strictErrors(frontmatter(join(eventsDir, name)))
      for (const error of errors) failures.push(`${name} -> ${error}`)
    }
    expect(failures).toEqual([])
  })

  it('carries no TBD sentinel in any fixture', () => {
    for (const name of eventFiles) {
      const source = readFileSync(join(eventsDir, name), 'utf8')
      expect(source).not.toMatch(/\bTBD\b/)
    }
  })

  it('keeps a verified banner on one fixture and a null image on another', () => {
    const florianopolis = frontmatter(join(eventsDir, 'tdc_florianopolis.md'))
    // The banner is mirrored into the repo now, with the organiser URL kept.
    expect(florianopolis.image?.src).toMatch(/^\/img\/events\/[a-f0-9]+\.(jpg|png|webp)$/)
    expect(florianopolis.image?.origin).toMatch(/^https:\/\/cdn\.thedevconf\.com\.br\/.+\.jpg$/)
    expect(florianopolis.categories).toEqual(['ai', 'data'])

    // Python Brasil publishes a white wordmark on transparency, unusable on a
    // light card, so the fixture keeps image: null as the null case.
    const pythonBrasil = frontmatter(join(eventsDir, 'python_brasil_2025.md'))
    expect(pythonBrasil.image).toBeNull()

    const kcd = frontmatter(join(eventsDir, 'kcd_rio_de_janeiro.md'))
    expect(kcd.categories).toEqual(['cloud-native', 'devops'])
  })

  it('models prices as numbers instead of preformatted strings', () => {
    const summit = frontmatter(join(eventsDir, 'tdc_summit_sp.md')) as {
      tickets: { price: { from: number, currency: string } }
      verifiedAt: string
    }
    expect(summit.tickets.price).toEqual({ from: 445, currency: 'BRL' })
    expect(summit.verifiedAt).toBe('2025-12-01')
  })
})

describe('eventFrontmatterStrictSchema edge cases', () => {
  const base = {
    name: 'Evento de teste',
    format: 'in-person',
    city: 'São Paulo',
    categories: ['web'],
  } as const

  it('accepts a tbd event without dates', () => {
    expect(strictErrors({ ...base, status: 'tbd' })).toEqual([])
  })

  it('accepts an online event without a city', () => {
    expect(strictErrors({
      name: 'Evento online',
      format: 'online',
      categories: ['web'],
      status: 'confirmed',
      startDate: '2026-03-01T09:00:00-03:00',
    })).toEqual([])
  })

  it('rejects a confirmed event without startDate', () => {
    const errors = strictErrors({ ...base, status: 'confirmed' })
    expect(errors.some(error => error.includes('needs a startDate'))).toBe(true)
  })

  it('rejects a non-online event without city', () => {
    const errors = strictErrors({
      name: 'Evento presencial',
      format: 'in-person',
      categories: ['web'],
      status: 'confirmed',
      startDate: '2026-03-01T09:00:00-03:00',
    })
    expect(errors.some(error => error.startsWith('city:'))).toBe(true)
  })

  it('rejects endDate before startDate', () => {
    const errors = strictErrors({
      ...base,
      status: 'confirmed',
      startDate: '2026-03-05T09:00:00-03:00',
      endDate: '2026-03-01T09:00:00-03:00',
    })
    expect(errors.some(error => error.startsWith('endDate:'))).toBe(true)
  })

  it('rejects TBD sentinels anywhere in the tree', () => {
    const errors = strictErrors({
      ...base,
      status: 'tbd',
      venue: 'TBD',
      tickets: { url: 'https://example.com', couponCodes: ['TBD'] },
    })
    expect(errors.filter(error => error.includes('"TBD" is not a value'))).toHaveLength(2)
  })

  it('rejects a non-http link URL', () => {
    const errors = strictErrors({
      ...base,
      status: 'tbd',
      links: [{ title: 'Site', url: 'TBD' }],
    })
    expect(errors.some(error => error.startsWith('links.0.url:'))).toBe(true)
  })

  it('accepts image: null and a /img/... source', () => {
    expect(strictErrors({ ...base, status: 'tbd', image: null })).toEqual([])
    expect(strictErrors({
      ...base,
      status: 'tbd',
      image: { src: '/img/evento.png', alt: 'Cartaz' },
    })).toEqual([])
  })

  it('keeps the remote URL of a mirrored banner in image.origin', () => {
    const source = 'https://res.cloudinary.com/demo/image/upload/v1/banner.png'
    expect(strictErrors({
      ...base,
      status: 'tbd',
      image: { src: '/img/events/0123456789ab.png', origin: source },
    })).toEqual([])
    expect(strictErrors({
      ...base,
      status: 'tbd',
      image: { src: '/img/events/0123456789ab.png', origin: 'TBD' },
    })).not.toEqual([])
  })

  it('rejects an unknown category', () => {
    const errors = strictErrors({ ...base, status: 'tbd', categories: ['blockchain'] })
    expect(errors.some(error => error.startsWith('categories.0:'))).toBe(true)
  })

  it('rejects an empty category list', () => {
    const errors = strictErrors({ ...base, status: 'tbd', categories: [] })
    expect(errors.some(error => error.startsWith('categories:'))).toBe(true)
  })

  it('rejects datetimes without a timezone offset', () => {
    const errors = strictErrors({
      ...base,
      status: 'confirmed',
      startDate: '2026-03-01T09:00:00',
    })
    expect(errors.some(error => error.startsWith('startDate:'))).toBe(true)
  })
})

describe('eventFrontmatterStrictSchema: an edition cannot run for a year', () => {
  const base = {
    name: 'Evento de teste',
    format: 'in-person',
    city: 'São Paulo',
    categories: ['web'],
  } as const

  it('refuses an endDate more than thirty days after the start', () => {
    const errors = strictErrors({
      ...base,
      startDate: '2025-06-14T15:44:36-03:00',
      endDate: '2026-03-14T15:44:39-03:00',
    })
    expect(errors.some(error => error.startsWith('endDate:') && error.includes('source error'))).toBe(true)
  })

  it('accepts the longest real edition in the corpus', () => {
    expect(strictErrors({ ...base, startDate: '2024-03-07', endDate: '2024-03-27' })).toEqual([])
  })
})
