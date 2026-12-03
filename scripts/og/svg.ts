/**
 * The two share cards, drawn as SVG on the brand guide's own grid.
 *
 * Why a hand-built SVG instead of a layout engine: the card is fixed at
 * 1200×630 with absolute boxes, and both faces are fixed-advance (PixelOperator
 * advances per glyph, IBM Plex Mono is 0.6em throughout), so wrapping and
 * centring are arithmetic over the fonts' real advances. Satori would add a
 * second dependency and a layout pass to recompute numbers that are already
 * known, and a version bump could silently reflow every card.
 *
 * Every number below is the prototype's (`VariantD.vue`, `.vd-og*`), in the
 * badge's own units: the badge is a 1200×630 layout scaled to 73% of the card,
 * so `BADGE_BOX` uses the same coordinates as the prototype's CSS.
 */

import {
  fitTitle,
  HOME_CLAIM,
  SITE_DOMAIN,
  stripUnsupported,
  type EventCard,
  type TextMeasure,
} from './card'

/** A face as the layout needs it: metrics for baselines, advances for wrapping. */
export interface FontFace extends TextMeasure {
  /** Family name as the font names itself — resvg matches on this, not on the CSS alias. */
  family: string
  weight: number
  /** Ascent and descent as fractions of the em, from the font's hhea metrics. */
  ascent: number
  descent: number
  /** False when the face has no glyph for this code point. */
  supports(codePoint: number): boolean
}

export interface CardFaces {
  /** PixelOperator Bold: wordmark, claim, event name, stub code. */
  display: FontFace
  /** IBM Plex Mono Regular: domain, place, month. */
  body: FontFace
  /** IBM Plex Mono SemiBold: format, date, CFP tag. */
  bodyStrong: FontFace
}

/**
 * The two polarities, copied from the Farol palette in `app/assets/css/main.css`
 * (`:root` and `.dark`): field = ground, paper = surface, band = surfaceDeep, so
 * the badge keeps the one-step lift the site's panels have. Changing a token
 * there means changing this table, which is why the values are here in full
 * rather than read from the stylesheet at build.
 */
export interface CardPalette {
  field: string
  fieldInk: string
  paper: string
  band: string
  slot: string
  ink: string
  muted: string
  accent: string
  onAccent: string
  outside: string
}

export const PALETTES: Record<'light' | 'dark', CardPalette> = {
  light: {
    field: '#fafafa',
    fieldInk: '#111113',
    paper: '#efeff1',
    band: '#e2e2e6',
    slot: '#fafafa',
    ink: '#111113',
    muted: '#46464f',
    accent: '#b81d38',
    onAccent: '#fafafa',
    outside: '#fafafa',
  },
  dark: {
    field: '#111113',
    fieldInk: '#f9fafb',
    paper: '#1b1b1f',
    band: '#26262c',
    slot: '#111113',
    ink: '#f9fafb',
    muted: '#a6a6b2',
    accent: '#ff6b81',
    onAccent: '#111113',
    outside: '#111113',
  },
}

export type PaletteName = keyof typeof PALETTES

/* ----------------------------------------------------------------- the field */

export const CARD = { width: 1200, height: 630 } as const

/** The brand corners: wordmark top-left, domain bottom-left (brand guide, share card). */
export const FIELD = {
  marginX: 36,
  wordmarkTop: 34,
  wordmarkSize: 42,
  domainBottom: 30,
  domainSize: 20,
  claimSize: 92,
  claimLineHeight: 1.1,
  claimMaxWidth: 1060,
} as const

/**
 * The badge lies on the field at 73% of its height, seated to the right with a
 * 32 px inset — the prototype's `.vd-og-badge { right: 32 }`. The brief's "17 px
 * of slack" is the only number in it the prototype does not carry; the inset is
 * one constant here, so flipping it is a one-line change.
 */
export const BADGE = {
  share: 0.73,
  insetRight: 32,
} as const

/* ----------------------------------------------------------------- the badge */

const BADGE_BOX = { width: 1200, height: 630 } as const
const BORDER = 4
const SLOT = { padTop: 20, padX: 28, padBottom: 14, width: 160, height: 26, border: 4 } as const
const SLOTBAR_HEIGHT = SLOT.padTop + SLOT.height + SLOT.padBottom
const FRAME = { y: BORDER + SLOTBAR_HEIGHT, height: BADGE_BOX.height - BORDER * 2 - SLOTBAR_HEIGHT }
const STUB = { width: 360, tear: 5, padTop: 36, padX: 24 } as const
const BODY = { width: BADGE_BOX.width - BORDER * 2 - STUB.width - STUB.tear }
const BODY_PAD = { top: 40, x: 44, bottom: 40 } as const
const STAMP = 180
const GAP = { row: 20, footRow: 12, footColumn: 20, tag: 24 } as const
const NAME = { size: 64, lineHeight: 1.06, maxLines: 3 } as const
const META = { size: 30, lineHeight: 1.4, gap: 20 } as const
const TAG = { size: 24, lineHeight: 1.25, padX: 18, padY: 8 } as const
const MONTH = { size: 22, lineHeight: 1.3 } as const
const CODE = { size: 42, lineHeight: 1 } as const
const NOTCH = { size: 28, insetX: 16.5, insetY: 4, border: 4 } as const

/**
 * The seal — the on-air microphone on its 16×16 grid — exactly as
 * `app/components/BrandSeal.vue` draws it (and `public/brand/seal-mic.svg`).
 * Accent is painted last so the signal light sits inside the capsule.
 */
const SEAL_PRIMARY = [
  [6, 1, 4, 7],
  [4, 6, 1, 4],
  [11, 6, 1, 4],
  [5, 10, 6, 1],
  [7, 11, 2, 2],
  [5, 13, 6, 2],
] as const
const SEAL_ACCENT = [
  [7, 3, 2, 2],
] as const

/* --------------------------------------------------------------- primitives */

/** Two decimals is below a device pixel at this scale and keeps the SVG diffable. */
function n(value: number): string {
  return String(Number(value.toFixed(2)))
}

function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function rect(x: number, y: number, width: number, height: number, fill: string): string {
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" fill="${fill}"/>`
}

/** Distance from the top of a `lineHeight`-tall line box to the baseline. */
function baseline(face: FontFace, size: number, lineHeight: number): number {
  return ((lineHeight - (face.ascent + face.descent)) / 2 + face.ascent) * size
}

/** Height of one line box, so stacked lines can be placed without guessing. */
function lineBox(face: FontFace, size: number, lineHeight: number): number {
  return size * lineHeight
}

interface TextOptions {
  x: number
  y: number
  size: number
  face: FontFace
  fill: string
  anchor?: 'start' | 'middle' | 'end'
}

function text(content: string, options: TextOptions): string {
  const anchor = options.anchor && options.anchor !== 'start' ? ` text-anchor="${options.anchor}"` : ''
  return `<text x="${n(options.x)}" y="${n(options.y)}" font-family="${esc(options.face.family)}" font-size="${n(options.size)}" font-weight="${options.face.weight}"${anchor} fill="${options.fill}">${esc(content)}</text>`
}

/** Keeps only what the face can draw, so an emoji never reaches the renderer. */
function drawable(content: string, face: FontFace): string {
  return stripUnsupported(content, codePoint => face.supports(codePoint))
}

function seal(x: number, y: number, size: number, palette: CardPalette): string {
  const unit = size / 16
  const paint = (boxes: readonly (readonly [number, number, number, number])[], fill: string) =>
    boxes
      .map(([rx, ry, rw, rh]) => rect(x + rx * unit, y + ry * unit, rw * unit, rh * unit, fill))
      .join('')
  return paint(SEAL_PRIMARY, palette.ink) + paint(SEAL_ACCENT, palette.accent)
}

/**
 * The wordmark: `palco.dev` in PixelOperator Bold plus the square accent block
 * that closes it, 0.36em a side and 0.08em after the last glyph with its bottom
 * on the baseline — the numbers `BrandWordmark.vue` sets (the handoff's block
 * size), measured on the real advances, so card and site print the same mark.
 */
function wordmark(faces: CardFaces, palette: CardPalette): string {
  const size = FIELD.wordmarkSize
  const top = FIELD.wordmarkTop
  const base = top + baseline(faces.display, size, 1)
  const width = faces.display.width('palco.dev', size)
  const block = size * 0.36
  const gap = size * 0.08
  return (
    text('palco.dev', {
      x: FIELD.marginX,
      y: base,
      size,
      face: faces.display,
      fill: palette.fieldInk,
    })
    + rect(FIELD.marginX + width + gap, base - block, block, block, palette.accent)
  )
}

/** The domain, bottom-left, in the mono face: the card's only address. */
function domain(faces: CardFaces, palette: CardPalette): string {
  const size = FIELD.domainSize
  const boxBottom = CARD.height - FIELD.domainBottom
  const base = boxBottom - lineBox(faces.body, size, 1.3) + baseline(faces.body, size, 1.3)
  return text(SITE_DOMAIN, {
    x: FIELD.marginX,
    y: base,
    size,
    face: faces.body,
    fill: palette.fieldInk,
  })
}

/* -------------------------------------------------------------- home card */

/**
 * The home card: the same field without an event. No badge, no counts — a
 * number in a shared preview is wrong the next day. The claim carries the
 * card's second accent, on its last line.
 */
export function buildHomeCardSvg(options: {
  palette: CardPalette
  faces: CardFaces
}): string {
  const { palette, faces } = options
  const size = FIELD.claimSize
  const lineHeight = FIELD.claimLineHeight
  const lines = HOME_CLAIM.map(line => drawable(line, faces.display))

  const blockHeight = lines.length * lineBox(faces.display, size, lineHeight)
  const blockTop = (CARD.height - blockHeight) / 2

  const claims = lines
    .map((line, index) => {
      const lineTop = blockTop + index * lineBox(faces.display, size, lineHeight)
      return text(line, {
        x: FIELD.marginX,
        y: lineTop + baseline(faces.display, size, lineHeight),
        size,
        face: faces.display,
        fill: index === lines.length - 1 ? palette.accent : palette.fieldInk,
      })
    })
    .join('')

  return svgRoot(
    palette,
    wordmark(faces, palette) + claims + domain(faces, palette),
  )
}

/* ------------------------------------------------------------- event card */

interface FootLine {
  text: string
  /** The date and the tag are semibold, the place is not: `EventBadge`'s vocabulary, typed. */
  strong: boolean
  x: number
  /** Which line box of the meta column the string sits on: the place shares the date's when it fits. */
  line: number
}

interface FootRow {
  height: number
  /** Lines of the meta column, top to bottom. */
  lines: FootLine[]
  /** Right-aligned call to action, on its own or beside the meta. */
  tag: { text: string, width: number, height: number } | null
}

/**
 * The badge's bottom block. Date and place share a row while they fit, the CFP
 * tag sits to their right while it fits, otherwise it wraps to its own row at
 * the right edge — the prototype's `flex-wrap` + `margin-left: auto`.
 */
function footRows(badge: EventCard['badge'], faces: CardFaces, innerWidth: number, innerX: number): FootRow[] {
  const date = drawable(badge.date, faces.bodyStrong)
  const place = drawable(badge.place, faces.body)
  const dateWidth = faces.bodyStrong.width(date, META.size)
  const placeWidth = faces.body.width(place, META.size)

  // A date is set semibold and a place regular, so each is measured in its own face.
  const metaTogether = dateWidth + META.gap + placeWidth <= innerWidth
  const metaLines: FootLine[] = metaTogether
    ? [
        { text: date, strong: true, x: innerX, line: 0 },
        { text: place, strong: false, x: innerX + dateWidth + META.gap, line: 0 },
      ]
    : [
        { text: date, strong: true, x: innerX, line: 0 },
        { text: place, strong: false, x: innerX, line: 1 },
      ]
  const metaWidth = metaTogether ? dateWidth + META.gap + placeWidth : Math.max(dateWidth, placeWidth)
  const metaLinesUsed = metaLines.length ? Math.max(...metaLines.map(line => line.line)) + 1 : 0
  const metaHeight = metaLinesUsed * lineBox(faces.body, META.size, META.lineHeight)

  if (!badge.cfp) {
    return [{ height: metaHeight, lines: metaLines, tag: null }]
  }

  const tagText = drawable(badge.cfp, faces.bodyStrong)
  const tag = {
    text: tagText,
    width: Math.ceil(faces.bodyStrong.width(tagText, TAG.size)) + TAG.padX * 2,
    height: TAG.padY * 2 + lineBox(faces.bodyStrong, TAG.size, TAG.lineHeight),
  }

  const beside = metaTogether && metaWidth + GAP.tag + tag.width <= innerWidth
  if (beside) return [{ height: Math.max(metaHeight, tag.height), lines: metaLines, tag }]

  return [
    { height: metaHeight, lines: metaLines, tag: null },
    { height: tag.height, lines: [], tag },
  ]
}

/** The badge's left column: seal and format on top, the name in the middle, the facts below. */
function bodyColumn(badge: EventCard['badge'], faces: CardFaces, palette: CardPalette): string {
  const innerX = BORDER + BODY_PAD.x
  const innerRight = BORDER + BODY.width - BODY_PAD.x
  const innerTop = FRAME.y + BODY_PAD.top
  const innerBottom = FRAME.y + FRAME.height - BODY_PAD.bottom
  const innerWidth = innerRight - innerX

  const name = drawable(badge.name, faces.display)
  const format = drawable(badge.format, faces.bodyStrong)

  const rows = footRows(badge, faces, innerWidth, innerX)
  const footHeight = rows.reduce(
    (total, row, index) => total + row.height + (index > 0 ? GAP.footRow : 0),
    0,
  )

  const bandTop = innerTop + STAMP + GAP.row
  const bandBottom = innerBottom - footHeight - GAP.row
  const bandHeight = Math.max(0, bandBottom - bandTop)

  const title = fitTitle(name, faces.display, {
    maxWidth: innerWidth,
    maxHeight: bandHeight,
    lineHeight: NAME.lineHeight,
    maxLines: NAME.maxLines,
  })

  const titleHeight = title.lines.length * lineBox(faces.display, title.size, NAME.lineHeight)
  const titleTop = bandTop + Math.max(0, (bandHeight - titleHeight) / 2)

  const parts: string[] = [
    seal(innerX, innerTop, STAMP, palette),
    text(format, {
      x: innerRight,
      y: innerTop + baseline(faces.bodyStrong, META.size, 1.3),
      size: META.size,
      face: faces.bodyStrong,
      fill: palette.accent,
      anchor: 'end',
    }),
  ]

  title.lines.forEach((line, index) => {
    const lineTop = titleTop + index * lineBox(faces.display, title.size, NAME.lineHeight)
    parts.push(text(line, {
      x: innerX,
      y: lineTop + baseline(faces.display, title.size, NAME.lineHeight),
      size: title.size,
      face: faces.display,
      fill: palette.ink,
    }))
  })

  // The foot stacks upward from the body's bottom edge.
  let cursor = innerBottom
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index]!
    const rowTop = cursor - row.height
    parts.push(...paintFootRow(row, { innerRight, rowTop, faces, palette }))
    cursor = rowTop - GAP.footRow
  }

  return parts.join('')
}

/** One foot row: meta lines on the left, the tag pinned to the right and the bottom. */
function paintFootRow(
  row: FootRow,
  box: { innerRight: number, rowTop: number, faces: CardFaces, palette: CardPalette },
): string[] {
  const { faces, palette, innerRight, rowTop } = box
  const parts: string[] = []

  row.lines.forEach((line) => {
    const face = line.strong ? faces.bodyStrong : faces.body
    const lineTop = rowTop + line.line * lineBox(face, META.size, META.lineHeight)
    parts.push(text(line.text, {
      x: line.x,
      y: lineTop + baseline(face, META.size, META.lineHeight),
      size: META.size,
      face,
      fill: line.strong ? palette.ink : palette.muted,
    }))
  })

  if (!row.tag) return parts

  const x = innerRight - row.tag.width
  const y = rowTop + row.height - row.tag.height
  parts.push(rect(x, y, row.tag.width, row.tag.height, palette.accent))
  parts.push(text(row.tag.text, {
    x: x + row.tag.width - TAG.padX,
    y: y + TAG.padY + baseline(faces.bodyStrong, TAG.size, TAG.lineHeight),
    size: TAG.size,
    face: faces.bodyStrong,
    fill: palette.onAccent,
    anchor: 'end',
  }))
  return parts
}

/** The stub: the event's own month and code, behind a dashed tear line. */
function stubColumn(badge: EventCard['badge'], faces: CardFaces, palette: CardPalette): string {
  const x = BORDER + BODY.width
  const top = FRAME.y
  const bottom = FRAME.y + FRAME.height
  const innerX = x + STUB.tear + STUB.padX

  const month = drawable(badge.month, faces.body)
  const code = drawable(badge.code, faces.display)

  const monthTop = top + STUB.padTop
  const codeBottom = bottom - STUB.padTop

  const parts = [
    rect(x, top, STUB.width + STUB.tear, FRAME.height, palette.band),
    // The tear line, dashed in the card's own muted tone.
    `<line x1="${n(x + STUB.tear / 2)}" y1="${n(top)}" x2="${n(x + STUB.tear / 2)}" y2="${n(bottom)}" stroke="${palette.muted}" stroke-width="${n(STUB.tear)}" stroke-dasharray="14 10"/>`,
    text(month, {
      x: innerX,
      y: monthTop + baseline(faces.body, MONTH.size, MONTH.lineHeight),
      size: MONTH.size,
      face: faces.body,
      fill: palette.muted,
    }),
    text(code, {
      x: innerX,
      y: codeBottom - lineBox(faces.display, CODE.size, CODE.lineHeight) + baseline(faces.display, CODE.size, CODE.lineHeight),
      size: CODE.size,
      face: faces.display,
      fill: palette.ink,
    }),
  ]

  return parts.join('')
}

/**
 * The die-cut where the tear line meets the badge's edge: a 28u square in the
 * field's own colour, open at the bottom, so the badge reads as a punched card.
 * It is painted after the badge, which is what lets it cover the border below.
 */
function notch(badgeX: number, badgeY: number, scale: number, palette: CardPalette): string {
  const x = BORDER + BODY.width + STUB.tear - NOTCH.insetX
  const bottom = FRAME.y + FRAME.height + NOTCH.insetY
  const top = bottom - NOTCH.size

  const box = (px: number, py: number, pw: number, ph: number, fill: string) =>
    rect(badgeX + px * scale, badgeY + py * scale, pw * scale, ph * scale, fill)

  return [
    box(x, top, NOTCH.size, NOTCH.size, palette.outside),
    box(x, top, NOTCH.size, NOTCH.border, palette.ink),
    box(x, top, NOTCH.border, NOTCH.size, palette.ink),
    box(x + NOTCH.size - NOTCH.border, top, NOTCH.border, NOTCH.size, palette.ink),
  ].join('')
}

/**
 * The event card: the brand field with the badge lying on it. Everything inside
 * the badge is drawn in the badge's own units and scaled once, so the 1200×630
 * anatomy in the code is the prototype's CSS verbatim.
 */
export function buildEventCardSvg(options: {
  card: EventCard
  palette: CardPalette
  faces: CardFaces
}): string {
  const { card, palette, faces } = options
  const height = CARD.height * BADGE.share
  const width = height * (BADGE_BOX.width / BADGE_BOX.height)
  const x = CARD.width - BADGE.insetRight - width
  const y = (CARD.height - height) / 2

  const paper = rect(0, 0, BADGE_BOX.width, BADGE_BOX.height, palette.paper)
  const border = `<rect x="${n(BORDER / 2)}" y="${n(BORDER / 2)}" width="${n(BADGE_BOX.width - BORDER)}" height="${n(BADGE_BOX.height - BORDER)}" fill="none" stroke="${palette.ink}" stroke-width="${n(BORDER)}"/>`

  const slotBar = rect(0, 0, BADGE_BOX.width, SLOTBAR_HEIGHT, palette.band)
  const slotX = (BADGE_BOX.width - SLOT.width) / 2
  const slotBox = rect(slotX, SLOT.padTop, SLOT.width, SLOT.height, palette.slot)
    + `<rect x="${n(slotX + SLOT.border / 2)}" y="${n(SLOT.padTop + SLOT.border / 2)}" width="${n(SLOT.width - SLOT.border)}" height="${n(SLOT.height - SLOT.border)}" fill="none" stroke="${palette.ink}" stroke-width="${n(SLOT.border)}"/>`

  const badge = [
    `<g transform="translate(${n(x)} ${n(y)}) scale(${BADGE.share})">`,
    paper,
    slotBar,
    slotBox,
    bodyColumn(card.badge, faces, palette),
    stubColumn(card.badge, faces, palette),
    border,
    '</g>',
  ].join('')

  return svgRoot(
    palette,
    wordmark(faces, palette) + badge + notch(x, y, BADGE.share, palette) + domain(faces, palette),
  )
}

/* ---------------------------------------------------------------- the shell */

function svgRoot(palette: CardPalette, children: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.width}" height="${CARD.height}" viewBox="0 0 ${CARD.width} ${CARD.height}">${rect(0, 0, CARD.width, CARD.height, palette.field)}${children}</svg>`
}
