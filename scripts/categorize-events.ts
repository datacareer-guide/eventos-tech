/**
 * `jiti scripts/categorize-events.ts [--write] [--guessed] [--all]`
 *
 * 518 of 899 events carry `community` alone, because the aggregators they came
 * from publish no taxonomy: `resolveCategories` falls back to `community` when
 * the provider wrote nothing down. This pass reads what the event itself says
 * and proposes the classification the aggregator never gave.
 *
 * Evidence, strongest first:
 *
 * 1. The event name. Brand words (`DevOpsDays`, `BSides`, `FrontIn`, `PGConf`)
 *    name the topic outright, and the table is written for them.
 * 2. `tags[]` in the frontmatter, when a provider declared them. Nothing in the
 *    corpus carries tags today, and the strict schema has no such field, so this
 *    path only ever fires for a hand-written file — which rule 3 then refuses
 *    rather than rewriting it without its tags. It is kept because a declared tag
 *    is evidence no inference should ignore.
 * 3. The body, scrubbed of the sentences `renderBody` generated (see
 *    `stripScaffold`): they restate frontmatter, and a provider named
 *    "devopsdays.org" would turn every one of its events into DevOps without the
 *    event saying a word about operations.
 * 4. The host of the event's own link (`devopsdays.org`, `flisol.info`,
 *    `bsides*`): the organiser's brand, not the event's text, so it counts as a
 *    real but weak signal.
 * 5. The path of a link (`meetup.com/grupy-sp/...`, `meetup.com/soujava/...`): the
 *    user group's slug. Same weight as the host.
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
 * 4. Inference that rests on one generic word, or that comes from anything but
 *    the name or a declared tag, is reported as guesswork instead of being
 *    presented as a classification — and `--write` leaves it alone unless
 *    `--guessed` asks for it out loud.
 * 5. City and venue never classify: "Café Quântico" is a name with no topic in it,
 *    and a quirky venue says nothing about the agenda.
 *
 * The keyword table mirrors `CATEGORY_KEYWORDS` in `scripts/ingest/normalize.ts`
 * and widens it with the provider vocabularies seen in the corpus (PHP, Go,
 * HashiCorp, Postgres, roadsec, and the event brands below). It lives here, not
 * there, because the ingest table answers a different question — "what does this
 * candidate declare?" — and carries no confidence, which is the point of this
 * pass.
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { EventFrontmatter } from '../shared/event-schema'
import { eventFrontmatterStrictSchema } from '../shared/event-schema'
import { CANONICAL_CATEGORIES, getCategoryLabel, type CanonicalCategory } from '../shared/taxonomy'
import { parseMarkdownFrontmatter } from './events-validate'
import { EVENTS_DIR, renderEventFile, TEMPLATE_FILE } from './ingest/normalize'
import { hostOf } from './link-hosts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SHOW_LIMIT = 80
/** The guessed proposals printed at the end, weakest first: what a reader must check by hand. */
const GUESS_LIMIT = 20
const FALLBACK: CanonicalCategory = 'community'

type Strength = 'strong' | 'weak'
/** Where the evidence was read. Only `name` and `tags` count as declared. */
type Where = 'name' | 'tags' | 'body' | 'host' | 'path'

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
      'artificial intelligence',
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
      // "AGI" is a word, not a substring: "Agile" and "agility" never match it.
      'agi',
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
      // Postgres community brands and conference names that spell the topic into the name.
      'pgconf',
      'pgday',
      'pydata',
      'sqltuesday',
      'mongodb',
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
      'serverlessdays',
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
      // Event brands whose whole name is the topic: DevOpsDays is the one case in
      // this corpus where a single word classifies 29 events.
      'devopsdays',
      'observabilitycon',
      'platformcon',
      // A monitoring tool's own user conference is about the tool's domain.
      'zabbix',
    ],
    weak: ['infraestrutura', 'infra', 'plataforma'],
  },
  {
    category: 'python',
    strong: [
      'python',
      'pyhon',
      'django',
      'flask',
      'fastapi',
      'pyladies',
      'pandas',
      'jupyter',
      'pytest',
      'pydata',
      'pycaxias',
      'pythonrio',
    ],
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
      'elixirdays',
      'erlang',
      'clojure',
      'dotnet',
      '.net',
      // User-group brands: SouJava, GopherCon, PHPeste and PHPSP name the language
      // in the name, they just glue the words together past a boundary.
      'soujava',
      'gophercon',
      'phpeste',
      'phpsp',
      'rubyconf',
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
      'frontin',
    ],
    weak: [],
  },
  {
    category: 'mobile',
    strong: [
      'mobile',
      'android',
      'ios',
      'flutter',
      'flutterando',
      'cocoaheads',
      'react native',
      'swift',
      'kotlin',
    ],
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
      // Conference brands. Each is the security community's own name for the
      // event, so none of them is a generic technical word landing by accident.
      'bsides',
      'h2hc',
      'secops',
      'mind the sec',
      'nullbyte',
      'cajusec',
      'fortalsec',
      'dunasec',
      'xibesec',
      'bxsec',
      'cybersecfest',
      'engenharia reversa',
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
      'uxconf',
    ],
    // Bare "design" is not evidence: "Integrated Circuits and Systems Design" is hardware.
    weak: ['ui'],
  },
  {
    category: 'architecture',
    strong: [
      'arquitetura',
      // Portuguese plural: the boundary rule would otherwise refuse "arquiteturas".
      'arquiteturas',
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
    strong: [
      'open source',
      'opensource',
      'oss',
      'floss',
      'hacktoberfest',
      // Software-livre festivals: FLISoL, MiniDebConf, CONFLOSS.
      'flisol',
      'debconf',
      'confloss',
    ],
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
      'jsconf',
      'jssp',
      'paraibajs',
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

interface HostRule {
  /** Hostname suffix, or a fragment when `mode` is `contains`. */
  match: string
  mode: 'suffix' | 'contains'
  category: CanonicalCategory
}

/**
 * The organiser's own domain. Weak by nature — a host says who runs the event,
 * not what the talks are about — so every match here is reported as guesswork.
 * Only a host whose *identity* is the topic is listed: `devopsdays.org` is a
 * DevOps event by definition, `gdg.community.dev` is not a category at all.
 */
const HOST_RULES: readonly HostRule[] = [
  { match: 'devopsdays.org', mode: 'suffix', category: 'devops' },
  { match: 'pgconf.com.br', mode: 'suffix', category: 'data' },
  { match: 'pgdayblumenau.com.br', mode: 'suffix', category: 'data' },
  { match: 'phppiaui.com.br', mode: 'suffix', category: 'backend' },
  { match: 'phpeste.org', mode: 'suffix', category: 'backend' },
  { match: 'rubyconf.com.br', mode: 'suffix', category: 'backend' },
  { match: 'gopherconlatam.org', mode: 'suffix', category: 'backend' },
  { match: 'jsconf.com.br', mode: 'suffix', category: 'web' },
  { match: 'uxconf.com.br', mode: 'suffix', category: 'ux' },
  { match: 'flisol.info', mode: 'suffix', category: 'open-source' },
  { match: 'bsides', mode: 'contains', category: 'security' },
  { match: 'h2hc.com.br', mode: 'suffix', category: 'security' },
  { match: 'secopssummit.com.br', mode: 'suffix', category: 'security' },
]

interface PathRule {
  /** Slug fragment: a meetup group or a listing path segment. */
  segment: string
  category: CanonicalCategory
}

/**
 * The user group's slug in a link path (`meetup.com/grupy-sp/events/...`). Same
 * weight as a host, for the same reason: it identifies the community.
 */
const PATH_RULES: readonly PathRule[] = [
  { segment: 'grupy', category: 'python' },
  { segment: 'pydata', category: 'data' },
  { segment: 'soujava', category: 'backend' },
  { segment: 'php-sp', category: 'backend' },
  { segment: 'javascript-sp', category: 'web' },
  { segment: 'aws-user-group', category: 'cloud-native' },
  { segment: 'azureacademy', category: 'cloud-native' },
  { segment: 'cocoaheads', category: 'mobile' },
  // R Ladies: the R language community, data science by another name.
  { segment: 'rladies', category: 'data' },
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
  /** The word that carried the evidence, as written in the table, or the slug matched. */
  keyword: string
  strength: Strength
  where: Where
}

export interface Inference {
  /** Proposed categories in canonical order. Empty when the text says nothing. */
  categories: CanonicalCategory[]
  matches: CategoryMatch[]
  /** Nothing the event declared carries the category: not a classification. */
  guessed: boolean
}

/** What a file offers besides its name and prose. Absent pieces are simply absent. */
export interface EventEvidence {
  /** `tags[]` of the frontmatter, when the provider declared them. */
  tags?: readonly string[]
  /** `links[].url`: the event's own pages, where host and slug carry the brand. */
  links?: readonly string[]
  /** `sources[].url`: listing pages, which sometimes carry the group in the path. */
  sources?: readonly string[]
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

function matchHosts(urls: readonly string[]): CategoryMatch[] {
  const found: CategoryMatch[] = []
  for (const url of urls) {
    const host = hostOf(url)
    if (!host) continue
    for (const rule of HOST_RULES) {
      const hit = rule.mode === 'suffix'
        ? host === rule.match || host.endsWith(`.${rule.match}`)
        : host.includes(rule.match)
      if (!hit) continue
      if (found.some(match => match.category === rule.category)) continue
      found.push({ category: rule.category, keyword: rule.match, strength: 'weak', where: 'host' })
    }
  }
  return found
}

function matchPaths(urls: readonly string[]): CategoryMatch[] {
  const found: CategoryMatch[] = []
  for (const url of urls) {
    let path: string
    try {
      path = new URL(url).pathname.toLowerCase()
    }
    catch {
      continue
    }
    for (const rule of PATH_RULES) {
      if (!path.includes(rule.segment)) continue
      if (found.some(match => match.category === rule.category)) continue
      found.push({ category: rule.category, keyword: rule.segment, strength: 'weak', where: 'path' })
    }
  }
  return found
}

/**
 * What the event says about itself, in order of authority: name, declared tags,
 * body, then the organiser's host and the user group's slug. A source that only
 * repeats a category an earlier one already carried adds no signal.
 */
export function inferEventCategories(
  name: string,
  body: string,
  evidence: EventEvidence = {},
): Inference {
  const fromName = matchCategories(name, 'name')
  const seen = new Set(fromName.map(match => match.category))
  const collect = (matches: CategoryMatch[]): CategoryMatch[] =>
    matches.filter((match) => {
      if (seen.has(match.category)) return false
      seen.add(match.category)
      return true
    })

  const fromTags = collect(matchCategories((evidence.tags ?? []).join(' '), 'tags'))
  // A body keyword repeating a category the name already carried adds no signal.
  const fromBody = collect(matchCategories(stripScaffold(body), 'body'))
  const linkUrls = [...(evidence.links ?? []), ...(evidence.sources ?? [])]
  const fromHost = collect(matchHosts(linkUrls))
  const fromPath = collect(matchPaths(linkUrls))

  const matches = [...fromName, ...fromTags, ...fromBody, ...fromHost, ...fromPath]
  const categories = CANONICAL_CATEGORIES.filter(category =>
    matches.some(match => match.category === category),
  )

  // Declared evidence — the name, or a tag the provider wrote — is a
  // classification. Anything else, or a lone generic word, is a proposal.
  const declared = fromName.length > 0 || fromTags.length > 0
  const singleGenericWord = matches.length === 1 && matches[0]?.strength === 'weak'
  const guessed = matches.length > 0 && (!declared || singleGenericWord)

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
  /** Changed events per evidence source that decided them: name, tags, body, host, path. */
  byEvidence: Record<Where, number>
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
}

/** `tags[]` when a provider declared them, all of which is absent from today's corpus. */
function frontmatterTags(data: Record<string, unknown>): string[] {
  return strings(data.tags)
}

function linkUrls(data: Record<string, unknown>, key: 'links' | 'sources'): string[] {
  const entries = Array.isArray(data[key]) ? data[key] : []
  return entries
    .map(entry => (entry && typeof entry === 'object' ? (entry as { url?: unknown }).url : undefined))
    .filter((url): url is string => typeof url === 'string')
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
    byEvidence: { name: 0, tags: 0, body: 0, host: 0, path: 0 },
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

    const inference = inferEventCategories(name, body, {
      tags: frontmatterTags(data),
      links: linkUrls(data, 'links'),
      sources: linkUrls(data, 'sources'),
    })

    const to = reclassify(current, inference)
    if (to.length === 1 && to[0] === FALLBACK) {
      plan.kept.push({ file, name })
      continue
    }
    const decisive = inference.matches[0]?.where
    if (decisive !== undefined) plan.byEvidence[decisive] += 1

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

export interface WriteOptions {
  /**
   * Also write the proposals that rest on a weak or indirect signal. Off by
   * default: a host or a group slug is a real hint, not a classification, and the
   * run that writes must be the run that was reviewed.
   */
  includeGuessed?: boolean
}

export interface WriteResult {
  written: string[]
}

/** Applies the plan's bytes. Nothing is computed here, so a reviewed plan writes what it printed. */
export function applyCategorization(plan: CategorizePlan, options: WriteOptions = {}): WriteResult {
  const written: string[] = []
  for (const change of plan.changed) {
    if (change.inference.guessed && !options.includeGuessed) continue
    writeFileSync(change.absolutePath, change.markdown, 'utf8')
    written.push(change.file)
  }
  return { written }
}

export interface FormatOptions {
  /** Print every change instead of the first `SHOW_LIMIT`. */
  all?: boolean
}

const WHERE_LABEL: Record<Where, string> = {
  name: 'nome',
  tags: 'tags',
  body: 'corpo',
  host: 'host',
  path: 'caminho',
}

function describeEvidence(matches: CategoryMatch[]): string {
  const declared = matches.filter(match => match.where === 'name' || match.where === 'tags')
  const picked = declared.length > 0 ? declared : matches
  // PyData matches two rules (data and python) on the same word: say it once.
  const seen = new Set<string>()
  const shown = picked.filter((match) => {
    const key = `${match.where}:${match.keyword}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return shown
    .slice(0, 3)
    .map(match => `${WHERE_LABEL[match.where]}: "${match.keyword}"`)
    .join(', ')
}

/** A guessed proposal ordered by how little it rests on: indirect before generic words. */
function weakness(change: CategorizeChange): number {
  const first = change.inference.matches[0]
  if (first === undefined) return 9
  if (first.where === 'host' || first.where === 'path') return 0
  if (first.where === 'body') return 1
  return 2
}

/** The dry-run report. A string so the test suite can assert on it without a subprocess. */
export function formatPlan(plan: CategorizePlan, options: FormatOptions = {}): string {
  const lines: string[] = []
  const guessed = plan.changed
    .filter(change => change.inference.guessed)
    .sort((a, b) => weakness(a) - weakness(b))
  const confident = plan.changed.length - guessed.length
  const limit = options.all ? plan.changed.length : SHOW_LIMIT

  lines.push(`eventos: ${plan.files}`)
  lines.push(`só com 'community': ${plan.candidates}`)
  lines.push(`reclassificar: ${plan.changed.length} (${confident} pela evidência do nome ou de tags)`)
  lines.push(`mantidas em 'community': ${plan.kept.length}`)
  lines.push(`confiança baixa: ${guessed.length}`)
  lines.push(
    'evidência que decidiu: '
    + `nome ${plan.byEvidence.name}, tags ${plan.byEvidence.tags}, corpo ${plan.byEvidence.body}, `
    + `host ${plan.byEvidence.host}, caminho ${plan.byEvidence.path}`,
  )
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
    const shown = guessed.slice(0, GUESS_LIMIT)
    const note = guessed.length > shown.length ? ` de ${guessed.length}; --all mostra todos` : ''
    lines.push('', `-- confiança baixa: host, caminho, corpo ou uma palavra genérica (${shown.length}${note})`)
    for (const change of shown) {
      lines.push(`   ${change.file} | ${change.name} -> ${change.to.join(', ')} [${describeEvidence(change.inference.matches)}]`)
    }
    lines.push('   --write grava só as propostas de nome/tags; --write --guessed inclui estas')
  }

  if (plan.rejected.length > 0) {
    lines.push('', '-- recusados (nada é escrito)')
    for (const event of plan.rejected) lines.push(`   ${event.file}: ${event.reason}`)
  }

  return lines.join('\n')
}

function main(): void {
  const write = process.argv.includes('--write')
  const guessed = process.argv.includes('--guessed')
  const all = process.argv.includes('--all')
  const plan = planCategorization(ROOT)

  console.log(formatPlan(plan, { all }))

  if (!write) {
    console.log('\ndry-run: rode com --write para gravar as categorias inferidas')
    return
  }

  const { written } = applyCategorization(plan, { includeGuessed: guessed })
  const left = plan.changed.length - written.length
  console.log(`\nescrito: ${written.length} evento(s)`)
  if (left > 0) console.log(`deixados como estão (confiança baixa): ${left}`)
}

const entry = process.argv[1]
if (entry !== undefined && resolve(entry) === fileURLToPath(import.meta.url)) {
  main()
}
