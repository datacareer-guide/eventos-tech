export interface PaletteTokenRow {
  token: string
  lightHex: string
  darkHex: string
  role: string
  contrastNote: string
}

export interface PosterScaleRow {
  label: string
  spec: string
  statKey: 'totalEvents' | 'upcoming' | 'cities' | 'openCfp' | 'totalArchive'
  unit: string
}

export interface VoicePair {
  avoid: string
  prefer: string
  context: string
}

export interface GalleryStripTheme {
  bg: string
  ink: string
  muted: string
}

export const CHAPTER_TABS = [
  { href: '#cracha-ao-vivo', label: 'Crachá ao vivo', short: 'Crachá', bg: '#b81d38', ink: '#fafafa' },
  { href: '#cena-real', label: 'Cena real', short: 'Cena real', bg: '#fafafa', ink: '#111113' },
  { href: '#emblema', label: 'Emblema', short: 'Emblema', bg: '#efeff1', ink: '#111113' },
  { href: '#paleta', label: 'Paleta', short: 'Paleta', bg: '#26262c', ink: '#f9fafb' },
  { href: '#kit-digital', label: 'Kit digital', short: 'Kit', bg: '#8f142a', ink: '#fafafa' },
] as const

export const GALLERY_STRIP_THEMES: readonly GalleryStripTheme[] = [
  { bg: '#111113', ink: '#f9fafb', muted: '#a6a6b2' },
  { bg: '#b81d38', ink: '#fafafa', muted: '#fafafa' },
  { bg: '#e2e2e6', ink: '#111113', muted: '#46464f' },
  { bg: '#26262c', ink: '#f9fafb', muted: '#a6a6b2' },
] as const

/* One artefact, one photograph. The OG card opens on a banner that is already a 1200x630 share card,
   the embedded site preview on a designed event banner, and "Cena real" keeps the crowd shot, so the
   same frame never has to carry three artefacts at once. */
export const OG_CARD_EVENT_PATH = '/events/2026/analytics-summit-presencial-2026'
export const SITE_PREVIEW_EVENT_PATH = '/events/2026/devfest-santos-2026'

export const EMBLEM_ANATOMY = [
  {
    part: 'Clipe superior',
    coords: 'x=6..9, y=0..1',
    note: 'Presilha metálica que ancora o emblema em cordões de credenciamento e avatares quadrados.',
  },
  {
    part: 'Fenda do cordão',
    coords: 'x=6..9, y=3',
    note: 'Vazado horizontal no colarinho superior: lê como crachá físico mesmo a 16×16 px.',
  },
  {
    part: 'Picote lateral',
    coords: 'x=11..13, y=8..10',
    note: 'Entalhe de ingresso destacado na borda direita para quebrar a simetria genérica de ícone.',
  },
  {
    part: 'Farol carmim',
    coords: 'x=5..9, y=6..12',
    note: 'Bloco sólido interno em Carmim Crachá que mantém o centro vivo sobre fundo claro ou escuro.',
  },
] as const

export const PALETTE_TOKENS: readonly PaletteTokenRow[] = [
  {
    token: '--vc-ground',
    lightHex: '#fafafa',
    darkHex: '#111113',
    role: 'Fundo principal (Giz / Auditório)',
    contrastNote: '18,07:1 (claro) · 18,05:1 (escuro)',
  },
  {
    token: '--vc-surface',
    lightHex: '#efeff1',
    darkHex: '#1b1b1f',
    role: 'Capítulo secundário e faixas',
    contrastNote: '16,42:1 (claro) · 16,43:1 (escuro)',
  },
  {
    token: '--vc-surface-deep',
    lightHex: '#e2e2e6',
    darkHex: '#26262c',
    role: 'Degrau tonal e bloco de contraste',
    contrastNote: '14,60:1 (claro) · 14,39:1 (escuro)',
  },
  {
    token: '--vc-ink',
    lightHex: '#111113',
    darkHex: '#f9fafb',
    role: 'Texto principal e títulos',
    contrastNote: '18,07:1 · >= AAA',
  },
  {
    token: '--vc-ink-muted',
    lightHex: '#46464f',
    darkHex: '#a6a6b2',
    role: 'Metadados, cidades e datas',
    contrastNote: '8,94:1 (claro) · 7,83:1 (escuro)',
  },
  {
    token: '--vc-accent',
    lightHex: '#b81d38',
    darkHex: '#ff6b81',
    role: 'Carmim Crachá: ação primária e farol',
    contrastNote: '6,15:1 (claro) · 6,89:1 (escuro)',
  },
  {
    token: '--vc-accent-strong',
    lightHex: '#8f142a',
    darkHex: '#ff4764',
    role: 'Hover, pressão e destaque',
    contrastNote: '8,74:1 (claro) · 5,69:1 (escuro)',
  },
  {
    token: '--vc-success',
    lightHex: '#146c43',
    darkHex: '#5ce09e',
    role: 'Estado Gratuito / confirmado',
    contrastNote: '6,18:1 (claro) · 11,33:1 (escuro)',
  },
  {
    token: '--vc-info',
    lightHex: '#0e5c78',
    darkHex: '#7dd3fc',
    role: 'Estado CFP aberto / anúncio',
    contrastNote: '7,13:1 (claro) · 11,31:1 (escuro)',
  },
  {
    token: '--vc-warning',
    lightHex: '#8a5200',
    darkHex: '#f5c14d',
    role: 'Estado Adiado / prazo próximo',
    contrastNote: '6,12:1 (claro) · 11,33:1 (escuro)',
  },
] as const

export const POSTER_SCALE_ROWS: readonly PosterScaleRow[] = [
  {
    label: 'Eventos',
    spec: 'PixelOperator 700 · 96 px',
    statKey: 'totalEvents',
    unit: 'no catálogo',
  },
  {
    label: 'Agenda',
    spec: 'PixelOperator 700 · 64 px',
    statKey: 'upcoming',
    unit: 'confirmados',
  },
  {
    label: 'Cidades',
    spec: 'PixelOperator 400 · 48 px',
    statKey: 'cities',
    unit: 'praças ativas',
  },
  {
    label: 'Chamadas',
    spec: 'PixelOperator 400 · 32 px',
    statKey: 'openCfp',
    unit: 'CFPs abertos',
  },
  {
    label: 'Arquivo',
    spec: 'Space Mono 700 · 20 px',
    statKey: 'totalArchive',
    unit: 'edições passadas',
  },
] as const

export const VOICE_PAIRS: readonly VoicePair[] = [
  {
    context: 'Chamada principal',
    avoid: 'Clique aqui para conferir as novidades',
    prefer: 'Gerar crachá e OG',
  },
  {
    context: 'Submissão comunitária',
    avoid: 'Tem um evento legal para mandar no GitHub',
    prefer: 'Submeter evento',
  },
  {
    context: 'Local e horário',
    avoid: 'Dia 12/03 às 19h em POA',
    prefer: '12 de março de 2026 · Porto Alegre, RS',
  },
  {
    context: 'Estado vazio',
    avoid: 'Ops, não encontramos nada por aqui ainda.',
    prefer: 'Nenhum evento aberto para este filtro. Limpar seleção ou enviar edição.',
  },
] as const

export const DESIGN_MD_AMENDMENT = `## Emenda Variante C — Cartaz (Cena Presencial BR)

- **Marca:** substituir o calendário genérico pelo \`BadgeEmblem\` 16×16 px (crachá com fenda superior, picote lateral direito e farol carmim).
- **Tipografia:** \`PixelOperator\` (400 e 700 reais, >= 16 px) para wordmark, títulos e cabeçalhos de mês; \`Space Mono\` (400 e 700) para corpo, metadados e controles com \`tabular-nums\`.
- **Paleta Carmim Crachá (hue 350–351°):**
  - Claro: ground \`#fafafa\`, surface \`#efeff1\`, ink \`#111113\`, ink-muted \`#46464f\`, accent \`#b81d38\`, accent-strong \`#8f142a\`.
  - Escuro: ground \`#111113\`, surface \`#1b1b1f\`, ink \`#f9fafb\`, ink-muted \`#a6a6b2\`, accent \`#ff6b81\`, accent-strong \`#ff4764\`.
- **Capítulos:** seções em cor plana de ponta a ponta sem divisórias 1 px nem sombras em repouso.`
