/**
 * Canonical event taxonomy (ADR 003).
 *
 * Single source of truth for the app at runtime. `content/taxonomy.yml` is the
 * same data in YAML for content authors and ingest adapters; the test suite
 * asserts the two stay in sync, so edit both in the same commit.
 */

export const CANONICAL_CATEGORIES = [
  'ai',
  'data',
  'cloud-native',
  'devops',
  'python',
  'backend',
  'frontend',
  'mobile',
  'security',
  'ux',
  'architecture',
  'open-source',
  'web',
  'community',
] as const

export type CanonicalCategory = (typeof CANONICAL_CATEGORIES)[number]

/** pt-BR label rendered in the UI. Never used in frontmatter. */
export const CATEGORY_LABELS: Record<CanonicalCategory, string> = {
  ai: 'Inteligência Artificial',
  data: 'Dados',
  'cloud-native': 'Cloud Native',
  devops: 'DevOps',
  python: 'Python',
  backend: 'Backend',
  frontend: 'Frontend',
  mobile: 'Mobile',
  security: 'Segurança',
  ux: 'UX',
  architecture: 'Arquitetura',
  'open-source': 'Open Source',
  web: 'Web',
  community: 'Comunidade',
}

/**
 * Legacy / human spellings mapped onto a canonical slug. Keys are already
 * normalized (lowercase, single dashes); `normalizeCategory` does that work
 * before lookup.
 */
export const CATEGORY_ALIASES: Record<string, CanonicalCategory> = {
  ia: 'ai',
  'i.a.': 'ai',
  'inteligencia artificial': 'ai',
  'machine learning': 'ai',
  ml: 'ai',
  'gen ai': 'ai',
  genai: 'ai',
  llm: 'ai',

  dados: 'data',
  'data science': 'data',
  datascience: 'data',
  'big data': 'data',
  bigdata: 'data',
  nosql: 'data',
  'engenharia de dados': 'data',

  cloud: 'cloud-native',
  cloudnative: 'cloud-native',
  kubernetes: 'cloud-native',
  k8s: 'cloud-native',
  cncf: 'cloud-native',
  containers: 'cloud-native',

  'dev ops': 'devops',
  sre: 'devops',
  gitops: 'devops',
  devsecops: 'devops',
  observabilidade: 'devops',
  observability: 'devops',
  infraestrutura: 'devops',
  infra: 'devops',

  py: 'python',
  'python brasil': 'python',
  pythonbrasil: 'python',

  'back-end': 'backend',
  'back end': 'backend',
  api: 'backend',
  apis: 'backend',
  microsserviços: 'backend',

  'front-end': 'frontend',
  'front end': 'frontend',
  vue: 'frontend',
  react: 'frontend',
  angular: 'frontend',
  css: 'frontend',

  android: 'mobile',
  ios: 'mobile',
  flutter: 'mobile',
  aplicativos: 'mobile',

  seguranca: 'security',
  'segurança': 'security',
  appsec: 'security',
  infosec: 'security',
  cybersecurity: 'security',

  design: 'ux',
  usabilidade: 'ux',
  acessibilidade: 'ux',
  a11y: 'ux',
  'product design': 'ux',

  arquitetura: 'architecture',
  arch: 'architecture',
  'system design': 'architecture',

  'open source': 'open-source',
  opensource: 'open-source',
  oss: 'open-source',
  floss: 'open-source',

  javascript: 'web',
  js: 'web',
  typescript: 'web',
  ts: 'web',

  comunidade: 'community',
  meetup: 'community',
  meetups: 'community',
  networking: 'community',
}

const CANONICAL_SET = new Set<string>(CANONICAL_CATEGORIES)

/** Lowercase, collapse whitespace, and treat `_` as a separator. */
export function normalizeCategoryKey(raw: string): string {
  return raw
    .normalize('NFC')
    .toLowerCase()
    .replace(/[_\s]+/g, ' ')
    .replace(/\s*-\s*/g, '-')
    .trim()
}

/**
 * Resolves a spelling found in content onto a canonical slug, or `null` when it
 * is unknown. Aliases resolve; canonical slugs pass through unchanged.
 */
export function normalizeCategory(raw: string): CanonicalCategory | null {
  const key = normalizeCategoryKey(raw)
  const candidates = [key, key.replace(/\s+/g, '-')]
  for (const candidate of candidates) {
    if (CANONICAL_SET.has(candidate)) return candidate as CanonicalCategory
  }
  for (const candidate of candidates) {
    const aliased = CATEGORY_ALIASES[candidate]
    if (aliased) return aliased
  }
  return null
}

/** pt-BR label for a canonical slug; unknown/absent input returns `''`. */
export function getCategoryLabel(slug: string | null | undefined): string {
  if (!slug) return ''
  const canonical = normalizeCategory(slug)
  return canonical ? CATEGORY_LABELS[canonical] : ''
}
