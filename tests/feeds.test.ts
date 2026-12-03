import { describe, expect, it } from 'vitest'
import { escapeIcsText, foldLine, renderCalendar } from '../server/utils/calendar'
import { escapeXml, renderRss, rfc822 } from '../server/utils/rss'

const SITE = 'https://eventos.test'
const NOW = new Date('2026-12-02T12:00:00Z')

const allDay = {
  path: '/events/2026/devopsdays-recife-2026',
  name: 'DevOpsDays Recife 2026',
  startDate: '2026-12-12',
  endDate: '2026-12-12',
  allDay: true,
  city: 'Recife',
  state: 'PE',
  venue: 'UNINASSAU Graças',
  format: 'in-person',
}

const timed = {
  path: '/events/2026/online-meetup',
  name: 'Meetup online',
  startDate: '2026-12-12T08:00:00-03:00',
  endDate: '2026-12-12T10:00:00-03:00',
  allDay: false,
  city: null,
  state: null,
  venue: null,
  format: 'online',
}

function octets(line: string): number {
  return new TextEncoder().encode(line).length
}

describe('calendar.ics', () => {
  it('writes an all-day event with an exclusive DTEND', () => {
    const ics = renderCalendar([allDay], { siteUrl: SITE, now: NOW })
    expect(ics).toContain('DTSTART;VALUE=DATE:20261212')
    // The event happens on the 12th, so DTEND, being exclusive, is the 13th.
    expect(ics).toContain('DTEND;VALUE=DATE:20261213')
    expect(ics).toContain('LOCATION:UNINASSAU Graças\\, Recife - PE')
  })

  it('converts a timed event to UTC and keeps the offset meaning', () => {
    const ics = renderCalendar([timed], { siteUrl: SITE, now: NOW })
    // 08:00 in -03:00 is 11:00Z
    expect(ics).toContain('DTSTART:20261212T110000Z')
    expect(ics).toContain('DTEND:20261212T130000Z')
  })

  it('balances VEVENTs and uses CRLF', () => {
    const ics = renderCalendar([allDay, timed], { siteUrl: SITE, now: NOW })
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
    expect(ics.match(/END:VEVENT/g)).toHaveLength(2)
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true)
  })

  it('folds every line to 75 octets or fewer, counting bytes', () => {
    const ics = renderCalendar([{ ...allDay, name: 'Convenção Internacional de Tecnologia e Inovação Aplicada ' }], {
      siteUrl: SITE,
      now: NOW,
    })
    for (const line of ics.split('\r\n')) expect(octets(line)).toBeLessThanOrEqual(75)
  })

  it('escapes the characters that break a calendar file', () => {
    expect(escapeIcsText('a;b,c\\d\ne')).toBe('a\\;b\\,c\\\\d\\ne')
  })

  it('never splits a multi-byte character across a fold', () => {
    const parts = foldLine(`SUMMARY:${'ç'.repeat(60)}`)
    const rejoined = parts.map((part, index) => (index === 0 ? part : part.slice(1))).join('')
    expect(rejoined).toBe(`SUMMARY:${'ç'.repeat(60)}`)
    for (const part of parts) expect(octets(part)).toBeLessThanOrEqual(75)
  })
})

describe('rss.xml', () => {
  it('writes an item per event with an absolute link and a pubDate', () => {
    const xml = renderRss([allDay], { siteUrl: SITE, now: NOW })
    expect(xml).toContain(`<link>${SITE}/events/2026/devopsdays-recife-2026</link>`)
    expect(xml).toContain('<pubDate>Sat, 12 Dec 2026 12:00:00 GMT</pubDate>')
    expect(xml).toContain('<language>pt-BR</language>')
  })

  it('escapes XML and reads a date-only value as noon UTC', () => {
    expect(escapeXml('a & b <c>')).toBe('a &amp; b &lt;c&gt;')
    expect(rfc822('2026-12-12')).toBe('Sat, 12 Dec 2026 12:00:00 GMT')
  })

  it('respects the item limit', () => {
    const xml = renderRss([allDay, timed], { siteUrl: SITE, now: NOW, limit: 1 })
    expect(xml.match(/<item>/g)).toHaveLength(1)
  })
})

describe('calendar.ics: a multi-day event keeps its last day', () => {
  it('ends the day after the last day the event happens', () => {
    const threeDays = {
      ...allDay,
      startDate: '2026-11-11',
      endDate: '2026-11-14',
    }
    const ics = renderCalendar([threeDays], { siteUrl: SITE, now: NOW })
    expect(ics).toContain('DTSTART;VALUE=DATE:20261111')
    // 11 to 14 inclusive; DTEND exclusive means the 15th. Writing 20261114 made
    // subscribers lose a day, and 20261113 made them lose two.
    expect(ics).toContain('DTEND;VALUE=DATE:20261115')
  })

  it('rolls over a month boundary', () => {
    const newYear = { ...allDay, startDate: '2026-12-31', endDate: '2026-12-31' }
    const ics = renderCalendar([newYear], { siteUrl: SITE, now: NOW })
    expect(ics).toContain('DTEND;VALUE=DATE:20270101')
  })
})

describe('calendar.ics: per-VEVENT DTSTAMP, SEQUENCE and STATUS', () => {
  /** `20261202T120000Z` back to an instant, to prove the stamp is readable. */
  function parseStamp(value: string): number {
    const iso = value.replace(
      /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,
      '$1-$2-$3T$4:$5:$6Z',
    )
    return Date.parse(iso)
  }

  it('stamps every VEVENT with the build clock in UTC compact form', () => {
    const ics = renderCalendar([allDay, timed], { siteUrl: SITE, now: NOW })
    const stamps = ics.split('\r\n').filter(line => line.startsWith('DTSTAMP:'))

    // One per VEVENT: Outlook rejects or never refreshes an event without it.
    expect(stamps).toHaveLength(2)
    for (const line of stamps) {
      expect(line).toBe('DTSTAMP:20261202T120000Z')
      expect(parseStamp(line.slice('DTSTAMP:'.length))).toBe(NOW.getTime())
    }
  })

  it('writes an integer SEQUENCE per VEVENT', () => {
    const ics = renderCalendar([allDay], { siteUrl: SITE, now: NOW })
    const lines = ics.split('\r\n').filter(line => line.startsWith('SEQUENCE:'))

    expect(lines).toHaveLength(1)
    const value = Number(lines[0]!.slice('SEQUENCE:'.length))
    expect(Number.isInteger(value)).toBe(true)
    expect(value).toBeGreaterThanOrEqual(1)
  })

  it('raises SEQUENCE when the file was updated later', () => {
    const older = renderCalendar([allDay], {
      siteUrl: SITE,
      now: NOW,
      dates: { [allDay.path]: { addedAt: '2026-11-01', updatedAt: '2026-12-02' } },
    })
    const newer = renderCalendar([allDay], {
      siteUrl: SITE,
      now: NOW,
      dates: { [allDay.path]: { addedAt: '2026-11-01', updatedAt: '2026-12-03' } },
    })

    function sequenceOf(ics: string): number {
      const line = ics.split('\r\n').find(entry => entry.startsWith('SEQUENCE:'))
      return Number(line?.slice('SEQUENCE:'.length))
    }

    expect(sequenceOf(older)).toBe(336)
    expect(sequenceOf(newer)).toBe(337)
    expect(sequenceOf(newer)).toBeGreaterThan(sequenceOf(older))
  })

  it('marks a cancelled event instead of dropping it', () => {
    const ics = renderCalendar([{ ...allDay, status: 'cancelled' }], { siteUrl: SITE, now: NOW })
    expect(ics).toContain('STATUS:CANCELLED')
    expect(ics).toContain(`UID:${allDay.path}@eventos.cadumagalhaes.dev`)
  })

  it('keeps a postponed event CONFIRMED with the archive dates', () => {
    const ics = renderCalendar([{ ...allDay, status: 'postponed', startDate: '2027-01-20', endDate: '2027-01-20' }], {
      siteUrl: SITE,
      now: NOW,
    })
    expect(ics).toContain('STATUS:CONFIRMED')
    expect(ics).toContain('DTSTART;VALUE=DATE:20270120')
    expect(ics).not.toContain('STATUS:CANCELLED')
  })
})
