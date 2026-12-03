/**
 * The share cards' data and layout, without a renderer.
 *
 * `scripts/og/card.ts` decides who gets a card and what it says; `svg.ts` draws
 * it. Both are pure — the only thing a test cannot do here is rasterise — so
 * every number in the card's box model is asserted against a stub font whose
 * advance is exactly 0.5em, which is what makes a wrap and a baseline
 * predictable without loading PixelOperator or IBM Plex Mono.
 */

import { describe, expect, it } from 'vitest'

import {
  CARD_DIR,
  HOME_CLAIM,
  HOME_DARK_FILE,
  HOME_LIGHT_FILE,
  HOME_LIGHT_URL,
  LEGACY_DEFAULT_FILE,
  cardSegment,
  cfpTag,
  dateLabel,
  ellipsize,
  eventCard,
  eventCardFile,
  eventCardUrl,
  fitTitle,
  formatLabel,
  hasShareCard,
  placeLabel,
  shortCode,
  stripUnsupported,
  wrapText,
  type CardEventSource,
} from '../scripts/og/card'
import {
  BADGE,
  CARD,
  PALETTES,
  buildEventCardSvg,
  buildHomeCardSvg,
  type CardFaces,
  type FontFace,
} from '../scripts/og/svg'

/** 2026-12-03T15:00Z — the day the corpus was last built, and a fixed "now". */
const NOW = new Date('2026-12-03T15:00:00Z')

/** A face whose every glyph is 0.5em, so wrapping maths is legible by hand. */
function stubFace(family: string, weight: number, advance = 0.5): FontFace {
  return {
    family,
    weight,
    ascent: 0.8,
    descent: 0.2,
    width: (text, size) => [...text].length * advance * size,
    supports: () => true,
  }
}

const FACES: CardFaces = {
  display: stubFace('Pixel Operator', 700),
  body: stubFace('IBM Plex Mono', 400, 0.6),
  bodyStrong: stubFace('IBM Plex Mono SemiBold', 600, 0.6),
}

function event(overrides: Partial<CardEventSource> = {}): CardEventSource {
  return {
    path: '/events/2027/devopsdays-vitoria-2027',
    name: 'DevOpsDays Vitória 2027',
    startDate: '2027-01-23',
    endDate: '2027-01-23',
    timezone: 'America/Sao_Paulo',
    format: 'in-person',
    city: 'Vitória',
    state: 'ES',
    c4p: null,
    ...overrides,
  }
}

describe('who gets a card', () => {
  it('gives a future event its own card', () => {
    const card = eventCard(event(), NOW)
    expect(card).not.toBeNull()
    expect(card!.file).toBe(`${CARD_DIR}/devopsdays-vitoria-2027.png`)
    expect(card!.url).toBe('/og/devopsdays-vitoria-2027.png')
  })

  it('gives none to an event whose last day is behind it', () => {
    expect(eventCard(event({ startDate: '2026-11-16', endDate: '2026-11-16' }), NOW)).toBeNull()
  })

  it('drops the card once the event day itself is over', () => {
    // An event with no end date ends at its start: 12:00Z on the day.
    const day = { startDate: '2026-12-03', endDate: null }
    expect(hasShareCard(day, new Date('2026-12-03T09:00:00Z'))).toBe(true)
    expect(hasShareCard(day, new Date('2026-12-03T15:00:00Z'))).toBe(false)
  })

  it('gives one to an announced event, which has not happened yet', () => {
    const card = eventCard(event({ startDate: null, endDate: null, c4p: null }), NOW)
    expect(card!.badge.date).toBe('Datas a confirmar')
    expect(card!.badge.month).toBe('Datas a confirmar')
  })

  it('names the file after the content path, never after the frontmatter slug', () => {
    expect(cardSegment('/events/2026/ace-summit-2026')).toBe('ace-summit-2026')
    expect(cardSegment('/events/2026/ace-summit-2026/')).toBe('ace-summit-2026')
    expect(eventCardFile('ace-summit-2026')).toBe('public/og/ace-summit-2026.png')
    expect(eventCardUrl('ace-summit-2026')).toBe('/og/ace-summit-2026.png')
  })

  it('keeps the home cards at fixed paths, light and dark', () => {
    expect(HOME_LIGHT_FILE).toBe('public/og/home-light.png')
    expect(HOME_DARK_FILE).toBe('public/og/home-dark.png')
    expect(HOME_LIGHT_URL).toBe('/og/home-light.png')
    // The path the head defaults and the event page fallback already use.
    expect(LEGACY_DEFAULT_FILE).toBe('public/img/og-default.png')
  })
})

describe('what the badge says', () => {
  it('carries the event, its format, date, place, month and code', () => {
    const card = eventCard(event(), NOW)!
    expect(card.badge).toEqual({
      name: 'DevOpsDays Vitória 2027',
      format: 'Presencial',
      date: '23 de janeiro de 2027',
      place: 'Vitória, ES',
      cfp: null,
      month: 'Janeiro de 2027',
      code: 'DV-2027',
    })
  })

  it('writes a multi-day range out in words, like the page does', () => {
    expect(dateLabel({ startDate: '2026-12-03', endDate: '2026-12-04' })).toBe('3 a 4 de dezembro de 2026')
  })

  it('says Online for an online event instead of a city that is not a venue', () => {
    expect(placeLabel({ format: 'online', city: 'Blumenau', state: 'SC' })).toBe('Online')
    expect(placeLabel({ format: 'in-person', city: 'Santos', state: 'SP' })).toBe('Santos, SP')
    expect(placeLabel({ format: 'in-person', city: null, state: null })).toBe('Local a definir')
  })

  it('uses the site badge vocabulary for the three formats', () => {
    expect(formatLabel('in-person')).toBe('Presencial')
    expect(formatLabel('online')).toBe('Online')
    expect(formatLabel('hybrid')).toBe('Híbrido')
    expect(formatLabel(null)).toBe('Presencial')
  })

  it('tags the CFP only while the call is open, with the site’s wording', () => {
    const open = event({ c4p: { startDate: '2026-11-01', endDate: '2026-12-09' } })
    expect(cfpTag(open, NOW)).toBe('CFP aberto até 09/12/2026')
    const closed = event({ c4p: { startDate: '2026-09-01', endDate: '2026-10-01' } })
    expect(cfpTag(closed, NOW)).toBeNull()
    expect(eventCard(open, NOW)!.badge.cfp).toBe('CFP aberto até 09/12/2026')
  })

  it('builds the stub code from initials and the edition year', () => {
    expect(shortCode('DevOpsDays Vitória 2027', '2027-01-23')).toBe('DV-2027')
    // A word that starts with a digit is not an initial, so the code comes from the words that are.
    expect(shortCode('307 Temporary Security Conference 2026', '2026-12-05')).toBe('TSC-2026')
    expect(shortCode('Meetup Codecon', null)).toBe('MC')
    expect(shortCode('DevOpsDays Vitória', '2027-01-23')).toBe('DV-2027')
  })
})

describe('text that the faces cannot draw', () => {
  it('drops an emoji instead of printing a tofu box', () => {
    const name = '🎉 Confraternização das Comunidades'
    const supported = (codePoint: number) => codePoint < 0x1f000
    expect(stripUnsupported(name, supported)).toBe('Confraternização das Comunidades')
    expect(stripUnsupported('ok', supported)).toBe('ok')
  })
})

describe('wrapping and fitting the event name', () => {
  // 0.5em advance: at size 10 a character is 5 units wide, so 100 units hold 20.
  const measure = { width: (text: string, size: number) => [...text].length * 0.5 * size }
  const width = (text: string, size: number) => measure.width(text, size)

  it('wraps on words and never exceeds the width', () => {
    const lines = wrapText('DevOpsDays Vitória 2027', measure, 10, 100)
    expect(lines).toEqual(['DevOpsDays Vitória', '2027'])
    for (const line of lines) expect(width(line, 10)).toBeLessThanOrEqual(100)
  })

  it('breaks a word that is wider than the line', () => {
    const lines = wrapText('Confraternizacao', measure, 10, 50)
    expect(lines).toEqual(['Confratern', 'izacao'])
    for (const line of lines) expect(width(line, 10)).toBeLessThanOrEqual(50)
  })

  it('keeps the largest size that fits, and the whole name with it', () => {
    const fit = fitTitle('DevOpsDays Vitória 2027', measure, {
      maxWidth: 400,
      maxHeight: 1000,
      lineHeight: 1,
      sizes: [64, 32],
    })
    expect(fit.size).toBe(64)
    expect(fit.truncated).toBe(false)
    expect(fit.lines.join(' ')).toBe('DevOpsDays Vitória 2027')
  })

  it('steps down the ladder when the name would need more lines than the box has', () => {
    const long = 'Construindo IA em Escala da Engenharia ao Impacto no Cliente'
    const fit = fitTitle(long, measure, {
      maxWidth: 400,
      maxHeight: 1000,
      lineHeight: 1,
      maxLines: 3,
      sizes: [64, 32],
    })
    // 400 units hold 12 characters at 64 and 25 at 32.
    expect(fit.size).toBe(32)
    expect(fit.truncated).toBe(false)
    expect(fit.lines.length).toBeLessThanOrEqual(3)
    expect(fit.lines.join(' ')).toBe(long)
  })

  it('steps down when the height, not the line count, is what overflows', () => {
    const fit = fitTitle('DevOpsDays Vitória 2027', measure, {
      maxWidth: 400,
      maxHeight: 70,
      lineHeight: 1,
      sizes: [64, 32],
    })
    expect(fit.size).toBe(32)
    expect(fit.lines.length * fit.size * 1).toBeLessThanOrEqual(70)
  })

  it('cuts with an ellipsis only when even the smallest step overflows', () => {
    const long = 'Construindo IA em Escala da Engenharia ao Impacto no Cliente'
    const fit = fitTitle(long, measure, {
      maxWidth: 100,
      maxHeight: 200,
      lineHeight: 1,
      maxLines: 1,
      sizes: [20, 10],
    })
    expect(fit.truncated).toBe(true)
    expect(fit.lines).toHaveLength(1)
    expect(fit.lines[0]!.endsWith('…')).toBe(true)
    expect(width(fit.lines[0]!, fit.size)).toBeLessThanOrEqual(100)
    // The line is cut even though it would fit on its own: the rest was dropped.
    expect(fit.lines[0]).toBe('Construindo IA em…')
  })

  it('ellipsizes to the width it is given', () => {
    const cut = ellipsize('Confraternização', measure, 10, 60)
    expect(width(cut, 10)).toBeLessThanOrEqual(60)
    expect(cut.endsWith('…')).toBe(true)
    expect(ellipsize('Curto', measure, 10, 60)).toBe('Curto')
  })
})

describe('the drawn card', () => {
  it('is 1200×630 with the wordmark, the domain and the badge at 73% of the height', () => {
    const svg = buildEventCardSvg({ card: eventCard(event(), NOW)!, palette: PALETTES.light, faces: FACES })
    expect(svg).toContain(`width="${CARD.width}" height="${CARD.height}"`)
    expect(CARD).toEqual({ width: 1200, height: 630 })
    expect(svg).toContain('Eventos Tech')
    expect(svg).toContain('eventos.cadumagalhaes.dev')
    expect(svg).toContain('DevOpsDays Vitória 2027')
    expect(svg).toContain('Presencial')
    expect(svg).toContain('23 de janeiro de 2027')
    expect(svg).toContain('DV-2027')
    expect(svg).toContain(`scale(${BADGE.share})`)

    // The field is the ground, the wordmark block and the format are the accent.
    expect(svg).toContain(`fill="${PALETTES.light.field}"`)
    expect(svg).toContain(`fill="${PALETTES.light.accent}"`)
  })

  it('draws the CFP tag only when the call is open', () => {
    const open = buildEventCardSvg({
      card: eventCard(event({ c4p: { startDate: '2026-11-01', endDate: '2026-12-09' } }), NOW)!,
      palette: PALETTES.light,
      faces: FACES,
    })
    expect(open).toContain('CFP aberto até 09/12/2026')

    const closed = buildEventCardSvg({ card: eventCard(event(), NOW)!, palette: PALETTES.light, faces: FACES })
    expect(closed).not.toContain('CFP aberto')
  })

  it('keeps the home card free of an event and of any count', () => {
    const svg = buildHomeCardSvg({ palette: PALETTES.dark, faces: FACES })
    expect(svg).toContain(`fill="${PALETTES.dark.field}"`)
    expect(svg).toContain(`fill="${PALETTES.dark.fieldInk}"`)
    for (const line of HOME_CLAIM) expect(svg).toContain(line)
    // The claim's last line is the card's second accent, and nothing else is.
    expect(svg).toContain(`fill="${PALETTES.dark.accent}"`)
    expect(svg).not.toContain('scale(')
    expect(svg).not.toMatch(/\d+ eventos?/)
  })

  it('escapes XML so a name with an ampersand cannot break the document', () => {
    const svg = buildEventCardSvg({
      card: eventCard(event({ name: 'Data & Cloud <2027>' }), NOW)!,
      palette: PALETTES.light,
      faces: FACES,
    })
    expect(svg).toContain('Data &amp; Cloud &lt;2027&gt;')
    expect(svg).not.toContain('<2027>')
  })
})
