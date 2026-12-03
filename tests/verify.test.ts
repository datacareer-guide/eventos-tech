import { describe, expect, it } from 'vitest'
import { parsePortugueseDates, verifyCandidate } from '../scripts/ingest/verify'
import type { CandidateEvent } from '../scripts/ingest/types'

const CANDIDATE: CandidateEvent = {
  externalId: 'recife-2026',
  name: 'DevOpsDays Recife 2026',
  startDate: '2026-12-12T08:00:00-03:00',
  endDate: '2026-12-12T18:00:00-03:00',
  format: 'in-person',
  city: 'Recife',
  state: 'PE',
  categories: ['devops'],
  links: [{ title: 'Website', url: 'https://example.test/2026-recife/welcome/' }],
  sources: [{ provider: 'devopsdays.org', url: 'https://example.test/raw/main.yml', fetchedAt: '2026-12-02T00:00:00.000Z' }],
}

function page(jsonLd: object | null, text = ''): Response {
  const block = jsonLd
    ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
    : ''
  return new Response(`<html><head>${block}</head><body>${text}</body></html>`, {
    status: 200,
    headers: { 'content-type': 'text/html' },
  })
}

function client(response: Response | (() => Promise<Response>)) {
  return {
    fetchImpl: (async () => (typeof response === 'function' ? response() : response)) as unknown as typeof fetch,
    throttleMs: 0,
    cacheTtlMs: 0,
  }
}

describe('verifyCandidate', () => {
  it('confirms when the official range contains the provider date', async () => {
    const result = await verifyCandidate(CANDIDATE, client(page({
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: 'DevOpsDays Recife 2026',
      startDate: '2026-12-12T08:00:00-03:00',
      endDate: '2026-12-12T18:00:00-03:00',
      location: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: 'Recife' } },
    })))

    expect(result.decision).toBe('confirmado')
    expect(result.confirmed).toContain('startDate')
    expect(result.confirmed).toContain('city')
    expect(result.contradicted).toHaveLength(0)
  })

  it('corrects the provider date when the official range excludes it', async () => {
    const result = await verifyCandidate(CANDIDATE, client(page({
      '@type': 'Event',
      startDate: '2026-12-18',
      endDate: '2026-12-19',
      location: { '@type': 'Place', name: 'Recife' },
    })))

    expect(result.decision).toBe('corrigido')
    expect(result.official?.startDate).toBe('2026-12-18')
    expect(result.contradicted[0]?.field).toBe('startDate')
  })

  it('drops a lead whose official page belongs to another city', async () => {
    const result = await verifyCandidate(CANDIDATE, client(page({
      '@type': 'Event',
      startDate: '2026-12-12',
      endDate: '2026-12-12',
      location: { '@type': 'Place', address: { addressLocality: 'Salvador' } },
    })))

    expect(result.decision).toBe('descartado')
    expect(result.note).toContain('Salvador')
  })

  it('falls back to a Portuguese date in the visible text', async () => {
    const result = await verifyCandidate(
      CANDIDATE,
      client(page(null, '<p>O evento acontece em 12 de dezembro de 2026, no Recife.</p>')),
    )

    expect(result.decision).toBe('confirmado')
    expect(result.note).toContain('text')
  })

  it('stays tbd when the page publishes no legible date', async () => {
    const result = await verifyCandidate(CANDIDATE, client(page(null, '<p>Em breve.</p>')))
    expect(result.decision).toBe('tbd')
    expect(result.confirmed).toHaveLength(0)
  })

  it('never confirms an unreachable page', async () => {
    const result = await verifyCandidate(CANDIDATE, client(new Response('gone', { status: 404 })))
    expect(result.decision).toBe('inacessivel')
    expect(result.status).toBe(404)
  })

  it('reports a candidate with no organiser URL', async () => {
    const result = await verifyCandidate({ ...CANDIDATE, links: [], sources: [] }, client(page(null)))
    expect(result.decision).toBe('tbd')
    expect(result.url).toBeNull()
  })
})

describe('parsePortugueseDates', () => {
  it('reads a range', () => {
    expect(parsePortugueseDates('<p>9 a 10 de dezembro de 2026</p>')).toEqual({
      start: '2026-12-09',
      end: '2026-12-10',
    })
  })

  it('reads a single date', () => {
    expect(parsePortugueseDates('<p>12 de março de 2027</p>')).toEqual({
      start: '2027-03-12',
      end: null,
    })
  })

  it('reads a numeric date', () => {
    expect(parsePortugueseDates('<p>03/12/2026</p>')).toEqual({ start: '2026-12-03', end: null })
  })

  it('ignores text without a year', () => {
    expect(parsePortugueseDates('<p>12 de dezembro, em breve</p>')).toEqual({ start: null, end: null })
  })
})
