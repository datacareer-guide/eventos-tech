/**
 * Categorisation pass tests. The corpus is a throwaway directory, so nothing
 * here reads or writes `content/events/`: the suite asserts the two rules the
 * `--write` run depends on — inference really maps the corpus vocabulary onto the
 * canonical taxonomy, and only an event classified as `community` alone is ever
 * touched, with its body byte for byte.
 */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

import { eventFrontmatterStrictSchema } from '../shared/event-schema'
import { getCategoryLabel } from '../shared/taxonomy'
import {
  applyCategorization,
  formatPlan,
  inferEventCategories,
  planCategorization,
  reclassify,
} from '../scripts/categorize-events'
import { parseMarkdownFrontmatter } from '../scripts/events-validate'
import { EVENTS_DIR } from '../scripts/ingest/normalize'

const roots: string[] = []
afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

function tempRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'categorize-events-'))
  roots.push(root)
  return root
}

/** A file in the shape the ingest writes: canonical order, generated body. */
function eventSource(options: {
  name: string
  slug: string
  categories: string[]
  prose?: string
  provider?: string
  venue?: string
  city?: string
  link?: string
  tags?: string[]
}): string {
  const categories = options.categories.map(category => `  - ${category}`).join('\n')
  const prose = options.prose ?? `Texto escrito pela curadoria a partir de ${options.provider ?? 'agenda-tech-brasil'}, conferido em 2 de dezembro de 2026.`
  const tags = options.tags ? `tags:\n${options.tags.map(tag => `  - ${tag}`).join('\n')}\n` : ''

  return `---
name: ${options.name}
slug: ${options.slug}
status: confirmed
startDate: "2026-05-10"
endDate: null
timezone: America/Sao_Paulo
allDay: true
format: in-person
city: ${options.city ?? 'Florianópolis'}
state: SC
country: BR
venue: ${options.venue ?? 'null'}
isFree: true
price: null
links:
  - title: Página do evento
    url: ${options.link ?? `https://example.com/${options.slug}`}
tickets: null
c4p: null
categories:
${categories}
image: null
${tags}sources:
  - provider: ${options.provider ?? 'agenda-tech-brasil'}
    url: https://example.com/db.json
    fetchedAt: "2026-12-02T06:00:00.000Z"
verifiedAt: "2026-12-02"
---

${options.name} acontece em 10 de maio de 2026, em Florianópolis, SC. O formato é presencial.

A curadoria classifica o evento nas trilhas de Comunidade.

Datas, local e inscrições são confirmados apenas na página oficial do evento.

${prose}
`
}

function writeEvent(root: string, file: string, source: string): string {
  const path = join(root, EVENTS_DIR, '2026', file)
  mkdirSync(join(root, EVENTS_DIR, '2026'), { recursive: true })
  writeFileSync(path, source, 'utf8')
  return path
}

describe('taxonomia', () => {
  it('mapeia o vocabulário do corpus para as categorias canônicas', () => {
    expect(inferEventCategories('Python Floripa 2026', '').categories).toEqual(['python'])
    expect(inferEventCategories('KCD São Paulo - Kubernetes Day', '').categories).toEqual(['cloud-native'])
    expect(inferEventCategories('IA Summit Brasil', '').categories).toEqual(['ai'])

    expect(getCategoryLabel('python')).toBe('Python')
    expect(getCategoryLabel('cloud-native')).toBe('Cloud Native')
    expect(getCategoryLabel('ai')).toBe('Inteligência Artificial')
  })

  it('não classifica por substring: "Cloudwalk" não é cloud native', () => {
    expect(inferEventCategories('Golang SP na Cloudwalk', '').categories).toEqual(['backend'])
    expect(inferEventCategories('Campus Party Brasil 2022', '').categories).toEqual([])
  })
})

describe('inferência', () => {
  it('trata uma palavra forte como classificação, não como palpite', () => {
    const python = inferEventCategories('Python Floripa 2026', '')
    expect(python.categories).toEqual(['python'])
    expect(python.guessed).toBe(false)
    expect(python.matches[0]).toMatchObject({ keyword: 'python', strength: 'strong', where: 'name' })
  })

  it('marca como palpite a inferência que depende de uma única palavra genérica', () => {
    const cloud = inferEventCategories('Cloud Summit Cerrado', '')
    expect(cloud.categories).toEqual(['cloud-native'])
    expect(cloud.guessed).toBe(true)
  })

  it('marca como palpite a evidência que só o corpo carrega', () => {
    const body = 'Roda de conversa mensal sobre kubernetes em produção.\n'
    const inference = inferEventCategories('Encontro Mensal', body)
    expect(inference.categories).toEqual(['cloud-native'])
    expect(inference.guessed).toBe(true)
    expect(inference.matches[0]).toMatchObject({ where: 'body' })
  })

  it('ignora o provedor citado no rodapé: "devopsdays.org" não é DevOps', () => {
    const body =
      'Texto escrito pela curadoria a partir de devopsdays.org, conferido em 2 de dezembro de 2026.\n'
    expect(inferEventCategories('Encontro Mensal', body).categories).toEqual([])
  })

  it('ignora a frase do template com "data ainda não anunciada"', () => {
    const body =
      'Encontro Mensal acontece em data ainda não anunciada. O formato é online.\n'
    expect(inferEventCategories('Encontro Mensal', body).categories).toEqual([])
  })
})

describe('sinais além do nome', () => {
  it('trata tags declaradas como classificação, não como palpite', () => {
    const inference = inferEventCategories('Encontro Mensal', '', { tags: ['Kubernetes', 'Containers'] })
    expect(inference.categories).toEqual(['cloud-native'])
    expect(inference.guessed).toBe(false)
    expect(inference.matches[0]).toMatchObject({ where: 'tags', keyword: 'kubernetes' })
  })

  it('lê o host do link oficial como evidência fraca', () => {
    const inference = inferEventCategories('Encontro Anual 2025', '', {
      links: ['https://devopsdays.org/events/2025-floripa'],
    })
    expect(inference.categories).toEqual(['devops'])
    expect(inference.guessed).toBe(true)
    expect(inference.matches[0]).toMatchObject({ where: 'host', keyword: 'devopsdays.org' })
  })

  it('não força categoria a partir de um host que não é uma categoria', () => {
    // GDG is a community, not a track: the host must stay silent.
    expect(inferEventCategories('DevFest Cerrado 2024', '', { links: ['https://gdg.community.dev/events/x'] }).categories).toEqual([])
    expect(inferEventCategories('Encontro Anual', '', { links: ['https://thedevconf.com/x'] }).categories).toEqual([])
  })

  it('lê o slug do grupo de usuário no caminho do link', () => {
    const inference = inferEventCategories('Dojo de Código', '', {
      links: ['https://www.meetup.com/grupy-sp/events/304714676/'],
    })
    expect(inference.categories).toEqual(['python'])
    expect(inference.guessed).toBe(true)
    expect(inference.matches[0]).toMatchObject({ where: 'path', keyword: 'grupy' })
  })

  it('deixa a fonte agregadora em silêncio: o JSON de origem não tem trilha', () => {
    const inference = inferEventCategories('Encontro Anual', '', {
      sources: ['https://raw.githubusercontent.com/agenda-tech-brasil/agenda-tech-brasil/main/src/db/database.json'],
    })
    expect(inference.categories).toEqual([])
  })
})

describe('vocabulário de marca', () => {
  it('classifica pelo nome o que a tabela antiga recusava por limite de palavra', () => {
    expect(inferEventCategories('DevOpsDays Aracaju 2024', '').categories).toEqual(['devops'])
    expect(inferEventCategories('BSides Brasília 2025', '').categories).toEqual(['security'])
    expect(inferEventCategories('PHPeste 2024', '').categories).toEqual(['backend'])
    expect(inferEventCategories('PGConf Brasil 2025', '').categories).toEqual(['data'])
    expect(inferEventCategories('FrontIn Sampa + Code In The Dark', '').categories).toEqual(['frontend'])
    expect(inferEventCategories('Meetup arquiteturas escaláveis', '').categories).toEqual(['architecture'])
  })

  it('mantém em community o que não carrega trilha, mesmo com marca forte no nome', () => {
    // "Café Quântico" is a quirky name: quantum computing is not a canonical track.
    expect(inferEventCategories('Café Quântico: Introdução às Tecnologias Quânticas', '').categories).toEqual([])
    expect(inferEventCategories('TDC Summit São Paulo (2026)', '').categories).toEqual([])
    expect(inferEventCategories('Campus Party Brasil 2022', '').categories).toEqual([])
    expect(inferEventCategories('Agile Trends Nordeste (2026)', '').categories).toEqual([])
    // "Growth hacking" is marketing, and the veto table still cancels it.
    expect(inferEventCategories('Growth Hacking e Destaque para a sua Startup', '').categories).toEqual([])
  })
})

describe('cidade e local nunca classificam', () => {
  it('ignora um local que parece uma palavra-chave', () => {
    const root = tempRoot()
    const source = eventSource({
      name: 'Café Quântico',
      slug: 'cafe-quantico',
      categories: ['community'],
      venue: 'Instituto Python',
      city: 'Dados Gerais',
    })
    writeEvent(root, 'cafe-quantico.md', source)

    const plan = planCategorization(root)
    expect(plan.changed).toEqual([])
    expect(plan.kept.map(event => event.name)).toEqual(['Café Quântico'])
  })
})

describe('só community é substituído', () => {
  it('substitui community pela inferência', () => {
    const inference = inferEventCategories('Python Floripa 2026', '')
    expect(reclassify(['community'], inference)).toEqual(['python'])
  })

  it('mantém community quando nada foi inferido', () => {
    const inference = inferEventCategories('Campus Party Brasil 2022', '')
    expect(reclassify(['community'], inference)).toEqual(['community'])
  })

  it('nunca descarta uma categoria que já existe', () => {
    const inference = inferEventCategories('Python Floripa 2026', '')
    expect(reclassify(['ai'], inference)).toEqual(['ai'])
    expect(reclassify(['community', 'devops'], inference)).toEqual(['community', 'devops'])
  })
})

describe('plano e escrita', () => {
  it('reescreve a categoria e preserva o corpo byte a byte', () => {
    const root = tempRoot()
    const source = eventSource({ name: 'Python Floripa 2026', slug: 'python-floripa-2026', categories: ['community'] })
    const path = writeEvent(root, 'python-floripa-2026.md', source)
    const before = parseMarkdownFrontmatter(source)
    expect(before).not.toBeNull()

    const plan = planCategorization(root)
    expect(plan.candidates).toBe(1)
    expect(plan.changed).toHaveLength(1)
    expect(plan.changed[0]?.to).toEqual(['python'])

    expect(plan.changed[0]?.markdown).not.toBe(source)
    applyCategorization(plan)

    const after = readFileSync(path, 'utf8')
    const parsed = parseMarkdownFrontmatter(after)
    expect(parsed).not.toBeNull()
    expect(parsed?.data.categories).toEqual(['python'])
    // The body the parser sees is unchanged, which is what "byte for byte" means here.
    expect(parsed?.body).toBe(before?.body)
    expect(after).not.toContain('- community')
  })

  it('grava o frontmatter na ordem canônica', () => {
    const root = tempRoot()
    const source = eventSource({ name: 'Python Floripa 2026', slug: 'python-floripa-2026', categories: ['community'] })
    writeEvent(root, 'python-floripa-2026.md', source)

    applyCategorization(planCategorization(root))

    const after = readFileSync(join(root, EVENTS_DIR, '2026', 'python-floripa-2026.md'), 'utf8')
    const keys = ['name:', 'slug:', 'status:', 'startDate:', 'format:', 'categories:', 'image:', 'sources:', 'verifiedAt:']
    const positions = keys.map(key => after.indexOf(`\n${key}`))
    expect(positions.every(position => position > 0)).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)

    const strict = eventFrontmatterStrictSchema.safeParse(parseMarkdownFrontmatter(after)?.data)
    expect(strict.success).toBe(true)
  })

  it('deixa intacto todo evento que não seja exatamente community', () => {
    const root = tempRoot()
    const curated = eventSource({ name: 'Python Floripa 2026', slug: 'curated', categories: ['ai'] })
    const mixed = eventSource({ name: 'Python Floripa 2026', slug: 'mixed', categories: ['community', 'devops'] })
    writeEvent(root, 'curated.md', curated)
    writeEvent(root, 'mixed.md', mixed)

    const plan = planCategorization(root)
    expect(plan.files).toBe(2)
    expect(plan.candidates).toBe(0)
    expect(plan.changed).toEqual([])

    applyCategorization(plan)
    expect(readFileSync(join(root, EVENTS_DIR, '2026', 'curated.md'), 'utf8')).toBe(curated)
    expect(readFileSync(join(root, EVENTS_DIR, '2026', 'mixed.md'), 'utf8')).toBe(mixed)
  })

  it('mantém o arquivo em community quando o nome não diz nada', () => {
    const root = tempRoot()
    const source = eventSource({ name: 'Campus Party Brasil 2022', slug: 'campus-party-brasil-2022', categories: ['community'] })
    writeEvent(root, 'campus-party-brasil-2022.md', source)

    const plan = planCategorization(root)
    expect(plan.changed).toEqual([])
    expect(plan.kept.map(event => event.name)).toEqual(['Campus Party Brasil 2022'])
    expect(formatPlan(plan)).toContain('mantidas em \'community\': 1')
  })

  it('escreve só os eventos que mudam', () => {
    const root = tempRoot()
    const changed = eventSource({ name: 'Python Floripa 2026', slug: 'python-floripa', categories: ['community'] })
    const kept = eventSource({ name: 'Campus Party Brasil 2022', slug: 'campus-party', categories: ['community'] })
    writeEvent(root, 'python-floripa.md', changed)
    writeEvent(root, 'campus-party.md', kept)

    const result = applyCategorization(planCategorization(root))
    expect(result.written).toEqual([`${EVENTS_DIR}/2026/python-floripa.md`])
    expect(readFileSync(join(root, EVENTS_DIR, '2026', 'campus-party.md'), 'utf8')).toBe(kept)
  })

  it('não grava a proposta de baixa confiança sem --guessed', () => {
    const root = tempRoot()
    const source = eventSource({
      name: 'Encontro Anual 2026',
      slug: 'encontro-anual',
      categories: ['community'],
      link: 'https://devopsdays.org/events/2026-floripa',
    })
    const path = writeEvent(root, 'encontro-anual.md', source)

    const plan = planCategorization(root)
    expect(plan.changed).toHaveLength(1)
    expect(plan.changed[0]?.inference.guessed).toBe(true)
    expect(plan.changed[0]?.to).toEqual(['devops'])

    expect(applyCategorization(plan).written).toEqual([])
    expect(readFileSync(path, 'utf8')).toBe(source)

    expect(applyCategorization(plan, { includeGuessed: true }).written).toHaveLength(1)
    expect(parseMarkdownFrontmatter(readFileSync(path, 'utf8'))?.data.categories).toEqual(['devops'])
  })

  it('recusa reescrever um arquivo com tags, em vez de perder o campo', () => {
    const root = tempRoot()
    const source = eventSource({
      name: 'Encontro Mensal',
      slug: 'encontro-mensal',
      categories: ['community'],
      tags: ['Kubernetes'],
    })
    writeEvent(root, 'encontro-mensal.md', source)

    const plan = planCategorization(root)
    // The tag classifies, but `renderEventFile` has no `tags` field: refusing is
    // the only option that neither drops the tag nor skips the schema.
    expect(plan.changed).toEqual([])
    expect(plan.rejected.map(event => event.reason)).toEqual(['perderia campo(s): tags'])
  })
})
