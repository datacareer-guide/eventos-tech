/**
 * The data a share card carries, and the rule for who gets one.
 *
 * Nothing here touches SVGs, fonts or the filesystem: `scripts/og/svg.ts` draws
 * the card, `scripts/og-image.ts` writes it, `tests/og-card.test.ts` pins the
 * wording. Dates, CFP state and the event vocabulary are read from
 * `app/utils/event-time.ts` and `EventBadge.vue`, so a card can never invent a
 * phrase — or a date — the site does not already use.
 *
 * The rule (brand guide, share card): the home page gets a card, an event gets
 * one while it is still ahead. Once the last day is behind it the event gets no
 * card of its own — a count or a date that has passed ages badly in a shared
 * preview, which is the same reason the home card states no event count.
 */

import {
  DEFAULT_TIMEZONE,
  formatDateRange,
  formatMonthHeader,
  formatNumericDate,
  isC4pActive,
  isEventPast,
  isEventTbd,
  type EventTiming,
} from '../../app/utils/event-time'
import type { EventFormat } from '../../shared/event-schema'

/** An event as the card needs it. A `queryCollection('events')` row satisfies it. */
export interface CardEventSource extends EventTiming {
  /** Content path, e.g. `/events/2026/ace-summit-2026`. Its last segment names the file. */
  path: string
  /** The state printed next to the city. `EventTiming` tracks the city only. */
  state?: string | null
}

/** The place facts, which every event row has whether or not the type says so. */
export interface CardPlace {
  city?: string | null
  state?: string | null
  format?: EventFormat | null
}

export interface EventCardBadge {
  /** Event name, in PixelOperator. */
  name: string
  /** `Presencial` · `Online` · `Híbrido`. */
  format: string
  /** `16 de novembro de 2026`, or `Datas a confirmar` for an announced event. */
  date: string
  /** `São Paulo, SP` · `Online` · `Local a definir`. */
  place: string
  /** `CFP aberto até 09/12/2026` while the call is open, else null. */
  cfp: string | null
  /** The stub's month: `Novembro de 2026`. */
  month: string
  /** The stub's code: `AS-2026`. */
  code: string
}

export interface EventCard {
  kind: 'event'
  /** Last segment of the content path, which is also the file name of the card. */
  segment: string
  /** Repo-relative output path. */
  file: string
  /** Absolute URL path the pages reference. */
  url: string
  badge: EventCardBadge
}

export interface HomeCard {
  kind: 'home'
  /** The claim, one entry per line; the last line carries the accent. */
  claim: readonly string[]
}

/** The claim is the page's own subject, not a slogan, and holds no number. */
export const HOME_CLAIM: readonly [string, string] = ['Eventos de tecnologia', 'no Brasil.']

/** The domain printed in the card's bottom-left corner. */
export const SITE_DOMAIN = 'eventos.cadumagalhaes.dev'

/** Where the cards live, repo-relative. `public/` reaches `dist/` untouched. */
export const CARD_DIR = 'public/og'
export const HOME_LIGHT_FILE = `${CARD_DIR}/home-light.png`
export const HOME_DARK_FILE = `${CARD_DIR}/home-dark.png`
/**
 * The placeholder the old head default and the event page's fallback still point
 * at. It is the home card now, so `/img/og-default.png` keeps resolving.
 */
export const LEGACY_DEFAULT_FILE = 'public/img/og-default.png'

export const HOME_LIGHT_URL = '/og/home-light.png'
export const HOME_DARK_URL = '/og/home-dark.png'
export const LEGACY_DEFAULT_URL = '/img/og-default.png'

/** Last segment of a content path: `/events/2026/ace-summit-2026` -> `ace-summit-2026`. */
export function cardSegment(path: string): string {
  const trimmed = path.trim().replace(/\/+$/, '')
  return trimmed.slice(trimmed.lastIndexOf('/') + 1)
}

export function eventCardFile(segment: string): string {
  return `${CARD_DIR}/${segment}.png`
}

export function eventCardUrl(segment: string): string {
  return `/og/${segment}.png`
}

const FORMAT_LABELS: Record<EventFormat, string> = {
  'in-person': 'Presencial',
  online: 'Online',
  hybrid: 'Híbrido',
}

/** Same closed vocabulary as `EventBadge.vue`; an absent format reads as in-person. */
export function formatLabel(format?: EventFormat | null): string {
  return FORMAT_LABELS[format ?? 'in-person'] ?? FORMAT_LABELS['in-person']
}

/**
 * `São Paulo, SP`, the city alone when the state is unknown, and never an empty
 * line. An online event says `Online` even when the content names the city the
 * organisers sit in: a city on an online card reads as a venue.
 */
export function placeLabel(event: CardPlace): string {
  if (event.format === 'online') return 'Online'

  const parts = [event.city, event.state]
    .map(part => part?.trim())
    .filter((part): part is string => Boolean(part))
  if (parts.length) return parts.join(', ')
  return 'Local a definir'
}

/**
 * The stub's short code: up to three initials and the edition year, `AS-2026`.
 * A word that starts with a digit is not an initial (`307 Temporary Security`
 * reads `TSC`), and the year comes from the date, falling back to the name.
 */
export function shortCode(name: string, startDate?: string | null): string {
  const initials = name
    .split(/[\s/·—–-]+/)
    .filter(word => /^[A-Za-zÀ-ÖØ-öø-ÿ]/.test(word))
    .slice(0, 3)
    .map(word => [...word][0]!.toUpperCase())
    .join('')

  const fromDate = /^\d{4}/.test(startDate?.trim() ?? '') ? startDate!.trim().slice(0, 4) : ''
  const fromName = /\b(?:19|20)\d{2}\b/.exec(name)?.[0] ?? ''
  const year = fromDate || fromName
  return year ? `${initials}-${year}` : initials
}

/** The CFP tag, worded exactly like `EventBadge` (`CFP aberto até 09/12/2026`). */
export function cfpTag(event: EventTiming, now: Date): string | null {
  if (!isC4pActive(event.c4p, now)) return null
  const deadline = formatNumericDate(event.c4p?.endDate, event.timezone ?? DEFAULT_TIMEZONE)
  return deadline ? `CFP aberto até ${deadline}` : 'CFP aberto'
}

/**
 * The date line. An announced event has no date to print, and the page already
 * says `Datas a confirmar` for it — the card repeats the page, never `Data a
 * definir`, which would read as "we lost it".
 */
export function dateLabel(event: EventTiming): string {
  if (isEventTbd(event)) return 'Datas a confirmar'
  return formatDateRange(event.startDate, event.endDate, event.timezone ?? DEFAULT_TIMEZONE)
}

/** True while the event still deserves a card of its own. */
export function hasShareCard(event: EventTiming, now: Date): boolean {
  return !isEventPast(event, now)
}

/**
 * The card for an event, or null when it does not get one. `now` is a parameter
 * so a build is reproducible and a test can pin the day.
 */
export function eventCard(event: CardEventSource, now: Date): EventCard | null {
  if (!hasShareCard(event, now)) return null

  const segment = cardSegment(event.path)
  if (!segment) return null

  const name = event.name?.trim() || 'Evento'
  return {
    kind: 'event',
    segment,
    file: eventCardFile(segment),
    url: eventCardUrl(segment),
    badge: {
      name,
      format: formatLabel(event.format),
      date: dateLabel(event),
      place: placeLabel(event),
      cfp: cfpTag(event, now),
      month: isEventTbd(event)
        ? 'Datas a confirmar'
        : formatMonthHeader(event.startDate, event.timezone ?? DEFAULT_TIMEZONE),
      code: shortCode(name, event.startDate),
    },
  }
}

/* ------------------------------------------------------------------ text fit */

/** What wrapping needs from a font: the advance of a string at a size. */
export interface TextMeasure {
  width(text: string, size: number): number
}

export interface TitleFit {
  size: number
  lines: string[]
  /** True when the name did not fit the line budget at the smallest size. */
  truncated: boolean
}

export interface TitleFitOptions {
  maxWidth: number
  maxHeight: number
  lineHeight: number
  maxLines?: number
  /** Size ladder, largest first. The closed brand scale steps, made card-local. */
  sizes?: readonly number[]
}

/** The card's title ladder: the badge is 1200×630 scaled to 73%, so it has its own sizes. */
export const TITLE_SIZES: readonly number[] = [64, 52, 46, 36]

/**
 * Greedy wrap. A word wider than the line is broken by character, which is what
 * a long Portuguese event name would otherwise force into an overflow.
 */
export function wrapText(
  text: string,
  measure: TextMeasure,
  size: number,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (measure.width(candidate, size) <= maxWidth) {
      current = candidate
      continue
    }
    if (current) {
      lines.push(current)
    }
    if (measure.width(word, size) <= maxWidth) {
      current = word
      continue
    }
    let chunk = ''
    for (const char of word) {
      if (chunk && measure.width(chunk + char, size) > maxWidth) {
        lines.push(chunk)
        chunk = ''
      }
      chunk += char
    }
    current = chunk
  }

  if (current) lines.push(current)
  return lines.length ? lines : ['']
}

/**
 * `text` cut to `maxWidth` with a trailing ellipsis; unchanged when it already
 * fits. `force` marks a line that stays only because the lines after it were
 * dropped, and it must announce that even when the line itself is narrow.
 */
export function ellipsize(
  text: string,
  measure: TextMeasure,
  size: number,
  maxWidth: number,
  force = false,
): string {
  const ellipsis = '…'
  if (!force && measure.width(text, size) <= maxWidth) return text

  const chars = [...text]
  while (chars.length && measure.width(`${chars.join('')}${ellipsis}`, size) > maxWidth) {
    chars.pop()
  }
  const kept = chars.join('').trimEnd()
  return kept ? `${kept}${ellipsis}` : ellipsis
}

/**
 * The largest size on the ladder whose wrapped name fits the box, the whole
 * name or nothing: an event name is the one thing on the card that must not be
 * guessed at, so it shrinks before it is cut, and only cut when even the
 * smallest step overflows.
 */
export function fitTitle(text: string, measure: TextMeasure, options: TitleFitOptions): TitleFit {
  const maxLines = options.maxLines ?? 3
  const sizes = options.sizes ?? TITLE_SIZES
  const clean = text.replace(/\s+/g, ' ').trim()
  const smallest = sizes[sizes.length - 1] ?? 36

  let lastFit: TitleFit = { size: smallest, lines: [clean], truncated: false }

  for (const size of sizes) {
    const lines = wrapText(clean, measure, size, options.maxWidth)
    const fit: TitleFit = { size, lines, truncated: false }
    const fitsHeight = lines.length * size * options.lineHeight <= options.maxHeight
    if (lines.length <= maxLines && fitsHeight) return fit
    lastFit = fit
  }

  // Even the smallest step overflows: keep the lines the box can hold.
  const byHeight = Math.floor(options.maxHeight / (lastFit.size * options.lineHeight))
  const keep = Math.max(1, Math.min(maxLines, byHeight || 1))
  const lines = lastFit.lines.slice(0, keep)
  const tail = lines[lines.length - 1] ?? ''
  const dropped = lastFit.lines.length > lines.length
  lines[lines.length - 1] = ellipsize(tail, measure, lastFit.size, options.maxWidth, dropped)
  return { size: lastFit.size, lines, truncated: true }
}

/**
 * Drops the code points a face has no glyph for. One event name in the corpus
 * opens with 🎉 and PixelOperator cannot draw it; a card must lose the emoji,
 * not print a tofu box. Whitespace that the drop leaves behind collapses.
 */
export function stripUnsupported(
  text: string,
  supports: (codePoint: number) => boolean,
): string {
  let kept = ''
  for (const char of text) {
    if (char === '\n' || char === '\t') {
      kept += ' '
      continue
    }
    if (supports(char.codePointAt(0) ?? 0)) kept += char
  }
  return kept.replace(/\s+/g, ' ').trim()
}
