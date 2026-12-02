/**
 * `jiti scripts/categorize-events.ts [--write] [--all]`
 *
 * 648 of 899 events carry `community` alone, because the aggregators they came
 * from publish no taxonomy: `resolveCategories` falls back to `community` when
 * the provider wrote nothing down. This pass reads what the event itself says
 * and proposes the classification the aggregator never gave.
 *
 * Evidence is the event name first, the body second. The body is scrubbed of the
 * sentences `renderBody` generated before inference (see `stripScaffold`): they
 * restate frontmatter, and a provider named "devopsdays.org" would turn every
 * one of its events into DevOps without the event saying a word about
 * operations.
 *
 * The rules that keep this safe:
 *
 * 1. Only a file whose categories are exactly `['community']` is a candidate, so
 *    a curated classification is never overwritten, trimmed or reordered.
 * 2. `community` survives whenever nothing is inferred: a generic name keeps the
 *    fallback instead of receiving a guess.
 * 3. The file is rewritten through `renderEventFile` (canonical frontmatter
 *    order), and the write is refused unless re-parsing gives back the same body
 *    bytes and loses no frontmatter field.
 * 4. Inference that rests on one generic word, or on the body alone, is reported
 *    as guesswork instead of being presented as a classification.
 *
 * The keyword table mirrors `CATEGORY_KEYWORDS` in `scripts/ingest/normalize.ts`
 * and widens it with the provider vocabularies seen in the corpus (PHP, Go,
 * HashiCorp, Postgres, roadsec). It lives here, not there, because the ingest
 * table answers a different question — "what does this candidate declare?" —
 * and carries no confidence, which is the point of this pass.
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { EventFrontmatter } from '../shared/event-schema'
import { eventFrontmatterStrictSchema } from '../shared/event-schema'
import { CANONICAL_CATEGORIES, getCategoryLabel, type CanonicalCategory } from '../shared/taxonomy'
import { parseMarkdownFrontmatter } from './events-validate'
import { EVENTS_DIR, renderEventFile, TEMPLATE_FILE } from './ingest/normalize'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SHOW_LIMIT = 80
const FALLBACK: CanonicalCategory = 'community'

type Strength = 'strong' | 'weak'
type Where = 'name' | 'body'

interface CategoryRule {
  category: CanonicalCategory
  /** Says enough on its own: a name carrying one of these is classified. */
  strong: readonly string[]
  /** Broad domain words, shared by several categories. Marked as guesswork alone. */
  weak: readonly string[]
}

/** Keywords are written folded (lowercase, no accents); `foldText` matches them. */
const RULES: readonly CategoryRule[] = [
  {
    category: 'ai',
    strong: [
      'inteligencia artificial',
      'machine learning',
      'deep learning',
      'ia generativa',
      'generative ai',
      'llm',
      'llms',
      'genai',
      'gen ai',
      'chatgpt',
      'openai',
      'copilot',
      'agentes de ia',
    ],
    weak: ['ia', 'ai', 'ml'],
  },
  {
    category: 'data',
    strong: [
      'dados',
      'data science',
      'big data',
      'engenharia de dados',
      'dataops',
      'analytics',
      'business intelligence',
      'banco de dados',
      'postgres',
      'postgresql',
      'mysql',
      'sql server',
      'sql',
      'nosql',
      'kafka',
      'spark',
      'airflow',
      'dbt',
      'databricks',
      'elasticsearch',
      'etl',
    ],
    weak: ['data'],
  },
  {
    category: 'cloud-native',
    strong: [
      'kubernetes',
      'k8s',
      'kube',
      'cncf',
      'kcd',
      'cloud native',
      'cloudnative',
      'docker',
      'containers',
      'service mesh',
      'istio',
      'helm',
      'openshift',
      'aws',
      'amazon web services',
      'azure',
      'google cloud',
      'gcp',
      'serverless',
      'sem servidor',
      'lambda',
    ],
    weak: ['cloud'],
  },
  {
    category: 'devops',
    strong: [
      'devops',
      'dev ops',
      'sre',
      'site reliability',
      'observabilidade',
      'observability',
      'gitops',
      'platform engineering',
      'terraform',
      'ansible',
      'ci/cd',
      'github actions',
      'gitlab ci',
      'feature flag',
      'feature flags',
      'jenkins',
      'hashicorp',
      'hashitalks',
      'hashi talks',
    ],
    weak: ['infraestrutura', 'infra', 'plataforma'],
  },
  {
    category: 'python',
    strong: ['python', 'pyhon', 'django', 'flask', 'fastapi', 'pyladies', 'pandas', 'jupyter', 'pytest'],
    weak: ['py'],
  },
  {
    category: 'backend',
    strong: [
      'backend',
      'back-end',
      'back end',
      'php',
      'laravel',
      'ruby',
      'rails',
      'java',
      'spring',
      'golang',
      'elixir',
      'erlang',
      'clojure',
      'dotnet',
      '.net',
    ],
    weak: ['api', 'apis'],
  },
  {
    category: 'frontend',
    strong: [
      'frontend',
      'front-end',
      'front end',
      'front',
      'react',
      'vue',
      'angular',
      'css',
      'svelte',
      'tailwind',
      'html',
    ],
    weak: [],
  },
  {
    category: 'mobile',
    strong: ['mobile', 'android', 'ios', 'flutter', 'react native', 'swift', 'kotlin'],
    // "aplicativos" and "apps" describe every event that ships a screen, and none in particular.
    weak: [],
  },
  {
    category: 'security',
    strong: [
      'seguranca',
      'security',
      'appsec',
      'infosec',
      'ciberseguranca',
      'cybersecurity',
      'owasp',
      'pentest',
      'ctf',
      'roadsec',
      'bhack',
      'hackersec',
      'criptografia',
      'malware',
      'red team',
      'blue team',
      'lgpd',
    ],
    weak: ['hacking', 'hacker'],
  },
  {
    category: 'ux',
    strong: [
      'ux',
      'design system',
      'usabilidade',
      'acessibilidade',
      'a11y',
      'product design',
      'experiencia do usuario',
      'pesquisa com usuarios',
    ],
    // Bare "design" is not evidence: "Integrated Circuits and Systems Design" is hardware.
    weak: ['ui'],
  },
  {
    category: 'architecture',
    strong: [
      'arquitetura',
      'architecture',
      'microsservicos',
      'microservices',
      'system design',
      'ddd',
      'event driven',
    ],
    weak: ['escalavel'],
  },
  {
    category: 'open-source',
    strong: ['open source', 'opensource', 'oss', 'floss', 'hacktoberfest'],
    weak: [],
  },
  {
    category: 'web',
    strong: [
      'javascript',
      'typescript',
      'nodejs',
      'node.js',
      'meteorjs',
      'nextjs',
      'next.js',
      'webdev',
      'web dev',
    ],
    weak: ['web', 'js', 'full stack', 'fullstack', 'full cycle'],
  },
]

/**
 * A keyword whose evidence a phrase in the same text cancels. "Data structures"
 * is a computer-science course, not a data event; "growth hacking" is marketing.
 */
const VETOES: readonly { keyword: string, phrases: readonly string[] }[] = [
  { keyword: 'data', phrases: ['data structure', 'data structures'] },
  { keyword: 'hacking', phrases: ['growth hacking'] },
]

/** Lowercase, accent-free, so one keyword spelling matches "Segurança" and "seguranca". */
function foldText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Whole-word match on folded text. Without the boundaries, "Cloudwalk" would be
 * `cloud-native` and "Javascript" would be `java`: every keyword here is a word,
 * never a substring.
 */
function containsKeyword(haystack: string, keyword: string): boolean {
  const veto = VETOES.find(entry => entry.keyword === keyword)
  if (veto?.phrases.some(phrase => haystack.includes(phrase))) return false
  return new RegExp(`(^|[^a-z0-9])${escapeRegExp(keyword)}(?![a-z0-9])`).test(haystack)
}

export interface CategoryMatch {
  category: CanonicalCategory
  /** The word that carried the evidence, as written in the table. */
  keyword: string
  strength: Strength
  where: Where
}

export interface Inference {
  /** Proposed categories in canonical order. Empty when the text says nothing. */
  categories: CanonicalCategory[]
  matches: CategoryMatch[]
  /** One generic word, or a body that carries the only signal: not a classification. */
  guessed: boolean
}

/**
 * The body with the sentences `renderBody` generated removed, because they
 * restate frontmatter instead of describing the event: the provenance paragraph
 * names the provider ("devopsdays.org" is not a DevOps topic), the category
 * sentence restates the categories under review, and `humanDatePtBr` writes
 * "data ainda não anunciada" for an event with no date — which read literally
 * would classify every announced event as `data`.
 */
export function stripScaffold(body: string): string {
  return body
    .split(/\n{2,}/)
    .filter(paragraph => !/^\s*Texto escrito pela curadoria a partir de/.test(paragraph))
    .join('\n\n')
    .replace(/A curadoria classifica o evento nas trilhas de[^.]*\./g, ' ')
    .replace(/data ainda n[ãa]o anunciada/gi, ' ')
}

function matchCategories(text: string, where: Where): CategoryMatch[] {
  const haystack = foldText(text)
  const found: CategoryMatch[] = []

  for (const rule of RULES) {
    const strong = rule.strong.find(keyword => containsKeyword(haystack, keyword))
    if (strong !== undefined) {
      found.push({ category: rule.category, keyword: strong, strength: 'strong', where })
      continue
    }
    const weak = rule.weak.find(keyword => containsKeyword(haystack, keyword))
    if (weak !== undefined) found.push({ category: rule.category, keyword: weak, strength: 'weak', where })
  }

  return found
}

/** What the event says about itself: name first, body second, `community` never inferred. */
export function inferEventCategories(name: string, body: string): Inference {
  const fromName = matchCategories(name, 'name')
  const named = new Set(fromName.map(match => match.category))
  // A body keyword repeating a category the name already carried adds no signal.
  const fromBody = matchCategories(stripScaffold(body), 'body').filter(
    match => !named.has(match.category),
  )

  const matches = [...fromName, ...fromBody]
  const categories = CANONICAL_CATEGORIES.filter(category =>
    matches.some(match => match.category === category),
  )

  const singleGenericWord = matches.length === 1 && matches[0]?.strength === 'weak'
  const guessed = matches.length > 0 && (fromName.length === 0 || singleGenericWord)

  return { categories, matches, guessed }
}

/**
 * `community` is replaced only by a non-empty inference; everything else about
 * the list is preserved. An event that already has a category is not a candidate
 * at all, which is why this function can be this blunt.
 */
export function reclassify(categories: readonly string[], inference: Inference): CanonicalCategory[] {
  if (categories.length !== 1 || categories[0] !== FALLBACK) return [...categories] as CanonicalCategory[]
  if (inference.categories.length === 0) return [FALLBACK]
  return inference.categories
}

function listEventFiles(dir: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      found.push(...listEventFiles(path))
      continue
    }
    if (!entry.isFile() || !entry.name.endsWith('.md') || entry.name === TEMPLATE_FILE) continue
    found.push(path)
  }
  return found.sort()
}

export interface CategorizeChange {
  /** Repo-relative, `content/events/<year>/<slug>.md`. */
  file: string
  absolutePath: string
  name: string
  from: CanonicalCategory[]
  to: CanonicalCategory[]
  inference: Inference
  /** The exact bytes `--write` puts on disk. */
  markdown: string
}

export interface RejectedEvent {
  file: string
  name: string
  reason: string
}

export interface CategorizePlan {
  root: string
  files: number
  /** Files whose only category is `community`. */
  candidates: number
  changed: CategorizeChange[]
  kept: { file: string, name: string }[]
  rejected: RejectedEvent[]
  /** Changes whose decision came from the body, not the name. */
  bodyEvidence: number
}

function schemaMessage(error: { issues: { path: (string | number)[], message: string }[] }): string {
  return error.issues
    .map(issue => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('; ')
}

/**
 * Reads the corpus and builds every change `--write` would make. Pure: the disk
 * is read, never written, so a dry run and a test share this exact code path.
 */
export function planCategorization(root: string): CategorizePlan {
  const plan: CategorizePlan = {
    root,
    files: 0,
    candidates: 0,
    changed: [],
    kept: [],
    rejected: [],
    bodyEvidence: 0,
  }

  let absoluteFiles: string[]
  try {
    absoluteFiles = listEventFiles(join(root, EVENTS_DIR))
  }
  catch {
    return plan
  }

  for (const absolutePath of absoluteFiles) {
    plan.files += 1
    const file = relative(root, absolutePath).split(sep).join('/')

    let source: string
    try {
      source = readFileSync(absolutePath, 'utf8')
    }
    catch (error) {
      plan.rejected.push({ file, name: '', reason: `ilegível: ${(error as Error).message}` })
      continue
    }

    let parsed: ReturnType<typeof parseMarkdownFrontmatter>
    try {
      parsed = parseMarkdownFrontmatter(source)
    }
    catch (error) {
      plan.rejected.push({ file, name: '', reason: `frontmatter inválido: ${(error as Error).message}` })
      continue
    }
    if (!parsed) {
      plan.rejected.push({ file, name: '', reason: 'sem bloco de frontmatter' })
      continue
    }

    const { data, body } = parsed
    const name = typeof data.name === 'string' && data.name.trim() ? data.name : file
    const current = Array.isArray(data.categories) ? data.categories.map(String) : []
    if (current.length !== 1 || current[0] !== FALLBACK) continue
    plan.candidates += 1

    const inference = inferEventCategories(name, body)
    if (inference.matches.some(match => match.where === 'body')) plan.bodyEvidence += 1

    const to = reclassify(current, inference)
    if (to.length === 1 && to[0] === FALLBACK) {
      plan.kept.push({ file, name })
      continue
    }

    const validated = eventFrontmatterStrictSchema.safeParse({ ...data, categories: to })
    if (!validated.success) {
      plan.rejected.push({ file, name, reason: schemaMessage(validated.error) })
      continue
    }

    const frontmatter = validated.data as EventFrontmatter
    // `renderEventFile` trims the body's own leading newline and emits the blank
    // line after the fence, so the body goes in as read.
    const markdown = renderEventFile(frontmatter, body)
    const reread = parseMarkdownFrontmatter(markdown)
    if (!reread) {
      plan.rejected.push({ file, name, reason: 'reescrita não pôde ser relida' })
      continue
    }
    // The blank line after the fence is spacing, not prose: compare the text
    // itself, so a hand-written file without it is not refused for that reason.
    const prose = (value: string) => value.replace(/^\n+/, '')
    if (prose(reread.body) !== prose(body)) {
      plan.rejected.push({ file, name, reason: 'o corpo mudaria na reescrita' })
      continue
    }
    const lost = Object.keys(data).filter(key => !(key in reread.data))
    if (lost.length > 0) {
      plan.rejected.push({ file, name, reason: `perderia campo(s): ${lost.join(', ')}` })
      continue
    }

    plan.changed.push({ file, absolutePath, name, from: [FALLBACK], to, inference, markdown })
  }

  return plan
}

export interface WriteResult {
  written: string[]
}

/** Applies the plan's bytes. Nothing is computed here, so a reviewed plan writes what it printed. */
export function applyCategorization(plan: CategorizePlan): WriteResult {
  const written: string[] = []
  for (const change of plan.changed) {
    writeFileSync(change.absolutePath, change.markdown, 'utf8')
    written.push(change.file)
  }
  return { written }
}

export interface FormatOptions {
  /** Print every change instead of the first `SHOW_LIMIT`. */
  all?: boolean
}

function describeEvidence(matches: CategoryMatch[]): string {
  const nameMatches = matches.filter(match => match.where === 'name')
  const shown = (nameMatches.length > 0 ? nameMatches : matches).slice(0, 3)
  return shown
    .map(match => `${match.where === 'name' ? 'nome' : 'corpo'}: "${match.keyword}"`)
    .join(', ')
}

/** The dry-run report. A string so the test suite can assert on it without a subprocess. */
export function formatPlan(plan: CategorizePlan, options: FormatOptions = {}): string {
  const lines: string[] = []
  const guessed = plan.changed.filter(change => change.inference.guessed)
  const limit = options.all ? plan.changed.length : SHOW_LIMIT

  lines.push(`eventos: ${plan.files}`)
  lines.push(`só com 'community': ${plan.candidates}`)
  lines.push(`reclassificar: ${plan.changed.length}`)
  lines.push(`mantidas em 'community': ${plan.kept.length}`)
  lines.push(`confiança baixa: ${guessed.length}`)
  lines.push(`decisão vinda do corpo: ${plan.bodyEvidence}`)
  if (plan.rejected.length > 0) lines.push(`recusados: ${plan.rejected.length}`)

  const counts = new Map<CanonicalCategory, number>()
  for (const change of plan.changed) {
    for (const category of change.to) counts.set(category, (counts.get(category) ?? 0) + 1)
  }
  if (counts.size > 0) {
    lines.push('', '-- categorias propostas')
    for (const category of CANONICAL_CATEGORIES) {
      const count = counts.get(category) ?? 0
      if (count === 0) continue
      lines.push(`   ${getCategoryLabel(category).padEnd(24)} ${String(count).padStart(4)}  (${category})`)
    }
  }

  if (plan.changed.length > 0) {
    const shown = plan.changed.slice(0, limit)
    const note = plan.changed.length > shown.length ? ` de ${plan.changed.length}; --all mostra todos` : ''
    lines.push('', `-- eventos que mudariam (${shown.length}${note})`)
    for (const change of shown) {
      const mark = change.inference.guessed ? ' (?)' : ''
      lines.push(`   ${change.file}`)
      lines.push(`      ${change.name}: ${change.from.join(', ')} -> ${change.to.join(', ')}${mark}`)
      lines.push(`      evidência — ${describeEvidence(change.inference.matches)}`)
    }
  }

  if (guessed.length > 0) {
    lines.push('', '-- confiança baixa: uma palavra genérica, ou o corpo sem o nome')
    for (const change of guessed) {
      lines.push(`   ${change.file} | ${change.name} -> ${change.to.join(', ')} [${describeEvidence(change.inference.matches)}]`)
    }
  }

  if (plan.rejected.length > 0) {
    lines.push('', '-- recusados (nada é escrito)')
    for (const event of plan.rejected) lines.push(`   ${event.file}: ${event.reason}`)
  }

  return lines.join('\n')
}

function main(): void {
  const write = process.argv.includes('--write')
  const all = process.argv.includes('--all')
  const plan = planCategorization(ROOT)

  console.log(formatPlan(plan, { all }))

  if (!write) {
    console.log('\ndry-run: rode com --write para gravar as categorias inferidas')
    return
  }

  const { written } = applyCategorization(plan)
  console.log(`\nescrito: ${written.length} evento(s)`)
}

const entry = process.argv[1]
if (entry !== undefined && resolve(entry) === fileURLToPath(import.meta.url)) {
  main()
}
