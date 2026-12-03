export type PolarityId = 'dia' | 'noite' | 'pinheiro' | 'pb'
export type StampScaleId = '16' | '32' | '64' | 'wordmark'

export interface PolaritySpec {
  id: PolarityId
  label: string
  hexBadge: string
  bgHex: string
  surfaceHex: string
  primaryHex: string
  accentHex: string
  mutedHex: string
  isDark: boolean
  usageNote: string
}

export interface StampScaleSpec {
  id: StampScaleId
  label: string
  pixelSize: number
  isWordmark: boolean
  contextNote: string
}

export interface PaletteRow {
  token: string
  role: string
  lightHex: string
  lightBg: string
  darkHex: string
  darkBg: string
}

export interface TypeSpecimen {
  level: string
  family: string
  sizeLabel: string
  weightLabel: string
  sample: string
  isPixel: boolean
  fontSizePx: number
}

export interface VoiceRuleRow {
  context: string
  doExample: string
  avoidExample: string
}

function channelLuminance(channelHex: string): number {
  const value = Number.parseInt(channelHex, 16) / 255
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

export function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '')
  const r = channelLuminance(clean.slice(0, 2))
  const g = channelLuminance(clean.slice(2, 4))
  const b = channelLuminance(clean.slice(4, 6))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex)
  const l2 = relativeLuminance(bgHex)
  const bright = Math.max(l1, l2)
  const dark = Math.min(l1, l2)
  return (bright + 0.05) / (dark + 0.05)
}

export function formatContrast(fgHex: string, bgHex: string): string {
  return `${contrastRatio(fgHex, bgHex).toFixed(2)}:1`
}

export function wcagGrade(ratio: number): 'AAA' | 'AA' | 'AA Grande' | 'Insuficiente' {
  if (ratio >= 7) return 'AAA'
  if (ratio >= 4.5) return 'AA'
  if (ratio >= 3) return 'AA Grande'
  return 'Insuficiente'
}

export const POLARITIES: readonly PolaritySpec[] = [
  {
    id: 'dia',
    label: 'Dia',
    hexBadge: '#f6f7f6',
    bgHex: '#f6f7f6',
    surfaceHex: '#eaece9',
    primaryHex: '#111613',
    accentHex: '#0f6b4a',
    mutedHex: '#424d47',
    isDark: false,
    usageNote: 'Papel mineral para leitura diurna, listagem principal e cartões de evento.',
  },
  {
    id: 'noite',
    label: 'Noite',
    hexBadge: '#0d1210',
    bgHex: '#0d1210',
    surfaceHex: '#161f1b',
    primaryHex: '#f1f5f2',
    accentHex: '#4ade9e',
    mutedHex: '#a3b3aa',
    isDark: true,
    usageNote: 'Modo escuro nativo para leitura noturna, terminal e favicon em abas escuras.',
  },
  {
    id: 'pinheiro',
    label: 'Pinheiro',
    hexBadge: '#0f6b4a',
    bgHex: '#0f6b4a',
    surfaceHex: '#0a4f36',
    primaryHex: '#f6f7f6',
    accentHex: '#a7f3d0',
    mutedHex: '#d7ebe2',
    isDark: true,
    usageNote: 'Folha institucional em Pinheiro Floresta para capa OG, rodapé e faixas de destaque.',
  },
  {
    id: 'pb',
    label: 'P&B',
    hexBadge: '#ffffff',
    bgHex: '#ffffff',
    surfaceHex: '#f0f0f0',
    primaryHex: '#000000',
    accentHex: '#000000',
    mutedHex: '#37413c',
    isDark: false,
    usageNote: 'Prova monocromática a 1 bit: o canal de 1 px mantém E e T legíveis sem cor.',
  },
] as const

export const STAMP_SCALES: readonly StampScaleSpec[] = [
  {
    id: '16',
    label: '16px favicon',
    pixelSize: 16,
    isWordmark: false,
    contextNote: 'Grade inteira 16×16 sem subpixel; uso exclusivo em favicon de navegador e listas compactas.',
  },
  {
    id: '32',
    label: '32px',
    pixelSize: 32,
    isWordmark: false,
    contextNote: 'Escala 2× fiel para barras utilitárias, ícones de aplicativo e crachá de PR.',
  },
  {
    id: '64',
    label: '64px',
    pixelSize: 64,
    isWordmark: false,
    contextNote: 'Escala 4× para avatar quadrado do GitHub, perfil social e cartão de repositório.',
  },
  {
    id: 'wordmark',
    label: 'Wordmark',
    pixelSize: 32,
    isWordmark: true,
    contextNote: 'Uso obrigatório no cabeçalho do site: tipologia pura em PixelOperator 700, sem ícone ao lado.',
  },
] as const

export const PALETTE_ROWS: readonly PaletteRow[] = [
  {
    token: '--ground',
    role: 'Fundo principal da página',
    lightHex: '#f6f7f6',
    lightBg: '#111613',
    darkHex: '#0d1210',
    darkBg: '#f1f5f2',
  },
  {
    token: '--surface',
    role: 'Faixas alternadas e cartões de base',
    lightHex: '#eaece9',
    lightBg: '#111613',
    darkHex: '#161f1b',
    darkBg: '#f1f5f2',
  },
  {
    token: '--surface-deep',
    role: 'Superfície de destaque e mesa de controle',
    lightHex: '#dce1dc',
    lightBg: '#111613',
    darkHex: '#202d27',
    darkBg: '#f1f5f2',
  },
  {
    token: '--ink',
    role: 'Títulos e corpo de texto principal',
    lightHex: '#111613',
    lightBg: '#f6f7f6',
    darkHex: '#f1f5f2',
    darkBg: '#0d1210',
  },
  {
    token: '--ink-muted',
    role: 'Metadados, datas secundárias e notas',
    lightHex: '#424d47',
    lightBg: '#f6f7f6',
    darkHex: '#a3b3aa',
    darkBg: '#0d1210',
  },
  {
    token: '--accent',
    role: 'Ação primária, links e acento Pinheiro',
    lightHex: '#0f6b4a',
    lightBg: '#f6f7f6',
    darkHex: '#4ade9e',
    darkBg: '#0d1210',
  },
  {
    token: '--accent-strong',
    role: 'Estado hover e foco de alta ênfase',
    lightHex: '#0a4f36',
    lightBg: '#f6f7f6',
    darkHex: '#22c57e',
    darkBg: '#0d1210',
  },
  {
    token: '--on-accent',
    role: 'Texto sobre botões e faixas em acento',
    lightHex: '#f6f7f6',
    lightBg: '#0f6b4a',
    darkHex: '#0d1210',
    darkBg: '#4ade9e',
  },
  {
    token: '--status-success',
    role: 'Evento confirmado ou gratuito',
    lightHex: '#0f6b4a',
    lightBg: '#f6f7f6',
    darkHex: '#4ade9e',
    darkBg: '#0d1210',
  },
  {
    token: '--status-info',
    role: 'Chamada de palestras (CFP) aberta',
    lightHex: '#0f5c78',
    lightBg: '#f6f7f6',
    darkHex: '#7dd3fc',
    darkBg: '#0d1210',
  },
  {
    token: '--status-warning',
    role: 'Evento adiado ou data provisória',
    lightHex: '#8c5600',
    lightBg: '#f6f7f6',
    darkHex: '#f5c14d',
    darkBg: '#0d1210',
  },
  {
    token: '--status-error',
    role: 'Evento cancelado ou prazo encerrado',
    lightHex: '#a61d24',
    lightBg: '#f6f7f6',
    darkHex: '#fca5a5',
    darkBg: '#0d1210',
  },
] as const

export const TYPE_SPECIMENS: readonly TypeSpecimen[] = [
  {
    level: 'Display',
    family: 'PixelOperator 700',
    sizeLabel: '52px',
    weightLabel: '700',
    sample: 'Eventos Tech',
    isPixel: true,
    fontSizePx: 52,
  },
  {
    level: 'Heading',
    family: 'PixelOperator 700',
    sizeLabel: '32px',
    weightLabel: '700',
    sample: 'Dezembro de 2026',
    isPixel: true,
    fontSizePx: 32,
  },
  {
    level: 'Lead',
    family: 'IBM Plex Mono 500',
    sizeLabel: '20px',
    weightLabel: '500',
    sample: 'Agenda aberta da comunidade brasileira, revisada em pull request.',
    isPixel: false,
    fontSizePx: 20,
  },
  {
    level: 'Body',
    family: 'IBM Plex Mono 400',
    sizeLabel: '16px',
    weightLabel: '400',
    sample: 'Cada encontro entra com data, cidade, formato e chamada de palestras conferidos antes da publicação.',
    isPixel: false,
    fontSizePx: 16,
  },
  {
    level: 'Small',
    family: 'IBM Plex Mono 400',
    sizeLabel: '13px',
    weightLabel: '400',
    sample: 'Piso mínimo de leitura: 13px · números tabulares e zero caixa alta espaçada.',
    isPixel: false,
    fontSizePx: 13,
  },
] as const

export const VOICE_RULES: readonly VoiceRuleRow[] = [
  {
    context: 'Cabeçalho da página',
    doExample: 'Eventos de tecnologia no Brasil',
    avoidExample: 'O maior portal tech do país!',
  },
  {
    context: 'Botão de contribuição',
    doExample: 'Enviar evento no GitHub',
    avoidExample: 'Bora divulgar seu evento!',
  },
  {
    context: 'Chamada de palestras',
    doExample: 'CFP aberto até 15 dez',
    avoidExample: 'Submeta sua talk agora!!',
  },
  {
    context: 'Acesso sem custo',
    doExample: 'Entrada gratuita',
    avoidExample: '100% Free · Imperdível',
  },
  {
    context: 'Data sem confirmação',
    doExample: 'Data a confirmar',
    avoidExample: 'Em breve novidades',
  },
  {
    context: 'Registro histórico',
    doExample: 'Encerrado · arquivo 2025',
    avoidExample: 'Você perdeu este evento',
  },
  {
    context: 'Filtro sem resultado',
    doExample: 'Nenhum evento encontrado para este filtro.',
    avoidExample: 'Ops! Nada por aqui :(',
  },
] as const

export const DESIGN_MD_PATCH = `## Identidade Visual — Direção A (Almanaque)

### 1. Marca e Cabeçalho
- Cabeçalho do site usa wordmark tipográfico puro em \`PixelOperator\` 700 (\`Eventos Tech\`) com bloco quadrado final em \`--accent\`, sem ícone pictórico ao lado.
- O selo 16×16 (\`AlmanacStamp\`, monograma \`ET\` em grade inteira sem subpixel) é restrito a favicon \`16px\`, avatar quadrado do GitHub e cabeçalhos sociais.
- O antigo ícone de calendário (\`public/img/logo-mark.svg\`) fica aposentado.

### 2. Tipografia
- Display, wordmark, cabeçalhos de mês e datas >= 16px: \`"PixelOperator", ui-monospace, monospace\` (pesos 400 e 700 reais, \`-webkit-font-smoothing: none\`, \`font-variant-ligatures: none\`).
- Corpo, controles e metadados: \`"IBM Plex Mono", ui-monospace, monospace\` exclusivamente, com piso mínimo de \`13px\` e \`font-variant-numeric: tabular-nums\`.

### 3. Paleta Floresta Editorial
- Light: ground \`#f6f7f6\`, surface \`#eaece9\`, surface-deep \`#dce1dc\`, ink \`#111613\`, ink-muted \`#424d47\`, accent \`#0f6b4a\`, accent-strong \`#0a4f36\`, on-accent \`#f6f7f6\`.
- Dark: ground \`#0d1210\`, surface \`#161f1b\`, surface-deep \`#202d27\`, ink \`#f1f5f2\`, ink-muted \`#a3b3aa\`, accent \`#4ade9e\`, accent-strong \`#22c57e\`, on-accent \`#0d1210\`.
- Separação entre seções feita por degraus planos de superfície e espaço, sem bordas decorativas ou sombras.`
