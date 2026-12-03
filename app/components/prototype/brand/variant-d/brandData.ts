/**
 * PROTOTYPE (throwaway): Variante D · Crachá — dados do guia.
 *
 * Composição de fontes, nunca de cópias: a paleta, os tokens e a anatomia vêm da Variante C;
 * a tipografia, a mesa de polaridades, a voz e a escala do selo vêm da Variante A; a série
 * histórica e o diff editorial vêm da Variante B. Nenhum contraste é digitado à mão:
 * `contrastRatio` recalcula cada par e `wcagGrade` traduz o número em AA/AAA.
 */
import { contrastRatio, VOICE_RULES, wcagGrade } from '../variant-a/brandData'
import { PALETTE_TOKENS } from '../variant-c/brandData'
import { VARIANT_B_ARCHIVE_SERIES, VARIANT_B_COPY_DIFFS } from '../variant-b/brandData'
import type { PrototypeEventItem } from '../types'

export interface FarolMode {
  ground: string
  surface: string
  surfaceDeep: string
  ink: string
  inkMuted: string
  accent: string
  accentStrong: string
  onAccent: string
}

export const FAROL: { light: FarolMode, dark: FarolMode } = {
  light: {
    ground: '#fafafa',
    surface: '#efeff1',
    surfaceDeep: '#e2e2e6',
    ink: '#111113',
    inkMuted: '#46464f',
    accent: '#b81d38',
    accentStrong: '#8f142a',
    onAccent: '#fafafa',
  },
  dark: {
    ground: '#111113',
    surface: '#1b1b1f',
    surfaceDeep: '#26262c',
    ink: '#f9fafb',
    inkMuted: '#a6a6b2',
    accent: '#ff6b81',
    accentStrong: '#ff4764',
    onAccent: '#111113',
  },
}

/** The chip label sits on the colour it describes, so it takes whichever ink wins on that colour. */
export function chipInk(hex: string): string {
  const onLight = contrastRatio('#111113', hex)
  const onDark = contrastRatio('#f9fafb', hex)
  return onDark >= onLight ? '#f9fafb' : '#111113'
}

/* ------------------------------------------------------------------ polarities */

export type DPolarityId = 'giz' | 'papel' | 'auditorio' | 'carmim'

export interface DPolarity {
  id: DPolarityId
  label: string
  bgHex: string
  primaryHex: string
  accentHex: string
  mutedHex: string
  isDark: boolean
  monochrome: boolean
  usageNote: string
}

export const D_POLARITIES: readonly DPolarity[] = [
  {
    id: 'giz',
    label: 'Giz',
    bgHex: '#fafafa',
    primaryHex: '#111113',
    accentHex: '#b81d38',
    mutedHex: '#46464f',
    isDark: false,
    monochrome: false,
    usageNote: 'Fundo de leitura diurna: listagem, guia e cartão de evento.',
  },
  {
    id: 'papel',
    label: 'Papel',
    bgHex: '#efeff1',
    primaryHex: '#111113',
    accentHex: '#b81d38',
    mutedHex: '#46464f',
    isDark: false,
    monochrome: false,
    usageNote: 'Degrau de superfície: separa capítulos sem borda, sombra ou linha.',
  },
  {
    id: 'auditorio',
    label: 'Auditório',
    bgHex: '#111113',
    primaryHex: '#f9fafb',
    accentHex: '#ff6b81',
    mutedHex: '#a6a6b2',
    isDark: true,
    monochrome: false,
    usageNote: 'Campo escuro nativo: painel de palco, kit digital e aba em modo escuro.',
  },
  {
    id: 'carmim',
    label: 'Carmim',
    bgHex: '#b81d38',
    primaryHex: '#fafafa',
    accentHex: '#fafafa',
    mutedHex: '#ffe0e6',
    isDark: true,
    monochrome: true,
    usageNote: 'Campo de acento: crachá, capa de compartilhamento e rodapé. Selo monocromático.',
  },
] as const

/* --------------------------------------------------------------- stamp scales */

export type DScaleId = '16' | '32' | '64' | '256' | 'wordmark'

export interface DScale {
  id: DScaleId
  label: string
  pixelSize: number
  isWordmark: boolean
  contextNote: string
}

export const D_SCALES: readonly DScale[] = [
  {
    id: '16',
    label: '16 px · favicon',
    pixelSize: 16,
    isWordmark: false,
    contextNote: 'Grade inteira, sem subpixel: aba de navegador e lista compacta.',
  },
  {
    id: '32',
    label: '32 px · selo de card',
    pixelSize: 32,
    isWordmark: false,
    contextNote: 'Escala 2×: canto de card de evento e cabeçalho de README.',
  },
  {
    id: '64',
    label: '64 px · avatar',
    pixelSize: 64,
    isWordmark: false,
    contextNote: 'Escala 4×: avatar quadrado do GitHub e perfil social.',
  },
  {
    id: '256',
    label: '256 px · crachá',
    pixelSize: 256,
    isWordmark: false,
    contextNote: 'Escala 16×: placa de parede e crachá impresso na recepção.',
  },
  {
    id: 'wordmark',
    label: 'Wordmark',
    pixelSize: 32,
    isWordmark: true,
    contextNote: 'Só tipografia: PixelOperator 700 com bloco final em acento, selo nunca ao lado.',
  },
] as const

/* --------------------------------------------------------------- palette rows */

export interface DTokenMode {
  hex: string
  pairing: string
  ratio: string
  grade: string
  ink: string
}

export interface DTokenRow {
  token: string
  role: string
  light: DTokenMode
  dark: DTokenMode
}

const SURFACE_TOKENS = new Set(['--vc-ground', '--vc-surface', '--vc-surface-deep'])

function tokenMode(hex: string, ground: string, modeInk: string, isSurface: boolean): DTokenMode {
  const fg = isSurface ? modeInk : hex
  const bg = isSurface ? hex : ground
  const ratio = contrastRatio(fg, bg)
  return {
    hex,
    pairing: isSurface ? 'tinta sobre esta cor' : 'esta cor sobre o fundo',
    ratio: `${ratio.toFixed(2)}:1`,
    grade: wcagGrade(ratio),
    ink: chipInk(hex),
  }
}

export const D_TOKEN_ROWS: readonly DTokenRow[] = PALETTE_TOKENS.map(row => ({
  token: row.token,
  role: row.role,
  light: tokenMode(row.lightHex, FAROL.light.ground, FAROL.light.ink, SURFACE_TOKENS.has(row.token)),
  dark: tokenMode(row.darkHex, FAROL.dark.ground, FAROL.dark.ink, SURFACE_TOKENS.has(row.token)),
}))

/* ------------------------------------------------------------- archive series */

export const D_ARCHIVE_SERIES = VARIANT_B_ARCHIVE_SERIES

/* ------------------------------------------------------------------ voice rows */

export interface DVoiceDiff {
  context: string
  doLine: string
  avoidLine: string
  origin: 'Almanaque' | 'Catálogo' | 'Crachá'
}

export const D_VOICE_DIFFS: readonly DVoiceDiff[] = [
  ...VOICE_RULES.map(row => ({
    context: row.context,
    doLine: row.doExample,
    avoidLine: row.avoidExample,
    origin: 'Almanaque' as const,
  })),
  ...VARIANT_B_COPY_DIFFS.map(row => ({
    context: row.context,
    doLine: row.prefer,
    avoidLine: row.avoid,
    origin: 'Catálogo' as const,
  })),
  {
    context: 'Etiqueta de evento',
    doLine: 'CFP aberto até 9 de dezembro de 2026',
    avoidLine: 'Anunciado',
    origin: 'Crachá',
  },
]

/* ------------------------------------------------------ share card short code */

/**
 * O canhoto carrega a informação do evento, não a da marca: as iniciais das três primeiras
 * palavras do nome mais o ano em que ele acontece ("DevOpsDays Recife 2026" → "DR-2026").
 * Derivado, nunca digitado: um evento novo no arquivo já nasce com o seu código, e o canhoto
 * não pode discordar do evento que ele nomeia.
 */
export function eventShortCode(name: string, startDate: string | null): string {
  const initials = name
    .split(/[\s/·—–-]+/)
    .filter(word => /^[A-Za-zÀ-ÖØ-öø-ÿ]/.test(word))
    .slice(0, 3)
    .map(word => word[0]!.toUpperCase())
    .join('')
  const year = (startDate ?? '').slice(0, 4) || (name.match(/\b(?:19|20)\d{2}\b/)?.[0] ?? '')
  return year ? `${initials}-${year}` : initials
}

/* ------------------------------------------------------------------ event tag */

/**
 * A tag on an event exists only when the reader can act on it, and the action is the CFP: an
 * announcement is not an action, so it gets no chip at all — not an empty one, not a reserved
 * slot. The wording is the site's own (`EventBadge`, kind `cfp` → "CFP aberto"); the deadline is
 * appended numeric and padded (`09/12/2026`) because a long month name wraps the tag onto a second
 * line in the card's narrow column. `null` means the caller renders nothing.
 */
export function cfpTagLabel(
  event: Pick<PrototypeEventItem, 'hasOpenCfp' | 'cfpEndDate' | 'cfpEndIso'>,
): string | null {
  if (!event.hasOpenCfp) return null
  const deadline = numericDeadline(event.cfpEndIso) ?? event.cfpEndDate
  return deadline ? `CFP aberto até ${deadline}` : 'CFP aberto'
}

/** `2026-12-09T23:59:00-03:00` → `09/12/2026`; anything unparsable falls back to the caller's label. */
function numericDeadline(iso: string | null | undefined): string | null {
  if (!iso) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!match) return null
  return `${match[3]}/${match[2]}/${match[1]}`
}

/* ------------------------------------------------------------- event banners */

/**
 * O card de evento segue a anatomia do card aprovado do site: banner quando o evento tem um, card de
 * texto quando não tem. O arquivo de imagem fica em `public/prototype/brand/` como as demais provas
 * do guia — nunca por hotlink — e o crédito acompanha o arquivo, porque a foto é do evento.
 *
 * O DevOpsDays Vitória 2027 é o único evento com CFP aberto hoje (chamada até 9 de dezembro de 2026)
 * e o único cujo banner não estava copiado: o arquivo veio da imagem oficial do evento em
 * devopsdays.org, 600×751, e por isso entra na regra de letterbox do site (retrato fica contido).
 */
export interface DCardBanner {
  src: string
  alt: string
  credit: string
}

export const D_CARD_BANNERS: Record<string, DCardBanner> = {
  '/events/2026/tdc-experience-porto-alegre-2026': {
    src: '/prototype/brand/tdc-poa-2026.jpg',
    alt: 'Imagem oficial do TDC 2026',
    credit: 'thedevconf.com.br',
  },
  '/events/2027/devopsdays-vitoria-2027': {
    src: '/prototype/brand/devopsdays-vitoria-2027.webp',
    alt: 'Selo do DevOpsDays Vitória 2027: um morango desenhado à mão, com o nome do evento ao lado',
    credit: 'devopsdays.org',
  },
}

/* ------------------------------------------------------------- badge anatomy */

export interface DBadgePart {
  part: string
  coords: string
  note: string
}

export const D_BADGE_PARTS: readonly DBadgePart[] = [
  {
    part: 'Haste do E',
    coords: 'x=1..3 · y=1..12',
    note: 'Coluna de 2 px que sustenta o E e garante leitura em 16 px.',
  },
  {
    part: 'Braço do T',
    coords: 'x=7..14 · y=4..5',
    note: 'Travessa superior do T ocupando a metade direita da grade.',
  },
  {
    part: 'Intertravamento',
    coords: 'x=7..9 · y=4..9',
    note: 'O E e o T se encaixam em dois pixels: um selo, não duas letras.',
  },
  {
    part: 'Canal aberto',
    coords: 'x=6 · y=1..14',
    note: 'Uma coluna vazia separa as letras sem que elas se toquem.',
  },
] as const
