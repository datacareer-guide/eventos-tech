import { describe, expect, it } from 'vitest'
import {
  citySlug,
  feedFilterLabel,
  filterFeedEvents,
  renderCalendar,
  selectFeedEvents,
  sequenceFor,
} from '../server/utils/calendar'

/**
 * The filtered feeds (`/ics/cidade/<slug>.ics`, `/ics/tema/<categoria>.ics`)
 * share one builder with `/calendar.ics`: what is tested here is which rows a
 * feed publishes and how it picks them, not how a VEVENT is written.
 */

const SITE = 'https://eventos.test'
const NOW = new Date('2026-12-02T12:00:00Z')

const tdcFloripa = {
  path: '/events/2026/tdc-floripa-2026',
  name: 'TDC Floripa 2026',
  startDate: '2027-07-22',
  endDate: '2027-07-24',
  allDay: true,
  city: 'Florianópolis',
  state: 'SC',
  venue: 'CentroSul',
  format: 'hybrid',
  status: 'confirmed',
  categories: ['community'],
}

const gdgFloripa = {
  path: '/events/2026/gdg-floripa-2026',
  name: 'GDG Floripa',
  startDate: '2027-03-10',
  endDate: '2027-03-10',
  allDay: true,
  city: 'FLORIANÓPOLIS',
  state: 'SC',
  venue: null,
  format: 'in-person',
  status: 'confirmed',
  categories: ['ai', 'data'],
}

const iaBrasilia = {
  path: '/events/2026/ia-brasilia-2026',
  name: 'IA Brasília',
  startDate: '2027-05-05',
  endDate: '2027-05-05',
  allDay: true,
  city: 'Brasília',
  state: 'DF',
  venue: null,
  format: 'online',
  status: 'confirmed',
  categories: ['IA'],
}

const pastConfirmed = {
  ...tdcFloripa,
  path: '/events/2025/velho-confirmado',
  name: 'Velho confirmado',
  startDate: '2025-11-01',
  endDate: '2025-11-01',
}

const cancelledRecently = {
  ...gdgFloripa,
  path: '/events/2026/cancelado-recente',
  name: 'Cancelado recente',
  startDate: '2026-11-20',
  endDate: '2026-11-20',
  status: 'cancelled',
  city: 'Recife',
  state: 'PE',
  categories: ['security'],
}

const cancelledLongAgo = {
  ...gdgFloripa,
  path: '/events/2025/cancelado-antigo',
  name: 'Cancelado antigo',
  startDate: '2025-06-01',
  endDate: '2025-06-01',
  status: 'cancelled',
  city: 'Recife',
  state: 'PE',
  categories: ['security'],
}

const all = [tdcFloripa, gdgFloripa, iaBrasilia, pastConfirmed, cancelledRecently, cancelledLongAgo]

function paths(rows: { path: string }[]): string[] {
  return rows.map(row => row.path)
}

describe('citySlug', () => {
  it('collapses the archive spellings onto one slug', () => {
    expect(citySlug('Florianópolis')).toBe('florianopolis')
    expect(citySlug('FLORIANÓPOLIS')).toBe('florianopolis')
    expect(citySlug('São Paulo')).toBe('sao-paulo')
    expect(citySlug('BRASÍLIA')).toBe('brasilia')
    expect(citySlug('Brasília')).toBe('brasilia')
    expect(citySlug('Armação Dos Búzios')).toBe('armacao-dos-buzios')
    expect(citySlug(null)).toBe('')
  })

  it('is stable when fed its own output', () => {
    expect(citySlug(citySlug('Florianópolis'))).toBe('florianopolis')
  })
})

describe('selectFeedEvents', () => {
  it('publishes upcoming events and drops past confirmed ones', () => {
    const selected = paths(selectFeedEvents(all, { now: NOW }))
    expect(selected).toContain(tdcFloripa.path)
    expect(selected).toContain(iaBrasilia.path)
    expect(selected).not.toContain(pastConfirmed.path)
  })

  it('keeps a cancelled event whose date has just passed', () => {
    const selected = paths(selectFeedEvents(all, { now: NOW }))
    // A subscriber who already holds the event must see the cancellation
    // instead of keeping a stale copy of a cancelled event.
    expect(selected).toContain(cancelledRecently.path)
  })

  it('stops padding the feed with cancellations long past', () => {
    expect(paths(selectFeedEvents(all, { now: NOW }))).not.toContain(cancelledLongAgo.path)
  })

  it('sorts by date and skips rows that are not dated events', () => {
    const selected = selectFeedEvents([
      { ...iaBrasilia, path: '/blog/nao-e-evento' },
      { ...iaBrasilia, path: '/events/2026/sem-data', startDate: null },
      { ...iaBrasilia, path: '/events/2026/b', startDate: '2027-05-05' },
      { ...tdcFloripa, path: '/events/2026/a', startDate: '2027-03-10' },
    ], { now: NOW })

    expect(paths(selected)).toEqual(['/events/2026/a', '/events/2026/b'])
  })
})

describe('filterFeedEvents', () => {
  it('a city feed holds only that city, whatever the spelling', () => {
    const feed = selectFeedEvents(all, { now: NOW })
    const selected = filterFeedEvents(feed, { kind: 'city', value: 'florianopolis' })

    expect(paths(selected).sort()).toEqual([gdgFloripa.path, tdcFloripa.path].sort())
    for (const row of selected) expect(citySlug(row.city)).toBe('florianopolis')
  })

  it('a category feed holds only that category, resolved through its aliases', () => {
    const feed = selectFeedEvents(all, { now: NOW })
    const selected = filterFeedEvents(feed, { kind: 'category', value: 'ai' })

    // `IA` is the spelling a content writer used; the alias resolves to `ai`.
    expect(paths(selected).sort()).toEqual([gdgFloripa.path, iaBrasilia.path].sort())
  })

  it('an unknown city or category selects nothing', () => {
    const feed = selectFeedEvents(all, { now: NOW })
    expect(filterFeedEvents(feed, { kind: 'city', value: 'atlantida' })).toEqual([])
    expect(filterFeedEvents(feed, { kind: 'category', value: 'astrologia' })).toEqual([])
  })

  it('an unknown slug still renders a calendar a client can parse', () => {
    const feed = selectFeedEvents(all, { now: NOW })
    const ics = renderCalendar(
      filterFeedEvents(feed, { kind: 'city', value: 'atlantida' }),
      { siteUrl: SITE, now: NOW, calendarName: 'palco.dev · atlantida' },
    )

    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true)
    expect(ics).not.toContain('BEGIN:VEVENT')
    expect(ics).toContain('X-WR-CALNAME:palco.dev · atlantida')
  })
})

describe('feedFilterLabel', () => {
  it('names a city feed with the spelling the archive uses', () => {
    expect(feedFilterLabel({ kind: 'city', value: 'florianopolis' }, all)).toBe('Florianópolis')
    expect(feedFilterLabel({ kind: 'category', value: 'ai' }, all)).toBe('Inteligência Artificial')
  })

  it('falls back to the slug when nothing matches', () => {
    expect(feedFilterLabel({ kind: 'city', value: 'atlantida' }, all)).toBe('atlantida')
  })
})

describe('SEQUENCE', () => {
  it('is 1 without git dates, and 1 for a file from the epoch', () => {
    expect(sequenceFor('/events/2026/x', undefined)).toBe(1)
    expect(sequenceFor('/events/2026/x', { '/events/2026/x': { updatedAt: null } })).toBe(1)
    expect(sequenceFor('/events/2026/x', { '/events/2026/x': { updatedAt: '2026-01-01' } })).toBe(1)
  })

  it('grows with a newer updatedAt', () => {
    const older = sequenceFor('/events/2026/x', { '/events/2026/x': { updatedAt: '2026-12-02' } })
    const newer = sequenceFor('/events/2026/x', { '/events/2026/x': { updatedAt: '2026-12-03' } })
    expect(older).toBe(336)
    expect(newer).toBe(337)
    expect(newer).toBeGreaterThan(older)
  })

  it('bumps a cancelled event above its own date-derived count', () => {
    const dates = { '/events/2026/x': { updatedAt: '2026-12-03' } }
    expect(sequenceFor('/events/2026/x', dates, 'cancelled'))
      .toBe(sequenceFor('/events/2026/x', dates) + 1)
  })
})
