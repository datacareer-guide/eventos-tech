/**
 * frontin.floripa.br adapter tests. Offline by construction: the adapter gets a
 * fake `fetch`, the clock is pinned, and the markup below is the live page as
 * served on 2026-12-02 (header, location card, ticket lots, FAQ answer, meta),
 * copied tag for tag including Astro's `data-astro-cid-*` hooks — the selectors
 * have to survive them.
 */

import { describe, expect, it } from 'vitest'

import {
  fetchFrontin,
  parseBrl,
  parseDateText,
  parseEditionArchives,
  parseEditionLabel,
  parseFrontinPage,
  parseTicketLots,
  splitVenue,
  toFrontinCandidate,
} from '../scripts/ingest/adapters/frontin'

const NOW = new Date('2026-12-02T12:00:00.000Z')
const FETCHED_AT = '2026-12-02T12:00:00.000Z'
const PAGE_URL = 'https://frontin.floripa.br/'
const OPTIONS = { now: NOW, throttleMs: 0, cacheTtlMs: 0 }

const META = ''
  + '<meta property="og:title" content="Front in Floripa 2026">'
  + '<meta name="description" content="Maior evento front-end do Brasil">'
  + '<meta property="og:image" content="https://frontin.floripa.br/social.png">'

const EDITION = '<span class="header-edition" data-astro-cid-nen7h5rs>12ª Edição • 2026</span>'

const HERO = '<div class="header-content__info--date" data-astro-cid-nen7h5rs>'
  + '<div class="header-content__info--date-icon" data-astro-cid-nen7h5rs></div>'
  + '<span class="header-content__info--date-text" data-astro-cid-nen7h5rs>28 Novembro 2026</span>'
  + '<div class="header-content__info--date-icon icon-location" data-astro-cid-nen7h5rs></div>'
  + '<span class="header-content__info--date-text text-location" data-astro-cid-nen7h5rs>ACM '
  + '<span data-astro-cid-nen7h5rs>• Florianópolis</span></span></div>'

const LOCATION = '<section class="location" aria-labelledby="location-title" data-astro-cid-rjm2jqzt>'
  + '<div class="location-card" data-astro-cid-rjm2jqzt>'
  + '<div class="location-content" data-astro-cid-rjm2jqzt>'
  + '<div class="kicker" data-astro-cid-nlohkxn2><div class="kicker-icon" data-astro-cid-nlohkxn2></div>'
  + '<span class="kicker-text" data-astro-cid-nlohkxn2>Local do evento</span></div>'
  + '<div class="location-venue" data-astro-cid-rjm2jqzt><div class="location-name" data-astro-cid-rjm2jqzt>'
  + '<h2 id="location-title" data-astro-cid-rjm2jqzt>ACM</h2></div></div>'
  + '<address class="location-address" data-astro-cid-rjm2jqzt>'
  + '<span data-astro-cid-rjm2jqzt>Rod. José Carlos Daux, 3854 – SC 401</span>'
  + '<span data-astro-cid-rjm2jqzt>Bairro Saco Grande</span>'
  + '<span data-astro-cid-rjm2jqzt>Florianópolis – SC – Brasil</span></address>'
  + '<a href="https://goo.gl/maps/GczP7jx3BpRhrwTf8" target="_blank" '
  + 'class="button button-undefined button-size-small  svelte-1j8p21y" aria-label="Como chegar">Como chegar</a>'
  + '</div></div></section>'

const LANYARD = '<article class="lanyard-card" data-astro-cid-sds4ezao>'
  + '<span class="lanyard-edition" data-astro-cid-sds4ezao>12ª edição</span>'
  + '<h3 class="lanyard-title" data-astro-cid-sds4ezao>Front in Floripa</h3>'
  + '<span class="lanyard-year" data-astro-cid-sds4ezao>2026</span>'
  + '<dl class="lanyard-meta" data-astro-cid-sds4ezao>'
  + '<div data-astro-cid-sds4ezao><dt data-astro-cid-sds4ezao>Quando</dt>'
  + '<dd data-astro-cid-sds4ezao>28 NOV 2026</dd></div>'
  + '<div data-astro-cid-sds4ezao><dt data-astro-cid-sds4ezao>Onde</dt>'
  + '<dd data-astro-cid-sds4ezao>Florianópolis, BR</dd></div></dl></article>'

/** Sold out: every lot carries the `sold-out` class and the disabled button. */
const LOTS_SOLD_OUT = '<ul class="tickets-lots" data-astro-cid-lx76vjyz>'
  + '<li class="tickets-lot sold-out " data-astro-cid-lx76vjyz>'
  + '<span class="tickets-lot-number" data-astro-cid-lx76vjyz>00</span>'
  + '<div class="tickets-lot-name" data-astro-cid-lx76vjyz>'
  + '<strong data-astro-cid-lx76vjyz>Early Bird</strong>'
  + '<span class="sold-out-label" data-astro-cid-lx76vjyz>Esgotado</span></div>'
  + '<span class="tickets-lot-value" data-astro-cid-lx76vjyz>R$ 199</span></li>'
  + '<li class="tickets-lot sold-out " data-astro-cid-lx76vjyz>'
  + '<span class="tickets-lot-number" data-astro-cid-lx76vjyz>01</span>'
  + '<div class="tickets-lot-name" data-astro-cid-lx76vjyz>'
  + '<strong data-astro-cid-lx76vjyz>Primeiro Lote</strong>'
  + '<span class="sold-out-label" data-astro-cid-lx76vjyz>Esgotado</span></div>'
  + '<span class="tickets-lot-value" data-astro-cid-lx76vjyz>R$ 249</span></li>'
  + '<li class="tickets-lot sold-out " data-astro-cid-lx76vjyz>'
  + '<span class="tickets-lot-number" data-astro-cid-lx76vjyz>02</span>'
  + '<div class="tickets-lot-name" data-astro-cid-lx76vjyz>'
  + '<strong data-astro-cid-lx76vjyz>Segundo Lote</strong>'
  + '<span class="sold-out-label" data-astro-cid-lx76vjyz>Esgotado</span></div>'
  + '<span class="tickets-lot-value" data-astro-cid-lx76vjyz>R$ 287</span></li>'
  + '<li class="tickets-lot sold-out " data-astro-cid-lx76vjyz>'
  + '<span class="tickets-lot-number" data-astro-cid-lx76vjyz>03</span>'
  + '<div class="tickets-lot-name" data-astro-cid-lx76vjyz>'
  + '<strong data-astro-cid-lx76vjyz>Lote Extra</strong>'
  + '<span class="sold-out-label" data-astro-cid-lx76vjyz>Esgotado</span></div>'
  + '<span class="tickets-lot-value" data-astro-cid-lx76vjyz>R$ 299</span></li></ul>'

/** On sale: no `sold-out` class, no label, and the CTA is a real anchor. */
const LOTS_ON_SALE = '<ul class="tickets-lots" data-astro-cid-lx76vjyz>'
  + '<li class="tickets-lot " data-astro-cid-lx76vjyz>'
  + '<span class="tickets-lot-number" data-astro-cid-lx76vjyz>00</span>'
  + '<div class="tickets-lot-name" data-astro-cid-lx76vjyz>'
  + '<strong data-astro-cid-lx76vjyz>Primeiro Lote</strong></div>'
  + '<span class="tickets-lot-value" data-astro-cid-lx76vjyz>R$ 249</span></li></ul>'

const ACTIONS_SOLD_OUT = '<div class="header-content__info--actions" data-astro-cid-nen7h5rs>'
  + '<button type="button" disabled="" class="button button-ticket button-size-undefined inactive svelte-1j8p21y" '
  + 'aria-label="Ingressos esgotados"><span class="button-icon svelte-1j8p21y" aria-hidden="true"></span> '
  + 'Ingressos esgotados</button></div>'

const ACTIONS_ON_SALE = '<div class="header-content__info--actions" data-astro-cid-nen7h5rs>'
  + '<a href="https://www.sympla.com.br/evento/front-in-floripa-2027/123456" target="_blank" '
  + 'class="button button-ticket button-size-undefined svelte-1j8p21y">Garantir ingresso</a></div>'

const FAQ = '<div class="faq-item" data-astro-cid-jo6i4kqk>'
  + '<h3 data-astro-cid-jo6i4kqk>Quando e onde vai acontecer o Front in Floripa 2026?</h3>'
  + '<p data-astro-cid-jo6i4kqk>O evento acontecerá no dia <strong>28 de novembro de 2026</strong>, '
  + 'em <strong>Florianópolis</strong>, das <strong>8h às 19h</strong>. '
  + 'O local será na <strong>ACM – Associação Catarinense de Medicina</strong>.</p></div>'

const FAQ_OTHER_FIRST = '<div class="faq-item" data-astro-cid-jo6i4kqk>'
  + '<h3 data-astro-cid-jo6i4kqk>O que é o Front in Floripa?</h3>'
  + '<p data-astro-cid-jo6i4kqk>O <strong>Front in Floripa</strong> é um evento de tecnologia que '
  + 'acontece em Florianópolis/SC desde 2013.</p></div>'

function page(parts: string[]): string {
  return `<html><head>${META}<title>Front in Floripa 2026 • Maior evento front-end do Brasil</title></head>`
    + `<body><header>${parts.join('')}</header></body></html>`
}

const ARCHIVE_SELECT = '<div class="footer-editions" data-astro-cid-jo6i4kqk><div class="select-wrapper" data-astro-cid-jo6i4kqk>'
  + '<div class="select" data-astro-cid-jo6i4kqk>'
  + '<label class="visually-hidden" for="editions" data-astro-cid-jo6i4kqk>Escolha uma edição anterior</label>'
  + '<select name="editions" id="editions" data-astro-cid-jo6i4kqk>'
  + '<option value="none" data-astro-cid-jo6i4kqk>Edições anteriores</option>'
  + '<option value="https://2025.frontin.floripa.br" data-astro-cid-jo6i4kqk>2025</option>'
  + '<option value="https://2022.frontin.floripa.br" data-astro-cid-jo6i4kqk>2022</option>'
  + '<option value="http://2019.frontinfloripa.com.br" data-astro-cid-jo6i4kqk>2019</option>'
  + '</select></div></div></div>'

const LIVE_HTML = page([EDITION, HERO, ACTIONS_SOLD_OUT, LOCATION, LANYARD, LOTS_SOLD_OUT, FAQ_OTHER_FIRST, FAQ, ARCHIVE_SELECT])

/** 2025 kept the earlier design: the date and the city share a subtitle line. */
const ARCHIVE_2025_HTML = '<html><head>'
  + '<meta property="og:title" content="Front in Floripa 2025 • Maior evento front-end do Brasil em 2025">'
  + '</head><body><header>'
  + '<span class="header-edition" data-astro-cid-3ef6ksr2>11ª Edição • 2025</span>'
  + '<h3 class="header-subtitle" data-astro-cid-3ef6ksr2>'
  + '<span class="header-subtitle--date" data-astro-cid-3ef6ksr2> 15 Novembro 2025 </span>'
  + '<span class="header-subtitle--location" data-astro-cid-3ef6ksr2> ACM • Florianópolis </span>'
  + '</h3><div class="header-badge" data-astro-cid-3ef6ksr2>SOLD OUT</div></header></body></html>'

/** 2022 printed a dotted date and linked its Sympla sales page through `button-off`. */
const ARCHIVE_2022_HTML = '<html><head>'
  + '<meta property="og:title" content="Front in Floripa 2022 • Maior evento front-end de Santa Catarina">'
  + '</head><body><header>'
  + '<div class="header-edition astro-CJKJYWTV">8ª Edição – 2022</div>'
  + '<h2 class="header-subtitle astro-CJKJYWTV">'
  + '<span class="header-date astro-CJKJYWTV">19.Novembro.2022</span> Hotel Maria do Mar </h2>'
  + '<div class="header-button astro-CJKJYWTV">'
  + '<a class="button button-off astro-CJKJYWTV" '
  + 'href="https://www.sympla.com.br/front-in-floripa-2022__1706770"> Ingressos esgotados </a>'
  + '</div></header></body></html>'

/** 2019 has none of the three date selectors: the year lives only in the title. */
const ARCHIVE_2019_HTML = '<html><head>'
  + '<meta property="og:title" content="Front in Floripa 2019">'
  + '</head><body>'
  + '<div>7ª Edição — 2019</div><h4>30/Novembro</h4><p>Hotel Maria do Mar</p>'
  + '<a class="button" href="#ingressos">Ingressos Esgotados</a></body></html>'

/** Minimal Response stand-in; the adapter only reads `ok`, `status` and `text`. */
function responding(body: string, status = 200): typeof fetch {
  return async () => ({ ok: status >= 200 && status < 300, status, text: async () => body } as Response)
}

describe('parseTicketLots', () => {
  it('reads the 2022–23 design: soldout class, Esgotado message and ticket-value', () => {
    const html = '<div class="tickets-item"><div class="ticket-item false ticket-item--soldout">'
      + '<div class="ticket-item-soldout-message">Esgotado</div>'
      + '<h3 class="ticket-title">Early Bird</h3>'
      + '<p class="ticket-value"> R$ 99 </p>'
      + '<a class="button button-alt ticket-button" href="https://www.sympla.com.br/x">Comprar</a>'
      + '</div></div>'
    expect(parseTicketLots(html)).toEqual([{ name: 'Early Bird', price: 99, soldOut: true }])
  })

  it('reads the 2024–25 design: price cell with the availability in the CTA', () => {
    const html = '<div class="ticket-item"><h3 class="ticket-item-title">Evento</h3>'
      + '<p class="ticket-item-price"> R$ 190 </p>'
      + '<div class="ticket-item-cta"><a href="https://www.sympla.com.br/y" '
      + 'class="button button-small disabled"> SOLD OUT </a></div></div>'
    expect(parseTicketLots(html)).toEqual([{ name: 'Evento', price: 190, soldOut: true }])
  })

  it('prefers the current <li class="tickets-lot"> table', () => {
    expect(parseTicketLots(LOTS_SOLD_OUT).map(lot => lot.name)).toEqual([
      'Early Bird',
      'Primeiro Lote',
      'Segundo Lote',
      'Lote Extra',
    ])
  })
})

describe('splitVenue', () => {
  it('separates the venue from the city on one subtitle line', () => {
    expect(splitVenue('ACM • Florianópolis')).toEqual({ venue: 'ACM', city: 'Florianópolis' })
    expect(splitVenue('ACM')).toEqual({ venue: 'ACM', city: null })
    expect(splitVenue(null)).toEqual({ venue: null, city: null })
  })
})

describe('parseDateText', () => {
  it('reads the hero spelling and the FAQ spelling the same way', () => {
    expect(parseDateText('28 Novembro 2026')).toMatchObject({ startDate: '2026-11-28', endDate: null, year: 2026 })
    expect(parseDateText('28 de novembro de 2026')).toMatchObject({ startDate: '2026-11-28', year: 2026 })
    expect(parseDateText('28 NOV 2026')).toMatchObject({ startDate: '2026-11-28', year: 2026 })
    expect(parseDateText('19.Novembro.2022')).toMatchObject({ startDate: '2022-11-19', year: 2022 })
  })

  it('keeps a single-month range as two published days', () => {
    expect(parseDateText('27 e 28 de novembro de 2026')).toMatchObject({
      startDate: '2026-11-27',
      endDate: '2026-11-28',
    })
    expect(parseDateText('27 a 29 de março de 2027')).toMatchObject({
      startDate: '2027-03-27',
      endDate: '2027-03-29',
    })
  })

  it('refuses a range that crosses months instead of collapsing it', () => {
    // Two months on the line: the parser has no day for December's half.
    expect(parseDateText('28 de novembro a 2 de dezembro de 2026').startDate).toBeNull()
  })

  it('refuses impossible days and the edition ordinal', () => {
    expect(parseDateText('31 de fevereiro de 2026').startDate).toBeNull()
    expect(parseDateText('12ª Edição • 2026').startDate).toBeNull()
    expect(parseDateText('em breve')).toMatchObject({ startDate: null, year: null })
  })

  it('keeps the published text so a curator can re-check it', () => {
    expect(parseDateText('  28  Novembro 2026 ').text).toBe('28 Novembro 2026')
  })
})

describe('parseEditionLabel', () => {
  it('reads the ordinal and the year', () => {
    expect(parseEditionLabel('12ª Edição • 2026')).toEqual({ edition: 12, year: 2026 })
    expect(parseEditionLabel('12ª edição')).toEqual({ edition: 12, year: null })
  })

  it('says nothing it was not told', () => {
    expect(parseEditionLabel(null)).toEqual({ edition: null, year: null })
    expect(parseEditionLabel('Front in Floripa')).toEqual({ edition: null, year: null })
  })
})

describe('parseBrl', () => {
  it('reads the lot values the page prints', () => {
    expect(parseBrl('R$ 199')).toBe(199)
    expect(parseBrl('R$ 1.299')).toBe(1299)
    expect(parseBrl('R$ 249,90')).toBe(249.9)
  })

  it('returns nothing for a non-price', () => {
    expect(parseBrl('Esgotado')).toBeNull()
  })
})

describe('parseFrontinPage on the live markup', () => {
  const edition = parseFrontinPage(LIVE_HTML, { fetchedAt: FETCHED_AT, pageUrl: PAGE_URL })

  it('finds exactly one edition, from the header', () => {
    expect(edition).not.toBeNull()
    expect(edition?.year).toBe(2026)
    expect(edition?.edition).toBe(12)
    expect(edition?.name).toBe('Front in Floripa 2026')
  })

  it('takes the date from the hero span, not from the location span beside it', () => {
    expect(edition?.startDate).toBe('2026-11-28')
    expect(edition?.dateSource).toBe('hero')
    expect(edition?.dateText).toBe('28 Novembro 2026')
  })

  it('reads the venue name and split the address into city/state', () => {
    expect(edition?.venue).toBe('ACM')
    expect(edition?.city).toBe('Florianópolis')
    expect(edition?.state).toBe('SC')
    expect(edition?.address).toContain('Rod. José Carlos Daux, 3854')
  })

  it('reads every lot as sold out, with the names and not the labels', () => {
    expect(edition?.lots.map(lot => lot.name)).toEqual(['Early Bird', 'Primeiro Lote', 'Segundo Lote', 'Lote Extra'])
    expect(edition?.lots.map(lot => lot.price)).toEqual([199, 249, 287, 299])
    expect(edition?.soldOut).toBe(true)
  })

  it('reports no ticket link while the CTA is a disabled button', () => {
    expect(edition?.ticketUrl).toBeNull()
  })

  it('keeps the banner the page advertises', () => {
    expect(edition?.image).toBe('https://frontin.floripa.br/social.png')
    expect(edition?.description).toBe('Maior evento front-end do Brasil')
  })
})

describe('toFrontinCandidate', () => {
  const edition = parseFrontinPage(LIVE_HTML, { fetchedAt: FETCHED_AT, pageUrl: PAGE_URL })!
  const candidate = toFrontinCandidate(edition, { fetchedAt: FETCHED_AT, pageUrl: PAGE_URL })

  it('is a confirmed, in-person, single-day event in Florianópolis', () => {
    expect(candidate).toMatchObject({
      externalId: 'frontin-2026',
      name: 'Front in Floripa 2026',
      startDate: '2026-11-28',
      editionYear: 2026,
      timezone: 'America/Sao_Paulo',
      status: 'confirmed',
      format: 'in-person',
      city: 'Florianópolis',
      state: 'SC',
      country: 'BR',
      venue: 'ACM',
      categories: ['frontend'],
    })
    expect(candidate.endDate).toBeUndefined()
  })

  it('points links[0] and sources[0] at the organiser page', () => {
    expect(candidate.links?.[0]).toEqual({ title: 'Site do evento', url: 'https://frontin.floripa.br/' })
    expect(candidate.links).toHaveLength(1)
    expect(candidate.sources).toEqual([{ provider: 'frontin.floripa.br', url: PAGE_URL, fetchedAt: FETCHED_AT }])
  })

  it('reports the sold-out lots as an unavailable, priced ticket', () => {
    expect(candidate.tickets?.available).toBe(false)
    expect(candidate.tickets?.url).toBeNull()
    expect(candidate.tickets?.price).toEqual({
      from: 199,
      currency: 'BRL',
      note: 'ingressos de 2026: R$ 199–299, todos esgotados',
    })
  })

  it('says out loud that the source publishes no start time', () => {
    expect(candidate.notes?.join(' ')).toContain('dia inteiro')
    expect(candidate.startDate).not.toContain('T')
  })
})

describe('parseFrontinPage fallbacks', () => {
  it('uses the FAQ answer when the hero span is gone', () => {
    const html = page([EDITION, ACTIONS_SOLD_OUT, LOCATION, LOTS_SOLD_OUT, FAQ])
    const edition = parseFrontinPage(html, { fetchedAt: FETCHED_AT, pageUrl: PAGE_URL })
    expect(edition?.startDate).toBe('2026-11-28')
    expect(edition?.dateSource).toBe('faq')
  })

  it('uses the lanyard card when both hero and FAQ are gone', () => {
    const html = page([EDITION, ACTIONS_SOLD_OUT, LOCATION, LANYARD, LOTS_SOLD_OUT])
    const edition = parseFrontinPage(html, { fetchedAt: FETCHED_AT, pageUrl: PAGE_URL })
    expect(edition?.startDate).toBe('2026-11-28')
    expect(edition?.dateSource).toBe('lanyard')
  })

  it('falls back to the edition year in og:title when the header span is gone', () => {
    const html = page([HERO, LOCATION, LOTS_SOLD_OUT])
    const edition = parseFrontinPage(html, { fetchedAt: FETCHED_AT, pageUrl: PAGE_URL })
    expect(edition?.year).toBe(2026)
    expect(edition?.edition).toBeNull()
    expect(edition?.startDate).toBe('2026-11-28')
  })

  it('reads a ticket anchor and drops the sold-out claim when lots are open', () => {
    const html = page([EDITION, HERO, ACTIONS_ON_SALE, LOCATION, LOTS_ON_SALE, FAQ])
    const edition = parseFrontinPage(html, { fetchedAt: FETCHED_AT, pageUrl: PAGE_URL })!
    expect(edition.ticketUrl).toBe('https://www.sympla.com.br/evento/front-in-floripa-2027/123456')
    expect(edition.soldOut).toBe(false)
    const candidate = toFrontinCandidate(edition, { fetchedAt: FETCHED_AT, pageUrl: PAGE_URL })
    expect(candidate.tickets?.available).toBe(true)
    expect(candidate.tickets?.url).toBe('https://www.sympla.com.br/evento/front-in-floripa-2027/123456')
    expect(candidate.links?.map(link => link.url)).toEqual([PAGE_URL, candidate.tickets?.url])
    // A single lot means no invented price range in the note.
    expect(candidate.tickets?.price).toEqual({ from: 249, currency: 'BRL' })
  })

  it('reads the footer archive list', () => {
    expect(parseEditionArchives(LIVE_HTML, PAGE_URL)).toEqual([
      { year: 2025, url: 'https://2025.frontin.floripa.br/' },
      { year: 2022, url: 'https://2022.frontin.floripa.br/' },
      { year: 2019, url: 'http://2019.frontinfloripa.com.br/' },
    ])
    expect(parseEditionArchives('<html><body><h1>nada</h1></body></html>', PAGE_URL)).toEqual([])
  })

  it('reads the archive design of 2023–2025 from the subtitle spans', () => {
    const edition = parseFrontinPage(ARCHIVE_2025_HTML, {
      fetchedAt: FETCHED_AT,
      pageUrl: 'https://2025.frontin.floripa.br/',
    })
    expect(edition).toMatchObject({
      year: 2025,
      edition: 11,
      startDate: '2025-11-15',
      dateSource: 'subtitle',
      venue: 'ACM',
      city: 'Florianópolis',
      soldOut: true,
    })
  })

  it('reads the 2022 design: dotted date, plain-text venue, Sympla CTA', () => {
    const edition = parseFrontinPage(ARCHIVE_2022_HTML, {
      fetchedAt: FETCHED_AT,
      pageUrl: 'https://2022.frontin.floripa.br/',
    })!
    expect(edition).toMatchObject({
      year: 2022,
      edition: 8,
      startDate: '2022-11-19',
      dateSource: 'dotted',
      venue: 'Hotel Maria do Mar',
    })
    expect(edition.ticketUrl).toBe('https://www.sympla.com.br/front-in-floripa-2022__1706770')
    expect(edition.soldOut).toBe(true)
  })

  it('reads 30/Novembro as nothing at all rather than guessing the year', () => {
    const edition = parseFrontinPage(ARCHIVE_2019_HTML, {
      fetchedAt: FETCHED_AT,
      pageUrl: 'http://2019.frontinfloripa.com.br/',
    })
    // The page states 2019 in the ordinal, so the edition exists — with no date.
    expect(edition?.year).toBe(2019)
    expect(edition?.startDate).toBeNull()
  })

  it('returns null when the page states no year at all — a redesign, not an event', () => {
    const html = '<html><head><title>Front in Floripa</title></head><body><h1>Em breve</h1></body></html>'
    expect(parseFrontinPage(html, { fetchedAt: FETCHED_AT, pageUrl: PAGE_URL })).toBeNull()
  })
})

describe('fetchFrontin', () => {
  it('reads the homepage once and returns the edition', async () => {
    let calls = 0
    const result = await fetchFrontin({
      ...OPTIONS,
      fetchImpl: (async () => {
        calls += 1
        return { ok: true, status: 200, text: async () => LIVE_HTML } as Response
      }) as unknown as typeof fetch,
    })

    expect(calls).toBe(1)
    expect(result.requests).toBe(1)
    expect(result.candidates).toHaveLength(1)
    expect(result.candidates[0]?.startDate).toBe('2026-11-28')
    expect(result.warnings).toEqual([])
    expect(result.notes?.join(' ')).toContain('3 edição(ões) anterior(es)')
  })

  it('does not read the archive unless includePast is set', async () => {
    const urls: string[] = []
    await fetchFrontin({
      ...OPTIONS,
      fetchImpl: (async (input: RequestInfo | URL) => {
        urls.push(String(input))
        return { ok: true, status: 200, text: async () => LIVE_HTML } as Response
      }) as unknown as typeof fetch,
    })
    expect(urls).toEqual([PAGE_URL])
  })

  it('walks the footer archive on a backfill run, one request per edition', async () => {
    const pages: Record<string, string> = {
      [PAGE_URL]: LIVE_HTML,
      'https://2025.frontin.floripa.br/': ARCHIVE_2025_HTML,
      'https://2022.frontin.floripa.br/': ARCHIVE_2022_HTML,
      'http://2019.frontinfloripa.com.br/': ARCHIVE_2019_HTML,
    }
    const urls: string[] = []
    const result = await fetchFrontin({
      ...OPTIONS,
      includePast: true,
      fetchImpl: (async (input: RequestInfo | URL) => {
        const url = String(input)
        urls.push(url)
        return { ok: true, status: 200, text: async () => pages[url] ?? '' } as Response
      }) as unknown as typeof fetch,
    })

    expect(urls).toHaveLength(4)
    expect(result.requests).toBe(4)
    // 2026 from the homepage, 2025 and 2022 from their own designs; 2019 keeps
    // its dateless markup in `filtered` instead of being guessed at.
    expect(result.candidates.map(candidate => candidate.startDate)).toEqual([
      '2026-11-28',
      '2025-11-15',
      '2022-11-19',
    ])
    expect(result.filtered).toEqual([
      { name: 'Front in Floripa 2019', reason: 'edição anterior sem data no markup atual (design antigo)' },
    ])
    expect(result.candidates[1]?.sources[0]?.url).toBe('https://2025.frontin.floripa.br/')
    expect(result.candidates[1]?.links?.[0]?.url).toBe('https://2025.frontin.floripa.br/')
  })

  it('reports a blocked source instead of pretending there is no event', async () => {
    const result = await fetchFrontin({ ...OPTIONS, fetchImpl: responding('nope', 503) })
    expect(result.candidates).toEqual([])
    expect(result.warnings).toEqual([expect.objectContaining({ code: 'blocked', url: PAGE_URL })])
  })

  it('reports a network failure without throwing', async () => {
    const result = await fetchFrontin({
      ...OPTIONS,
      fetchImpl: (async () => {
        throw new Error('ECONNRESET')
      }) as unknown as typeof fetch,
    })
    expect(result.candidates).toEqual([])
    expect(result.warnings[0]?.message).toContain('ECONNRESET')
  })

  it('alarms with shape-changed when the header markup is rewritten', async () => {
    const stripped = '<html><head></head><body><h1>Front in Floripa</h1></body></html>'
    const result = await fetchFrontin({ ...OPTIONS, fetchImpl: responding(stripped) })
    expect(result.candidates).toEqual([])
    expect(result.warnings).toEqual([expect.objectContaining({ code: 'shape-changed' })])
  })

  it('still emits a candidate, with a warning, when the date is unreadable', async () => {
    const html = LIVE_HTML
      .replace('28 Novembro 2026', 'Em breve')
      .replace('28 de novembro de 2026', 'em breve')
      .replace('28 NOV 2026', 'em breve')
    const result = await fetchFrontin({ ...OPTIONS, fetchImpl: responding(html) })

    expect(result.candidates).toHaveLength(1)
    expect(result.candidates[0]?.startDate).toBeNull()
    expect(result.candidates[0]?.editionYear).toBe(2026)
    expect(result.candidates[0]?.status).toBe('announced')
    expect(result.warnings).toEqual([expect.objectContaining({ code: 'partial' })])
  })
})
