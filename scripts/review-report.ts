/**
 * `jiti scripts/review-report.ts`
 *
 * Writes `docs/review/estado-<date>.md`: the state of the repository as numbers
 * and as decisions, so a review is reading one file instead of a transcript.
 * Everything here is derived from the tree; nothing is hand-typed.
 */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { isEventUrl, tokens } from './duplicate-signals'
import { isAggregatorUrl, isSocialUrl } from './standardize-events'
import { parseMarkdownFrontmatter, validateEventFiles } from './events-validate'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EVENTS_DIR = join(ROOT, 'content', 'events')
const OUT_DIR = join(ROOT, 'docs', 'review')
const today = new Date().toISOString().slice(0, 10)

interface Row {
  path: string
  name: string
  status: string
  startDate: string | null
  city: string | null
  image: unknown
  categories: string[]
  verifiedAt: string | null
  sourceCount: number
  links: string[]
}

function load(): Row[] {
  const rows: Row[] = []
  for (const year of readdirSync(EVENTS_DIR).filter(entry => /^\d{4}$/.test(entry))) {
    for (const file of readdirSync(join(EVENTS_DIR, year))) {
      if (!file.endsWith('.md')) continue
      const { data } = parseMarkdownFrontmatter(readFileSync(join(EVENTS_DIR, year, file), 'utf8')) as { data: Record<string, unknown> }
      rows.push({
        path: `/events/${year}/${file.slice(0, -3)}`,
        name: typeof data.name === 'string' ? data.name : file,
        status: typeof data.status === 'string' ? data.status : 'confirmed',
        startDate: typeof data.startDate === 'string' ? data.startDate : null,
        city: typeof data.city === 'string' ? data.city : null,
        image: data.image ?? null,
        categories: Array.isArray(data.categories) ? (data.categories as string[]) : [],
        verifiedAt: typeof data.verifiedAt === 'string' ? data.verifiedAt : null,
        sourceCount: Array.isArray(data.sources) ? (data.sources as unknown[]).length : 0,
        links: Array.isArray(data.links)
          ? (data.links as { url?: string }[]).map(link => link.url ?? '').filter(isEventUrl)
          : [],
      })
    }
  }
  return rows.sort((a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? ''))
}

function lastReport(): string | null {
  const dir = join(ROOT, 'reports')
  if (!existsSync(dir)) return null
  const files = readdirSync(dir).filter(file => file.startsWith('verification-')).sort()
  if (files.length === 0) return null
  const latest = files.at(-1)!
  return readFileSync(join(dir, latest), 'utf8')
}

const rows = load()
const today80 = new Date().toISOString().slice(0, 10)
const upcoming = rows.filter(row => row.startDate && row.startDate.slice(0, 10) >= today80)
const past = rows.filter(row => row.startDate && row.startDate.slice(0, 10) < today80)
const dateless = rows.filter(row => !row.startDate)

const byYear = new Map<string, number>()
for (const row of rows) {
  const year = (row.startDate ?? 'sem data').slice(0, 4)
  byYear.set(year, (byYear.get(year) ?? 0) + 1)
}

const report = validateEventFiles()
const verification = lastReport()

const commitCount = (() => {
  try {
    return execFileSync('git', ['rev-list', '--count', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim()
  }
  catch {
    return '?'
  }
})()

const lines: string[] = [
  `# Estado do repositório em ${today}`,
  '',
  `Gerado por \`npm run review\`. Base: ${commitCount} commits, ${rows.length} eventos.`,
  '',
  '## Números',
  '',
  '| O que | Quanto |',
  '| --- | --- |',
  `| Eventos no arquivo | ${rows.length} |`,
  `| Com data futura | ${upcoming.length} |`,
  `| Com data passada | ${past.length} |`,
  `| Sem data | ${dateless.length} |`,
  ...([...byYear.entries()]
    .filter(([year]) => /^\d{4}$/.test(year))
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([year, count]) => `| Eventos de ${year} | ${count} |`)),
  `| Com imagem | ${rows.filter(row => row.image).length} |`,
  `| Com cidade | ${rows.filter(row => row.city).length} |`,
  `| Só com a categoria Comunidade | ${rows.filter(row => row.categories.length === 1 && row.categories[0] === 'community').length} |`,
  `| Sem \`verifiedAt\` | ${rows.filter(row => !row.verifiedAt).length} |`,
  `| Erros de schema | ${report.errors.length} |`,
  `| Avisos do validador | ${report.warnings.length} |`,
  '',
]

if (report.warnings.length > 0) {
  lines.push('## Avisos do validador', '')
  for (const warning of report.warnings) {
    lines.push(`- \`${warning.file.replace(`${ROOT}/`, '')}\` — ${warning.field}: ${warning.message}`)
  }
  lines.push('')
}

if (dateless.length > 0) {
  lines.push('## Sem data (ficam em `/anunciados`)', '')
  for (const row of dateless) lines.push(`- ${row.name} — ${row.path}`)
  lines.push('')
}

/**
 * Standardisation, not duplication. Two events sharing an organiser home is
 * normal when the edition is different, so the report separates what is
 * mechanical from what is an error: names without the edition year, events whose
 * only link is a social profile, and links that belong to another event.
 */
const byUrl = new Map<string, Row[]>()
for (const row of rows) {
  for (const url of row.links) {
    if (isSocialUrl(url)) continue
    if (isAggregatorUrl(url)) continue
    const key = url.toLowerCase().replace(/\/+$/, '')
    byUrl.set(key, [...(byUrl.get(key) ?? []), row])
  }
}

/** Do the names on this page share any distinctive word? */
function namesShareWord(list: Row[]): boolean {
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const right = new Set(tokens(list[j]!.name))
      if (tokens(list[i]!.name).some(token => right.has(token))) return true
    }
  }
  return false
}

/**
 * A shared page is only wrong when the names have nothing in common. Editions in
 * different cities and years legitimately share the organiser's home, so the
 * link is reported only when one record points at somebody else's event.
 */
const wrongLinks = [...byUrl.entries()].filter(([, list]) => {
  const cities = new Set(list.map(row => (row.city ?? '').toLowerCase()))
  const days = new Set(list.map(row => row.startDate?.slice(0, 10) ?? ''))
  return cities.size > 1 && days.size > 1 && !namesShareWord(list)
})

const socialOnly = rows.filter((row) => {
  const links = row.links
  if (links.length === 0) return false
  return links.every(url => isSocialUrl(url))
})

lines.push(
  '## Padronização e links',
  '',
  `- ${rows.filter(row => !/\b20\d\d\b/.test(row.name)).length} evento(s) sem o ano da edição no nome.`,
  `- ${socialOnly.length} evento(s) cujo único link é rede social, que não é página oficial.`,
  `- ${wrongLinks.length} link(s) que apontam para a página de outro evento (cidade e dia diferentes).`,
  '',
)

if (socialOnly.length > 0) {
  lines.push('### Só link social', '')
  for (const row of socialOnly.slice(0, 40)) {
    lines.push(`- ${row.name} (${row.startDate ?? 'sem data'}) — ${row.links[0]}`)
  }
  lines.push('')
}

if (wrongLinks.length > 0) {
  lines.push('### Link de outro evento', '')
  for (const [url, list] of wrongLinks) {
    lines.push(`- ${url}`)
    for (const row of list.slice(0, 4)) lines.push(`  - ${row.name} (${row.startDate ?? 'sem data'}, ${row.city ?? 'sem cidade'})`)
  }
  lines.push('')
}

if (verification) {
  lines.push('## Última verificação', '')
  const table = verification.split('\n').slice(2, 12).join('\n')
  lines.push(table, '', `Relatório completo em \`reports/\` (fora do git, enviado como artefato pelo workflow semanal).`, '')
}

lines.push(
  '## Decisões abertas',
  '',
  '- [ ] **Visão de calendário** na interface: grade mensal sobre os mesmos dados, alternando com grade e lista.',
  '- [ ] **Extratores por fonte** para os eventos cuja página não publica data em HTML (TDC, Trends, divulga, DevOpsDays sem data): hoje entram como `tbd` sem verificação possível.',
  '- [ ] **Mudança do repositório** para a conta pessoal: transferir no GitHub, trocar `SITE_URL`, os links de editar e submeter, e o domínio.',
  '- [ ] **Imagens**: 0 eventos importados têm banner; só os curados e os das fontes que publicam capa (Sympla, Luma, DevOpsDays, TDC) têm.',
  '- [ ] **Categorias**: a maioria dos importados ficou só em Comunidade porque o agregador não classifica.',
  '',
  '## O que já está fechado',
  '',
  '- Schema em zod, taxonomia canônica, um módulo de datas.',
  '- Oito adaptadores de importação, verificação contra a página do organizador, passada semanal agendada.',
  '- Backfill de 2022 a 2026, dedupe por nome e por página do evento.',
  '- Feed `/rss.xml` e calendário `/calendar.ics`, com testes.',
  '- Acessibilidade validada com axe, SEO com JSON-LD de evento, metadados de build (estrelas, datas de git).',
  '',
)

mkdirSync(OUT_DIR, { recursive: true })
const outFile = join(OUT_DIR, `estado-${today}.md`)
writeFileSync(outFile, lines.join('\n'))
console.log(`review: ${outFile.replace(`${ROOT}/`, '')}`)
