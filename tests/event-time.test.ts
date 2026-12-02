import { describe, expect, it } from 'vitest'

import {
  formatDateRange,
  formatMonthHeader,
  formatPrice,
  getTicketStatus,
  isC4pActive,
  isEventOngoing,
  isEventPast,
  isEventTbd,
  isEventUpcoming,
  parseEventDate,
  sanitizeExternalUrl,
  sortEventsForListing,
  type EventTiming,
} from '../app/utils/event-time'

// 2025-06-15T12:00:00-03:00 — the reference "now" for every deterministic test.
const NOW = new Date('2025-06-15T15:00:00Z')

describe('parseEventDate', () => {
  it('parses ISO datetimes with an offset', () => {
    expect(parseEventDate('2025-06-11T09:00:00-03:00')?.toISOString()).toBe('2025-06-11T12:00:00.000Z')
  })

  it('anchors date-only values at 12:00 UTC so they keep their calendar day', () => {
    expect(parseEventDate('2025-06-11')?.toISOString()).toBe('2025-06-11T12:00:00.000Z')
  })

  it('returns undefined for absent or unparseable values', () => {
    expect(parseEventDate(null)).toBeUndefined()
    expect(parseEventDate('')).toBeUndefined()
    expect(parseEventDate('TBD')).toBeUndefined()
  })
})

describe('event status', () => {
  const ongoing: EventTiming = {
    startDate: '2025-06-11T09:00:00-03:00',
    endDate: '2025-06-13T19:00:00-03:00',
  }

  it('detects past events from the end date', () => {
    expect(isEventPast(ongoing, NOW)).toBe(true)
    expect(isEventPast({ startDate: '2025-06-11T09:00:00-03:00' }, NOW)).toBe(true)
    expect(isEventPast({ startDate: '2025-07-01T09:00:00-03:00' }, NOW)).toBe(false)
  })

  it('detects ongoing events inside the window', () => {
    expect(isEventOngoing(ongoing, new Date('2025-06-12T15:00:00Z'))).toBe(true)
    expect(isEventOngoing(ongoing, NOW)).toBe(false)
  })

  it('detects upcoming events before the start', () => {
    expect(isEventUpcoming({ startDate: '2025-07-01T09:00:00-03:00' }, NOW)).toBe(true)
    expect(isEventUpcoming(ongoing, NOW)).toBe(false)
  })

  it('treats a date-less or tbd event as tbd, never as past', () => {
    expect(isEventTbd({ status: 'tbd' })).toBe(true)
    expect(isEventTbd({ status: 'announced' })).toBe(true)
    expect(isEventTbd(ongoing)).toBe(false)
    expect(isEventPast({ status: 'tbd' }, NOW)).toBe(false)
  })
})

describe('isC4pActive', () => {
  const c4p = { startDate: '2024-12-12T18:00:00-03:00', endDate: '2025-01-26T23:59:00-03:00' }

  it('is active inside the window', () => {
    expect(isC4pActive(c4p, new Date('2024-12-20T12:00:00Z'))).toBe(true)
  })

  it('is closed after the deadline', () => {
    expect(isC4pActive(c4p, NOW)).toBe(false)
  })

  it('is inactive when the window is unknown', () => {
    expect(isC4pActive(null, NOW)).toBe(false)
    expect(isC4pActive({}, NOW)).toBe(false)
  })
})

describe('getTicketStatus', () => {
  const openWindow = {
    startDate: '2025-01-01T00:00:00-03:00',
    endDate: '2025-12-31T23:59:00-03:00',
  }

  it('reports free for a free event', () => {
    expect(getTicketStatus({ isFree: true }, NOW)).toBe('free')
    expect(getTicketStatus({ price: { from: 0 } }, NOW)).toBe('free')
  })

  it('reports none when there is neither a ticket link nor a price', () => {
    expect(getTicketStatus({ name: 'Evento' }, NOW)).toBe('none')
  })

  it('never claims available without a sales window (Phase 1A bug #4)', () => {
    const status = getTicketStatus({ tickets: { available: true } }, NOW)
    expect(status).not.toBe('available')
    expect(status).toBe('tbd')
  })

  it('reports upcoming before the window opens', () => {
    expect(getTicketStatus({
      tickets: { available: true, startDate: '2025-07-01T00:00:00-03:00', endDate: '2025-08-01T00:00:00-03:00' },
    }, NOW)).toBe('upcoming')
  })

  it('reports available inside an open window', () => {
    expect(getTicketStatus({ tickets: { available: true, url: 'https://example.com', ...openWindow } }, NOW))
      .toBe('available')
  })

  it('reports sold_out inside a window the event marked unavailable', () => {
    expect(getTicketStatus({ tickets: { available: false, url: 'https://example.com', ...openWindow } }, NOW))
      .toBe('sold_out')
  })

  it('reports closed after the window closes', () => {
    expect(getTicketStatus({
      tickets: { available: true, url: 'https://example.com', startDate: '2024-01-01T00:00:00-03:00', endDate: '2024-02-01T00:00:00-03:00' },
    }, NOW)).toBe('closed')
  })

  it('mirrors the four fixtures', () => {
    expect(getTicketStatus({
      isFree: false,
      price: { from: 445, currency: 'BRL' },
      tickets: { url: 'https://example.com', available: false },
    }, NOW)).toBe('closed')

    expect(getTicketStatus({ price: { from: 445, currency: 'BRL' }, tickets: null }, NOW)).toBe('tbd')
  })
})

describe('formatPrice', () => {
  it('reads the price of a sales window when the event has none at the top level', () => {
    expect(formatPrice({
      isFree: false,
      price: null,
      tickets: { price: { from: 445, currency: 'BRL' } },
    })).toBe('A partir de R$ 445')
  })

  it('reports free events', () => {
    expect(formatPrice({ isFree: true })).toBe('Gratuito')
    expect(formatPrice({ price: { from: 0 } })).toBe('Gratuito')
  })

  it('falls back to a note or a neutral label', () => {
    expect(formatPrice({ price: { note: 'Entrada solidária' } })).toBe('Entrada solidária')
    expect(formatPrice({})).toBe('Consulte o valor')
    expect(formatPrice({ price: null, tickets: { available: false } })).toBe('Consulte o valor')
  })
})

describe('formatDateRange', () => {
  it('writes single days out in pt-BR', () => {
    expect(formatDateRange('2025-03-22T09:00:00-03:00', '2025-03-22T18:00:00-03:00'))
      .toBe('22 de março de 2025')
  })

  it('writes a same-month range once', () => {
    expect(formatDateRange('2025-06-11T09:00:00-03:00', '2025-06-13T19:00:00-03:00'))
      .toBe('11 a 13 de junho de 2025')
  })

  it('writes a cross-month range inside one year', () => {
    expect(formatDateRange('2025-01-30T09:00:00-03:00', '2025-02-02T18:00:00-03:00'))
      .toBe('30 de janeiro a 2 de fevereiro de 2025')
  })

  it('writes a cross-year range in full', () => {
    expect(formatDateRange('2024-12-30T09:00:00-03:00', '2025-01-02T18:00:00-03:00'))
      .toBe('30 de dezembro de 2024 a 2 de janeiro de 2025')
  })

  it('falls back to "Data a definir" when there is no date', () => {
    expect(formatDateRange(null, null)).toBe('Data a definir')
    expect(formatDateRange(undefined, 'TBD')).toBe('Data a definir')
  })

  it('keeps a date-only value on its own calendar day', () => {
    expect(formatDateRange('2025-06-11')).toBe('11 de junho de 2025')
  })
})

describe('formatMonthHeader', () => {
  it('capitalizes the month and keeps the year', () => {
    expect(formatMonthHeader('2025-06-11T09:00:00-03:00')).toBe('Junho de 2025')
    expect(formatMonthHeader('2025-06-11')).toBe('Junho de 2025')
  })

  it('falls back for a missing date', () => {
    expect(formatMonthHeader(null)).toBe('Data a definir')
  })
})

describe('sanitizeExternalUrl', () => {
  it('keeps absolute http(s) URLs', () => {
    expect(sanitizeExternalUrl('https://example.com/a?b=1')).toBe('https://example.com/a?b=1')
    expect(sanitizeExternalUrl('HTTP://example.com')).toBe('HTTP://example.com')
  })

  it('drops sentinels, relatives and other schemes', () => {
    expect(sanitizeExternalUrl('TBD')).toBeNull()
    expect(sanitizeExternalUrl('/events/2025/x')).toBeNull()
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull()
    expect(sanitizeExternalUrl('')).toBeNull()
    expect(sanitizeExternalUrl(null)).toBeNull()
  })
})

describe('sortEventsForListing', () => {
  const past1: EventTiming = { name: 'Passado recente', startDate: '2025-05-01T09:00:00-03:00', endDate: '2025-05-02T18:00:00-03:00' }
  const past2: EventTiming = { name: 'Passado antigo', startDate: '2025-01-01T09:00:00-03:00', endDate: '2025-01-02T18:00:00-03:00' }
  const soon: EventTiming = { name: 'Em breve', startDate: '2025-07-01T09:00:00-03:00', endDate: '2025-07-02T18:00:00-03:00' }
  const later: EventTiming = { name: 'Depois', startDate: '2025-09-01T09:00:00-03:00', endDate: '2025-09-02T18:00:00-03:00' }
  const tbd: EventTiming = { name: 'Anunciado' }
  const tbdB: EventTiming = { name: 'A anunciar', status: 'tbd' }

  it('orders upcoming chronologically, then undated, then past newest first', () => {
    const sorted = sortEventsForListing([past1, tbd, later, past2, soon, tbdB], NOW)
    expect(sorted.map(event => event.name)).toEqual([
      'Em breve',
      'Depois',
      'A anunciar',
      'Anunciado',
      'Passado recente',
      'Passado antigo',
    ])
  })

  it('does not mutate the input array', () => {
    const input = [past1, soon]
    const sorted = sortEventsForListing(input, NOW)
    expect(input.map(event => event.name)).toEqual(['Passado recente', 'Em breve'])
    expect(sorted).not.toBe(input)
  })
})
