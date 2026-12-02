import { describe, expect, it } from 'vitest'
import { buildMonthGrid, daysInMonth, leadingBlanks, monthsBetween, zonedDate } from '../app/utils/calendar-grid'

interface Item {
  startDate?: string | null
  endDate?: string | null
  timezone?: string | null
  name: string
}

const item = (overrides: Partial<Item> = {}): Item => ({
  startDate: '2026-12-12T09:00:00-03:00',
  endDate: '2026-12-12T18:00:00-03:00',
  timezone: 'America/Sao_Paulo',
  name: 'Evento',
  ...overrides,
})

describe('calendar grid', () => {
  it('knows the length of a month, including February in a leap year', () => {
    expect(daysInMonth(2026, 12)).toBe(31)
    expect(daysInMonth(2027, 2)).toBe(28)
    expect(daysInMonth(2028, 2)).toBe(29)
  })

  it('starts the grid on Monday', () => {
    // 1 Dec 2026 is a Tuesday, so one blank cell before it.
    expect(leadingBlanks(2026, 12)).toBe(1)
    // 1 Feb 2027 is a Monday.
    expect(leadingBlanks(2027, 2)).toBe(0)
  })

  it('places a single-day event on its day', () => {
    const grid = buildMonthGrid([item()], 2026, 12)
    const day = grid.weeks.flat().find(cell => cell.iso === '2026-12-12')
    expect(day?.events).toHaveLength(1)
    expect(grid.weeks.flat().filter(cell => cell.events.length > 0)).toHaveLength(1)
  })

  it('marks every day a multi-day event occupies', () => {
    const grid = buildMonthGrid([item({ endDate: '2026-12-14T18:00:00-03:00' })], 2026, 12)
    const occupied = grid.weeks.flat().filter(cell => cell.events.length > 0).map(cell => cell.day)
    expect(occupied).toEqual([12, 13, 14])
  })

  it('reads the date in the event timezone, not the machine one', () => {
    // 23:30 in São Paulo is already the next day in UTC.
    expect(zonedDate('2026-12-12T23:30:00-03:00', 'America/Sao_Paulo')).toEqual({ year: 2026, month: 12, day: 12 })
    expect(zonedDate('2026-12-12', 'America/Sao_Paulo')).toEqual({ year: 2026, month: 12, day: 12 })
  })

  it('keeps an event that starts at 23:30 out of the next day', () => {
    const grid = buildMonthGrid([item({ startDate: '2026-12-12T23:30:00-03:00', endDate: '2026-12-12T23:59:00-03:00' })], 2026, 12)
    expect(grid.weeks.flat().find(cell => cell.iso === '2026-12-12')?.events).toHaveLength(1)
    expect(grid.weeks.flat().find(cell => cell.iso === '2026-12-13')?.events).toHaveLength(0)
  })

  it('pads the weeks to full rows', () => {
    const grid = buildMonthGrid([], 2026, 12)
    expect(grid.weeks.every(week => week.length === 7)).toBe(true)
    expect(grid.weeks.flat().filter(cell => cell.day === null)).toHaveLength(grid.weeks.length * 7 - 31)
  })

  it('lists the months between two dates, inclusive', () => {
    expect(monthsBetween(new Date('2026-11-15T00:00:00Z'), new Date('2027-02-01T00:00:00Z'))).toEqual([
      { year: 2026, month: 11 },
      { year: 2026, month: 12 },
      { year: 2027, month: 1 },
      { year: 2027, month: 2 },
    ])
  })
})
