/**
 * The link finder runs inside the ingest pipeline, so its tests are offline for
 * the same reason the adapters' are: a fake `fetch` and pinned facts. What is
 * being pinned here is the *refusal* as much as the find — a link that the page
 * does not state, or whose host says nothing about the event, must never appear.
 */

import { describe, expect, it } from 'vitest'

import { distinctiveWords, findOfficialLink, outboundLinks, OFFICIAL_LINK_TITLE } from '../scripts/ingest/link-finder'
import { parseArgs } from '../scripts/ingest/run'
import type { CandidateEvent } from '../scripts/ingest/types'

const FETCHED_AT = '2026-12-02T12:00:00.000Z'

function candidate(links: string[], name = 'DevOpsDays Recife 2026'): CandidateEvent {
  return {
    externalId: 'fixture-1',
    name,
    startDate: '2026-12-12T08:00:00-03:00',
    format: 'in-person',
    city: 'Recife',
    state: 'PE',
    categories: ['devops'],
    links: links.map(url => ({ title: 'Instagram', url })),
    sources: [{ provider: 'instagram.com', url: 'https://www.instagram.com/devopsdaysrecife/', fetchedAt: FETCHED_AT }],
  }
}

function page(body: string): string {
  return `<html><head><title>perfil</title></head><body>${body}</body></html>`
}

type Reply = string | number | Error

function client(replies: Record<string, Reply>) {
  const calls: string[] = []
  const fetchImpl = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    calls.push(url)
    const reply = replies[url]
    if (reply === undefined) return new Response('not found', { status: 404 })
    if (reply instanceof Error) throw reply
    if (typeof reply === 'number') return new Response('blocked', { status: reply })
    return new Response(reply, { status: 200, headers: { 'content-type': 'text/html' } })
  }) as unknown as typeof fetch

  return { calls, options: { fetchImpl, throttleMs: 0, cacheTtlMs: 0 } }
}

describe('findOfficialLink', () => {
  it('leaves an event that already links its own site untouched', async () => {
    const fake = client({})
    const event = candidate(['https://devopsdaysrecife.com.br/2026'])

    const found = await findOfficialLink(event, fake.options)

    expect(found).toBeNull()
    expect(fake.calls).toEqual([])
    expect(event.links).toHaveLength(1)
  })

  it('treats a live page as the event\'s own link and reads nothing', async () => {
    const fake = client({})
    const event = candidate(['https://www.youtube.com/watch?v=live-2026'])

    await expect(findOfficialLink(event, fake.options)).resolves.toBeNull()
    expect(fake.calls).toEqual([])
  })

  it('adopts the site its social page links', async () => {
    const fake = client({
      'https://www.instagram.com/devopsdaysrecife/': page(`
        <a href="https://www.instagram.com/p/abc/">post</a>
        <a href="https://help.instagram.com/contact">help</a>
        <a href="https://devopsdaysrecife.com.br/2026">site</a>
      `),
    })
    const event = candidate(['https://www.instagram.com/devopsdaysrecife/'])

    const found = await findOfficialLink(event, fake.options)

    expect(found).toEqual({ title: OFFICIAL_LINK_TITLE, url: 'https://devopsdaysrecife.com.br/2026' })
    // Pure: the candidate is not edited here, `runIngest` does the prepending.
    expect(event.links).toEqual([{ title: 'Instagram', url: 'https://www.instagram.com/devopsdaysrecife/' }])
  })

  it('stays untouched when the page links nothing external', async () => {
    const fake = client({
      'https://www.instagram.com/devopsdaysrecife/': page(`
        <a href="https://www.instagram.com/p/abc/">post</a>
        <a href="https://www.facebook.com/devopsdaysrecife">page</a>
        <a href="/local/path">relative</a>
      `),
    })

    await expect(findOfficialLink(candidate(['https://www.instagram.com/devopsdaysrecife/']), fake.options))
      .resolves
      .toBeNull()
  })

  it('stays untouched when the page is blocked', async () => {
    const blocked = client({ 'https://www.instagram.com/devopsdaysrecife/': 403 })
    await expect(findOfficialLink(candidate(['https://www.instagram.com/devopsdaysrecife/']), blocked.options))
      .resolves
      .toBeNull()

    const unreachable = client({ 'https://www.instagram.com/devopsdaysrecife/': new Error('ECONNRESET') })
    await expect(findOfficialLink(candidate(['https://www.instagram.com/devopsdaysrecife/']), unreachable.options))
      .resolves
      .toBeNull()
  })

  it('reads a second page when the first one is blocked', async () => {
    const fake = client({
      'https://www.instagram.com/devopsdaysrecife/': 429,
      'https://linktr.ee/devopsdaysrecife': page('<a href="https://devopsdaysrecife.com.br/">site</a>'),
    })
    const event = candidate(['https://www.instagram.com/devopsdaysrecife/', 'https://linktr.ee/devopsdaysrecife'])

    const found = await findOfficialLink(event, fake.options)

    expect(found?.url).toBe('https://devopsdaysrecife.com.br/')
    expect(fake.calls).toHaveLength(2)
  })

  it('spends at most two requests per candidate', async () => {
    const fake = client({
      'https://www.instagram.com/devopsdaysrecife/': page('<a href="https://example.test/nothing">x</a>'),
      'https://www.linkedin.com/company/devopsdaysrecife': page('<a href="https://example.test/nothing">x</a>'),
      'https://linktr.ee/devopsdaysrecife': page('<a href="https://devopsdaysrecife.com.br/">site</a>'),
    })
    const event = candidate([
      'https://www.instagram.com/devopsdaysrecife/',
      'https://www.linkedin.com/company/devopsdaysrecife',
      'https://linktr.ee/devopsdaysrecife',
    ])

    const found = await findOfficialLink(event, fake.options)

    expect(found).toBeNull()
    expect(fake.calls).toHaveLength(2)
  })

  it('never invents a link from a host that says nothing about the event', async () => {
    const fake = client({
      'https://www.instagram.com/devopsdaysrecife/': page('<a href="https://example.com/evento">parceiro</a>'),
    })

    await expect(findOfficialLink(candidate(['https://www.instagram.com/devopsdaysrecife/']), fake.options))
      .resolves
      .toBeNull()
  })

  it('ignores a host that only matches boilerplate words of the name', async () => {
    const fake = client({
      'https://www.instagram.com/meetuptechrecife/': page('<a href="https://techcrunch.com/">notícia</a>'),
    })
    const event = candidate(['https://www.instagram.com/meetuptechrecife/'], 'Meetup Tech Recife')

    await expect(findOfficialLink(event, fake.options)).resolves.toBeNull()
  })

  it('prefers the host that matches more of the name', async () => {
    const fake = client({
      'https://www.instagram.com/devopsdaysrecife/': page(`
        <a href="https://recife.turismo.br/">turismo</a>
        <a href="https://devopsdaysrecife.com.br/">site</a>
      `),
    })

    const found = await findOfficialLink(candidate(['https://www.instagram.com/devopsdaysrecife/']), fake.options)

    expect(found?.url).toBe('https://devopsdaysrecife.com.br/')
  })
})

describe('distinctiveWords', () => {
  it('keeps the words that identify the edition and drops the boilerplate', () => {
    expect(distinctiveWords('DevOpsDays Recife 2026')).toEqual(['devopsdays', 'recife'])
    expect(distinctiveWords('Meetup Tech Recife')).toEqual(['recife'])
    expect(distinctiveWords('Evento Online 2026')).toEqual([])
  })

  it('is accent-insensitive', () => {
    expect(distinctiveWords('Conferência Brasileira de DevOps')).toEqual(['brasileira', 'devops'])
  })
})

describe('outboundLinks', () => {
  it('keeps external sites in order and drops social, assets and relatives', () => {
    const html = `
      <a href="https://devopsdaysrecife.com.br/">um</a>
      <a href="https://www.instagram.com/p/abc/">social</a>
      <a href="https://scontent.cdninstagram.com/logo.png">asset</a>
      <a href="https://devopsdaysrecife.com.br/">um de novo</a>
      <a href="/relativo">relativo</a>
      <a href="//cd.devopsdaysrecife.com.br/ingressos">sem esquema</a>
    `

    expect(outboundLinks(html)).toEqual([
      'https://devopsdaysrecife.com.br/',
      'https://cd.devopsdaysrecife.com.br/ingressos',
    ])
  })
})

describe('--find-links', () => {
  it('is off unless asked for', () => {
    const off = parseArgs([])
    expect('error' in off ? off.error : off.findLinks).toBe(false)

    const on = parseArgs(['--find-links'])
    expect('error' in on ? on.error : on.findLinks).toBe(true)
  })
})

describe('findOfficialLink: stats and aggregator pages', () => {
  it('reads an aggregator page for the event and counts what it did', async () => {
    const html = '<a href="https://rogadx.com/">site</a>'
    const response = (body: string) => new Response(body, { status: 200 })

    const stats = { considered: 0, pagesRead: 0, blocked: 0, found: 0 }
    const link = await findOfficialLink(
      {
        name: 'RogaDX 2025',
        source: 'agenda-tech',
        sourceUrl: 'https://divulga.dev/eventos/rogadx-2025',
        links: [{ title: 'Página do evento', url: 'https://divulga.dev/eventos/rogadx-2025' }],
      } as never,
      { fetchImpl: async () => response(html) } as never,
      stats,
    )

    expect(link?.url).toBe('https://rogadx.com/')
    expect(stats).toEqual({ considered: 1, pagesRead: 1, blocked: 0, found: 1 })
  })

  it('counts a blocked page instead of hiding it', async () => {
    const stats = { considered: 0, pagesRead: 0, blocked: 0, found: 0 }
    const link = await findOfficialLink(
      { name: 'XibéSec 2025', source: 'agenda-tech', links: [{ title: 'Instagram', url: 'https://www.instagram.com/xibesec/' }] } as never,
      { fetchImpl: async () => new Response('nope', { status: 403 }) } as never,
      stats,
    )

    expect(link).toBeNull()
    expect(stats).toEqual({ considered: 1, pagesRead: 0, blocked: 1, found: 0 })
  })
})
