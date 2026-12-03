import { describe, expect, it } from 'vitest'

import {
  eventIcs,
  eventIcsFilename,
  eventIcsPath,
  googleCalendarUrl,
  type CalendarLinkEvent,
} from '../app/utils/calendar-link'

/**
 * The two "add to calendar" paths on an event page: the Google Calendar
 * template and the per-event `.ics`. They must describe the same window, and
 * both use exclusive ends (a one-day event on the 12th ends on the 13th), which
 * is the direction the content's inclusive `endDate` has to be converted.
 */

const SITE = 'https://eventos.test'
const NOW = new Date('2026-12-02T12:00:00Z')

const allDaySingle: CalendarLinkEvent = {
  path: '/events/2026/devopsdays-recife-2026',
  name: 'DevOpsDays Recife 2026',
  startDate: '2026-12-12',
  endDate: '2026-12-12',
  allDay: true,
  city: 'Recife',
  state: 'PE',
  venue: 'UNINASSAU Graças',
}

const allDayRange: CalendarLinkEvent = {
  path: '/events/2026/rec-n-play-2026',
  name: 'Rec n Play 2026',
  startDate: '2026-11-11',
  endDate: '2026-11-14',
  allDay: true,
  city: 'Recife',
  state: 'PE',
  venue: null,
}

const timed: CalendarLinkEvent = {
  path: '/events/2026/meetup-online',
  name: 'Meetup online',
  startDate: '2026-12-12T08:00:00-03:00',
  endDate: '2026-12-12T10:00:00-03:00',
  allDay: false,
  timezone: 'America/Sao_Paulo',
}

function googleDates(event: CalendarLinkEvent): string | null {
  const url = googleCalendarUrl(event, SITE)
  return url ? new URL(url).searchParams.get('dates') : null
}

function icsLine(ics: string, prefix: string): string | undefined {
  return ics.split('\r\n').find(line => line.startsWith(prefix))
}

function octets(line: string): number {
  return new TextEncoder().encode(line).length
}

describe('googleCalendarUrl', () => {
  it('writes a single all-day event as one day, ending the next', () => {
    expect(googleDates(allDaySingle)).toBe('20261212/20261213')

    const url = new URL(googleCalendarUrl(allDaySingle, SITE)!)
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render')
    expect(url.searchParams.get('action')).toBe('TEMPLATE')
    expect(url.searchParams.get('text')).toBe('DevOpsDays Recife 2026')
    expect(url.searchParams.get('location')).toBe('UNINASSAU Graças, Recife - PE')
    expect(url.searchParams.get('ctz')).toBe('America/Sao_Paulo')
    expect(url.searchParams.get('details')).toContain(`${SITE}/events/2026/devopsdays-recife-2026`)
    expect(url.searchParams.get('details')).toContain('Eventos Tech')
  })

  it('writes a multi-day all-day event with the end day exclusive', () => {
    // 11 to 14 November inclusive is 11/15 exclusive in both Google and RFC 5545.
    expect(googleDates(allDayRange)).toBe('20261111/20261115')
  })

  it('converts a timed event to UTC compact form and keeps the offset meaning', () => {
    expect(googleDates(timed)).toBe('20261212T110000Z/20261212T130000Z')
    expect(new URL(googleCalendarUrl(timed, SITE)!).searchParams.get('ctz')).toBe('America/Sao_Paulo')
  })

  it('gives a timed event without an end two hours', () => {
    const open: CalendarLinkEvent = { ...timed, endDate: null }
    expect(googleDates(open)).toBe('20261212T110000Z/20261212T130000Z')
  })

  it('treats a date-only value as a whole day even without allDay', () => {
    const implied: CalendarLinkEvent = { ...allDaySingle, allDay: false, endDate: null }
    expect(googleDates(implied)).toBe('20261212/20261213')
  })

  it('omits the location when the event has no venue, city or state', () => {
    const url = new URL(googleCalendarUrl(timed, SITE)!)
    expect(url.searchParams.has('location')).toBe(false)

    const cityOnly = new URL(
      googleCalendarUrl({ ...allDayRange, venue: null, city: 'Recife', state: null }, SITE)!,
    )
    expect(cityOnly.searchParams.get('location')).toBe('Recife')
  })

  it('encodes a title with accents, an ampersand and punctuation', () => {
    const url = new URL(
      googleCalendarUrl({ ...allDaySingle, name: 'Convenção & Inovação: Café, Código; 2026' }, SITE)!,
    )
    expect(url.searchParams.get('text')).toBe('Convenção & Inovação: Café, Código; 2026')
    expect(googleCalendarUrl({ ...allDaySingle, name: 'Convenção & Cia' }, SITE)).toContain(
      'text=Conven%C3%A7%C3%A3o+%26+Cia',
    )
  })

  it('has nothing to offer for an event without a date', () => {
    expect(googleCalendarUrl({ path: '/events/2026/anunciado', name: 'Anunciado' }, SITE)).toBeNull()
  })
})

describe('eventIcs', () => {
  it('renders a single all-day event as a valid one-event calendar', () => {
    const ics = eventIcs(allDaySingle, { siteUrl: SITE, now: NOW })!

    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(ics.match(/END:VEVENT/g)).toHaveLength(1)
    expect(icsLine(ics, 'DTSTART')).toBe('DTSTART;VALUE=DATE:20261212')
    expect(icsLine(ics, 'DTEND')).toBe('DTEND;VALUE=DATE:20261213')
    expect(icsLine(ics, 'LOCATION')).toBe('LOCATION:UNINASSAU Graças\\, Recife - PE')
    expect(icsLine(ics, 'URL')).toBe(`URL:${SITE}/events/2026/devopsdays-recife-2026`)
    expect(icsLine(ics, 'X-WR-CALNAME')).toBe('X-WR-CALNAME:DevOpsDays Recife 2026')
    expect(icsLine(ics, 'DTSTAMP')).toBe('DTSTAMP:20261202T120000Z')
    for (const line of ics.split('\r\n')) expect(octets(line)).toBeLessThanOrEqual(75)
  })

  it('writes a multi-day all-day event ending the day after the last day', () => {
    const ics = eventIcs(allDayRange, { siteUrl: SITE, now: NOW })!
    expect(icsLine(ics, 'DTSTART')).toBe('DTSTART;VALUE=DATE:20261111')
    expect(icsLine(ics, 'DTEND')).toBe('DTEND;VALUE=DATE:20261115')
  })

  it('converts a timed event to UTC and keeps the offset meaning', () => {
    const ics = eventIcs(timed, { siteUrl: SITE, now: NOW })!
    expect(icsLine(ics, 'DTSTART')).toBe('DTSTART:20261212T110000Z')
    expect(icsLine(ics, 'DTEND')).toBe('DTEND:20261212T130000Z')
  })

  it('gives a timed event without an end two hours instead of a zero-length VEVENT', () => {
    const ics = eventIcs({ ...timed, endDate: null }, { siteUrl: SITE, now: NOW })!
    expect(icsLine(ics, 'DTSTART')).toBe('DTSTART:20261212T110000Z')
    expect(icsLine(ics, 'DTEND')).toBe('DTEND:20261212T130000Z')
  })

  it('leaves LOCATION out when there is nothing to put in it', () => {
    const ics = eventIcs(timed, { siteUrl: SITE, now: NOW })!
    expect(icsLine(ics, 'LOCATION')).toBeUndefined()
  })

  it('escapes a title with accents, an ampersand and the characters that break a file', () => {
    const ics = eventIcs(
      { ...allDaySingle, name: 'Convenção & Inovação: Café, Código; fim\\almoço' },
      { siteUrl: SITE, now: NOW },
    )!
    expect(icsLine(ics, 'SUMMARY')).toBe(
      'SUMMARY:Convenção & Inovação: Café\\, Código\\; fim\\\\almoço',
    )
  })

  it('has nothing to offer for an event without a date', () => {
    expect(eventIcs({ path: '/events/2026/anunciado', name: 'Anunciado' }, { siteUrl: SITE })).toBeNull()
  })
})

describe('event calendar URLs', () => {
  it('puts the file next to the event page and names it after the slug', () => {
    expect(eventIcsPath('/events/2026/devopsdays-recife-2026')).toBe(
      '/events/2026/devopsdays-recife-2026/event.ics',
    )
    expect(eventIcsPath('/events/2026/devopsdays-recife-2026/')).toBe(
      '/events/2026/devopsdays-recife-2026/event.ics',
    )
    expect(eventIcsFilename('/events/2026/devopsdays-recife-2026')).toBe(
      'devopsdays-recife-2026.ics',
    )
  })
})
