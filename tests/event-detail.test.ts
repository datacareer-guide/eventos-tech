import { describe, expect, it } from 'vitest'

import { isEventTbd, type EventTiming } from '../app/utils/event-time'

/**
 * The detail page's `datePending` decides whether the page prints
 * "Anunciado, com datas a confirmar", hides the ticket block and shows the
 * "Anunciado" badge. It used to treat `status: tbd` as "no date", which made a
 * dated conference (GTS 41 / GTER 55, 7–8 December 2026) look dateless while
 * the calendar placed it correctly. The page now delegates to `isEventTbd`, so
 * these cases pin the rule the page actually renders.
 */
describe('event detail: pending date', () => {
  const datedTbd: EventTiming = {
    status: 'tbd',
    startDate: '2026-12-07',
    endDate: '2026-12-08',
  }

  it('keeps a dated event dated when the status is tbd', () => {
    expect(isEventTbd(datedTbd)).toBe(false)
  })

  it('treats tbd without a parseable start date as pending', () => {
    expect(isEventTbd({ status: 'tbd' })).toBe(true)
    expect(isEventTbd({ status: 'tbd', startDate: null, endDate: null })).toBe(true)
    expect(isEventTbd({ status: 'tbd', startDate: 'TBD' })).toBe(true)
  })

  it('keeps a dated announced event dated', () => {
    expect(
      isEventTbd({ status: 'announced', startDate: '2026-03-10T09:00:00-03:00' }),
    ).toBe(false)
    expect(isEventTbd({ status: 'announced', startDate: null })).toBe(true)
  })
})
