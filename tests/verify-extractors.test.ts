import { afterEach, describe, expect, it, vi } from 'vitest'
import { extractFacts, parsePortugueseDates, verifyCandidate } from '../scripts/ingest/verify'
import {
  monthsRange,
  parseEnglishDates,
  parseJsonPayload,
  parseNextDataEvent,
} from '../scripts/ingest/extractors/sources'
import type { CandidateEvent } from '../scripts/ingest/types'

/**
 * Every fragment below was copied from the live page with curl on 2026-12-02 and
 * trimmed to the part the extractor reads. Nothing here touches the network.
 */

/** https://www.sympla.com.br/evento/devfest-santos-2026/3599768 — the date is
 * rendered by JavaScript, but the page ships the event as this payload. */
const SYMPLA_DEVFEST_SANTOS = `<html><head><title>DevFest Santos 2026 | Sympla</title></head><body>
<div id="__next"></div>
<script id="__NEXT_DATA__" type="application/json">{"props":{"pageProps":{"hydrationData":{"userLocation":null,"eventHydration":{"event":{"id":3599768,"name":"DevFest Santos 2026","startDate":"2026-12-05T09:00:00","endDate":"2026-12-05T18:00:00","startDateMultiFormat":{"ptBR":"05/12/2026 09:00:00","default":"2026-12-05 09:00:00","ISO8601":"2026-12-05T09:00:00-03:00"},"endDateMultiFormat":{"ptBR":"05/12/2026 18:00:00","default":"2026-12-05 18:00:00","ISO8601":"2026-12-05T18:00:00-03:00"},"eventsAddress":{"id":1040140,"name":"São Judas - Unidade Unimonte","city":"Santos","state":"SP"}}}}}},"page":"/evento/[slug]/[id]","query":{"slug":"devfest-santos-2026","id":"3599768"},"__N_SSP":true}</script>
</body></html>`

/** https://thedevconf.com/tdc/2027/ — no edition has a date on this page. The
 * only day-and-month it prints is the 2026 Porto Alegre card, which is why the
 * edition year in the page title is never bound to it. */
const TDC_2027 = `<html><head><title>#TheDevConf 2027 | Home | The Developer's Conference 2027</title>
<meta name="description" lang="pt-br" content="O TheDevConf 2027 chegou! Participe do evento de onde estiver." /></head><body>
<nav><a href="https://thedevconf.com/tdc/2027/summit-sp/">TDC SUMMIT S&Atilde;O PAULO 2027</a>
<a href="https://thedevconf.com/tdc/2027/floripa/">TDC FLORIPA 2027</a>
<a href="https://thedevconf.com/tdc/2027/sao-paulo/">TDC S&Atilde;O PAULO 2027</a></nav>
<p>Sua jornada TDC 2027 &mdash; 8 cidades. 2 edi&ccedil;&otilde;es multitrilhas.</p>
<div class="card-2026"><a class="cdc-2026-porto-alegre" href="https://tdcxpoa.com.br/" aria-label="2026 ainda n&atilde;o acabou! TDCx Porto Alegre, 09 e 10 de dezembro">
<span class="chamada">2026 <span>ainda n&atilde;o</span> acabou!</span>
<span class="quando"><span class="local">Porto Alegre, RS</span> <span class="data">09 e 10/dez</span></span></a></div>
<script type="text/javascript">(function () { var inicio = new Date("2026-09-18T17:00:00-03:00"); var fim = new Date("2026-09-25T20:00:00-03:00"); })();</script>
</body></html>`

/** https://thedevconf.com/tdc/2026/sao-paulo/ — an edition page does date itself,
 * but only the day and month: `23 a 25 de setembro`, with the year living in the
 * title and nowhere near the digits. */
const TDC_2026_SAO_PAULO = `<html><head>
<meta property="og:description" content="O 2026 &eacute; um evento h&iacute;brido. Acompanhe online ou presencial, em S&Atilde;O PAULO, entre os dias 23 a 25 de setembro. Inscreva-se!" />
<title>#TheDevConf 2026 |TDC S&Atilde;O PAULO | The Developer's Conference 2026</title></head><body>
<p><span><i class="fas fa-map-marker-alt"></i> Pro Magno - S&atilde;o Paulo</span>
<span><i class="fas fa-calendar-alt"></i> 23 a 25 de setembro</span>
<span><i class="fas fa-users"></i> Presencial e Online</span></p>
</body></html>`

/** https://devopsdays.org/events/2026-salvador/welcome/ */
const DEVOPSDAYS_SALVADOR = `<html><body>
<div class=row><div class="col-md-12 content-text"><div class=row><div class=col-md-2><strong>Dates</strong></div><div class=col-md-8>Saturday, Dec 5, 2026 - Saturday, Dec 5, 2026</div></div></div></div>
<p class="event-details"><time class=dt-start datetime=2026-12-05T08:00:00-0300>December 5, 2026</time></p>
</body></html>`

/** https://devopsdays.org/events/2027-belo-horizonte/welcome/ — no `Dates` row,
 * the same day in the header only. */
const DEVOPSDAYS_BELO_HORIZONTE = `<html><body>
<h1>DevOpsDays Belo Horizonte 2027</h1>
<p><time class=dt-start datetime=2027-05-15T09:00:00-0300>May 15, 2027</time></p>
</body></html>`

/** https://devopsdays.org/events/2027-florianopolis/welcome/ — still undated. */
const DEVOPSDAYS_FLORIANOPOLIS = `<html><body>
<div class=col-md-6><h3>DevOpsDays in Florianópolis</h3><hr>
<div class=row><div class=col-md-2><strong>Date</strong></div><div class=col-md-4>A definir</div></div>
<div class=row><div class=col-md-2><strong>Sponsors</strong></div><div class=col-md-6><a href=/events/2027-florianopolis/sponsor>Apoie o DevOpsDays Florianópolis 2027!</a></div></div>
</div></body></html>`

/** https://agiletrendsbr.com/ — one card per edition, dates without a year. */
const TRENDS_HOME = `<html><body>
<section class="nh-bloco nh-eventos" id="eventos">
<div class="nh-ev-grid">
<article class="nh-ev-card nh-ev-sp">
<a href="https://agiletrendsbr.com/agile-trends-2027/" class="nh-ev-img-link"><img decoding="async" src="https://agiletrendsbr.com/2021/wp-content/uploads/2026/11/at27-kv.webp" alt="Trends São Paulo 2027"></a>
<div class="nh-ev-corpo">
<span class="nh-ev-badge nh-ev-badge-ativo">Inscrições abertas</span>
<h3 class="nh-ev-nome"><a href="https://agiletrendsbr.com/agile-trends-2027/">Trends São Paulo 2027</a></h3>
<p class="nh-ev-linha nh-ev-linha-data">4 a 7 de maio</p>
<p class="nh-ev-linha">São Paulo · Frei Caneca</p>
<p class="nh-ev-desc">Cases de tecnologia e negócio.</p>
</div></article>
<article class="nh-ev-card nh-ev-gov">
<div class="nh-ev-corpo">
<h3 class="nh-ev-nome"><a href="https://agiletrendsbr.com/trends-gov-2027/">Trends Gov 2027</a></h3>
<p class="nh-ev-linha nh-ev-linha-data">30 de agosto a 2 de setembro</p>
<p class="nh-ev-linha">Brasília</p>
</div></article>
<article class="nh-ev-card nh-ev-ne">
<div class="nh-ev-corpo">
<h3 class="nh-ev-nome"><a href="https://agiletrendsbr.com/trends-nordeste-2027/">Trends Nordeste 2027</a></h3>
<p class="nh-ev-linha nh-ev-linha-data">Junho</p>
<p class="nh-ev-linha">Recife</p>
</div></article>
</div></section></body></html>`

/** https://codecon.dev/select — no JSON payload, no constructor in the text
 * ("14 de novembro", no year), and no extractor for the host. */
const CODECON_SELECT = `<html><head><title>Select Experience - Codecon</title></head><body>
<p>Select Experience - 14 de novembro</p>
<p>O encontro anual dos devs que chegaram ao topo.</p>
</body></html>`

/** The shape of the generic fallback. No page in the current archive reaches it,
 * so this fragment is written by hand: an `application/json` block that names an
 * event and carries ISO dates. */
const JSON_PAYLOAD = `<html><body>
<script type="application/json">{"event":{"name":"DevFest Santos 2026","startDate":"2026-12-05T09:00:00-03:00","endDate":"2026-12-05T18:00:00-03:00"}}</script>
</body></html>`

/** The same payload, for another event: a page that dates somebody else. */
const JSON_PAYLOAD_OTHER = `<html><body>
<script type="application/json">{"event":{"name":"DevFest Recife 2026","startDate":"2026-12-05T09:00:00-03:00","endDate":"2026-12-05T18:00:00-03:00"}}</script>
</body></html>`

/** https://latinoware.org/ — a WordPress graph that names the event and dates it
 * the day the page was last edited. Nothing here is an event date. */
const LATINOWARE_GRAPH = `<html><body>
<script type="application/ld+json">{"@graph":[{"@type":"WebPage","@id":"https://latinoware.org/","url":"https://latinoware.org/","name":"Latinoware 2026 - Latinoware","datePublished":"2026-03-27T13:35:55+00:00","dateModified":"2026-03-27T13:35:57+00:00"},{"@type":"WebSite","@id":"https://latinoware.org/#website","url":"https://latinoware.org/","name":"Latinoware 2026"}]}</script>
<script type="application/json">{"baseUrl":"https://s.w.org/images/core/emoji/17.0.2/72x72/","ext":".png","source":{"concatemoji":"https://latinoware.org/wp-includes/js/wp-emoji-release.min.js"}}</script>
</body></html>`

function candidate(overrides: Partial<CandidateEvent> = {}): CandidateEvent {
  return {
    externalId: 'devfest-santos-2026',
    name: 'DevFest Santos 2026',
    startDate: '2026-12-05T09:00:00-03:00',
    endDate: '2026-12-05T18:00:00-03:00',
    format: 'in-person',
    city: 'Santos',
    state: 'SP',
    categories: ['devops'],
    links: [{ title: 'Website', url: 'https://www.sympla.com.br/evento/devfest-santos-2026/3599768' }],
    sources: [{ provider: 'sympla.com.br', url: 'https://www.sympla.com.br/evento/devfest-santos-2026/3599768', fetchedAt: '2026-12-02T00:00:00.000Z' }],
    ...overrides,
  }
}

function client(html: string) {
  return {
    fetchImpl: (async () => new Response(html, {
      status: 200,
      headers: { 'content-type': 'text/html' },
    })) as unknown as typeof fetch,
    throttleMs: 0,
    cacheTtlMs: 0,
  }
}

/** The verifier asks whether the event already happened; the fixtures are real
 * dates, so the clock is pinned to the day they were read. */
function atReadingTime() {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-02T12:00:00Z'))
}

afterEach(() => {
  vi.useRealTimers()
})

describe('Sympla __NEXT_DATA__', () => {
  it('reads the event dates out of the payload', () => {
    expect(parseNextDataEvent(SYMPLA_DEVFEST_SANTOS)).toEqual({
      startDate: '2026-12-05',
      endDate: '2026-12-05',
      city: null,
      name: 'DevFest Santos 2026',
      source: 'next-data',
    })
  })

  it('keeps the organiser calendar day, not the UTC one', () => {
    // 21:00 in São Paulo is already the next day in UTC.
    const late = SYMPLA_DEVFEST_SANTOS.replace(
      '"ISO8601":"2026-12-05T09:00:00-03:00"',
      '"ISO8601":"2026-12-05T21:30:00-03:00"',
    )
    expect(parseNextDataEvent(late)?.startDate).toBe('2026-12-05')
  })

  it('says nothing about a page with no payload', () => {
    expect(parseNextDataEvent(TRENDS_HOME)).toBeNull()
  })

  it('confirms a candidate whose page it can read', async () => {
    atReadingTime()
    const result = await verifyCandidate(
      candidate(),
      client(SYMPLA_DEVFEST_SANTOS),
    )

    expect(result.decision).toBe('confirmado')
    expect(result.confirmed).toContain('startDate')
    expect(result.note).toContain('next-data')
  })
})

describe('thedevconf.com', () => {
  it('extracts no date from the 2027 home, which publishes none', () => {
    expect(extractFacts(TDC_2027, {
      name: 'TDC São Paulo 2027',
      url: 'https://thedevconf.com/tdc/2027/',
    })).toBeNull()
  })

  it('does not bind the edition year to the year-less card on that page', () => {
    // The page is titled 2027 and its only day-and-month is 09 e 10/dez, from the
    // 2026 Porto Alegre edition: reading it as a 2027 date would be a guess.
    const facts = extractFacts(TDC_2027, { name: 'TDC São Paulo 2027', url: 'https://thedevconf.com/tdc/2027/' })
    expect(facts?.startDate ?? null).toBeNull()
  })

  it('leaves an edition page that dates itself without a year alone', () => {
    expect(extractFacts(TDC_2026_SAO_PAULO, {
      name: 'TDC São Paulo 2026',
      url: 'https://thedevconf.com/tdc/2026/sao-paulo/',
    })).toBeNull()
  })

  it('reports tbd with the host named', async () => {
    atReadingTime()
    const result = await verifyCandidate(
      candidate({
        name: 'TDC São Paulo 2027',
        startDate: '2027-08-03',
        endDate: '2027-08-05',
        links: [{ title: 'Website', url: 'https://thedevconf.com/tdc/2027/' }],
      }),
      client(TDC_2027),
    )

    expect(result.decision).toBe('tbd')
    expect(result.note).toContain('thedevconf.com')
  })
})

describe('agiletrendsbr.com', () => {
  it('reads the card that names the event, with the year its title states', () => {
    expect(extractFacts(TRENDS_HOME, {
      name: 'Trends São Paulo 2027',
      url: 'https://agiletrendsbr.com/',
    })).toEqual({
      startDate: '2027-05-04',
      endDate: '2027-05-07',
      city: null,
      name: 'Trends São Paulo 2027',
      source: 'host:agiletrendsbr.com',
    })
  })

  it('reads a range that crosses months', () => {
    expect(extractFacts(TRENDS_HOME, {
      name: 'Trends Gov 2027',
      url: 'https://agiletrendsbr.com/',
    })).toMatchObject({ startDate: '2027-08-30', endDate: '2027-09-02' })
  })

  it('refuses a card that states a month without a day', () => {
    expect(extractFacts(TRENDS_HOME, {
      name: 'Trends Nordeste 2027',
      url: 'https://agiletrendsbr.com/',
    })).toBeNull()
  })

  it('never answers with another edition on the same page', () => {
    expect(extractFacts(TRENDS_HOME, {
      name: 'Trends Recife 2027',
      url: 'https://agiletrendsbr.com/',
    })).toBeNull()
  })

  it('confirms a candidate from the card', async () => {
    atReadingTime()
    const result = await verifyCandidate(
      candidate({
        externalId: 'trends-sao-paulo-2027',
        name: 'Trends São Paulo 2027',
        startDate: '2027-05-04',
        endDate: '2027-05-07',
        city: 'São Paulo',
        links: [{ title: 'Website', url: 'https://agiletrendsbr.com/' }],
      }),
      client(TRENDS_HOME),
    )

    expect(result.decision).toBe('confirmado')
    expect(result.note).toContain('host:agiletrendsbr.com')
  })
})

describe('devopsdays.org', () => {
  it('reads the microformats time element', () => {
    expect(extractFacts(DEVOPSDAYS_SALVADOR, {
      name: 'DevOpsDays Salvador 2026',
      url: 'https://devopsdays.org/events/2026-salvador/welcome/',
    })).toEqual({
      startDate: '2026-12-05',
      endDate: null,
      city: null,
      name: null,
      source: 'host:devopsdays.org',
    })
  })

  it('reads a header date with no Dates row', () => {
    expect(extractFacts(DEVOPSDAYS_BELO_HORIZONTE, {
      name: 'DevOpsDays Belo Horizonte 2027',
      url: 'https://devopsdays.org/events/2027-belo-horizonte/welcome/',
    })?.startDate).toBe('2027-05-15')
  })

  it('falls back to the English Dates row', () => {
    const withoutTime = DEVOPSDAYS_SALVADOR.replace(/<time[\s\S]*?<\/time>/, '')
    expect(extractFacts(withoutTime, {
      name: 'DevOpsDays Salvador 2026',
      url: 'https://devopsdays.org/events/2026-salvador/welcome/',
    })).toMatchObject({ startDate: '2026-12-05', endDate: '2026-12-05' })
  })

  it('extracts nothing from a page whose date is still "a definir"', () => {
    expect(extractFacts(DEVOPSDAYS_FLORIANOPOLIS, {
      name: 'DevOpsDays Florianópolis 2027',
      url: 'https://devopsdays.org/events/2027-florianopolis/welcome/',
    })).toBeNull()
  })

  it('confirms a candidate whose page dates itself in English', async () => {
    atReadingTime()
    const result = await verifyCandidate(
      candidate({
        externalId: 'devopsdays-salvador-2026',
        name: 'DevOpsDays Salvador 2026',
        startDate: '2026-12-05T08:00:00-03:00',
        endDate: '2026-12-05T18:00:00-03:00',
        city: 'Salvador',
        links: [{ title: 'Website', url: 'https://devopsdays.org/events/2026-salvador/welcome/' }],
      }),
      client(DEVOPSDAYS_SALVADOR),
    )

    expect(result.decision).toBe('confirmado')
    expect(result.note).toContain('host:devopsdays.org')
  })
})

describe('a host with no extractor', () => {
  it('reads nothing and says so', async () => {
    atReadingTime()
    expect(extractFacts(CODECON_SELECT, {
      name: 'Select Experience',
      url: 'https://codecon.dev/select',
    })).toBeNull()

    const result = await verifyCandidate(
      candidate({
        externalId: 'select-experience',
        name: 'Select Experience',
        startDate: '2027-11-14',
        endDate: '2027-11-14',
        links: [{ title: 'Website', url: 'https://codecon.dev/select' }],
      }),
      client(CODECON_SELECT),
    )

    expect(result.decision).toBe('tbd')
    expect(result.note).toContain('codecon.dev')
  })
})

describe('the generic JSON payload fallback', () => {
  it('reads a block that names the event and carries ISO dates', () => {
    expect(parseJsonPayload(JSON_PAYLOAD, { name: 'DevFest Santos 2026' })).toEqual({
      startDate: '2026-12-05',
      endDate: '2026-12-05',
      city: null,
      name: 'DevFest Santos 2026',
      source: 'json-payload',
    })
  })

  it('refuses a block that dates another event', () => {
    expect(parseJsonPayload(JSON_PAYLOAD_OTHER, { name: 'DevFest Santos 2026' })).toBeNull()
  })

  it('refuses a block it cannot name the event in', () => {
    expect(parseJsonPayload(JSON_PAYLOAD, {})).toBeNull()
  })

  it('refuses a page that names the event and dates its own edit', () => {
    // datePublished is not a start date: reading it rewrote Latinoware 2026 to
    // the day of the last edit, in silence. Caught on the live page.
    expect(parseJsonPayload(LATINOWARE_GRAPH, { name: 'Latinoware 2026' })).toBeNull()
    expect(extractFacts(LATINOWARE_GRAPH, {
      name: 'Latinoware 2026',
      url: 'https://latinoware.org/',
    })).toBeNull()
  })

  it('lets the host extractor win over a payload the page also carries', () => {
    const mixed = DEVOPSDAYS_SALVADOR.replace('</body>', `${JSON_PAYLOAD}</body>`)
    expect(extractFacts(mixed, {
      name: 'DevOpsDays Salvador 2026',
      url: 'https://devopsdays.org/events/2026-salvador/welcome/',
    })?.source).toBe('host:devopsdays.org')
  })
})

describe('parseEnglishDates', () => {
  it('reads both ends of an English range', () => {
    expect(parseEnglishDates('Saturday, Dec 5, 2026 - Sunday, Dec 6, 2026')).toEqual({
      start: '2026-12-05',
      end: '2026-12-06',
    })
  })

  it('reads a single day', () => {
    expect(parseEnglishDates('May 15, 2027')).toEqual({ start: '2027-05-15', end: null })
  })

  it('ignores a day-first date', () => {
    expect(parseEnglishDates('13 November, 2024')).toEqual({ start: null, end: null })
  })
})

describe('monthsRange', () => {
  it('reads a range inside one month', () => {
    expect(monthsRange('4 a 7 de maio', 2027)).toEqual({ start: '2027-05-04', end: '2027-05-07' })
  })

  it('reads a range that crosses into the next month', () => {
    expect(monthsRange('30 de agosto a 2 de setembro', 2027)).toEqual({
      start: '2027-08-30',
      end: '2027-09-02',
    })
  })

  it('rolls the end into the next year when the range crosses December', () => {
    expect(monthsRange('28 de dezembro a 3 de janeiro', 2027)).toEqual({
      start: '2027-12-28',
      end: '2028-01-03',
    })
  })

  it('reads a single day', () => {
    expect(monthsRange('12 de março', 2027)).toEqual({ start: '2027-03-12', end: null })
  })

  it('refuses a month on its own', () => {
    expect(monthsRange('Junho', 2027)).toEqual({ start: null, end: null })
  })
})

describe('parsePortugueseDates: several editions on one page', () => {
  it('reads the meeting in the expected year, not the past edition listed above it', () => {
    // The GTER 55 page lists 41ª and 55ª meetings in 2026 and, under Edições
    // anteriores, the 2025 one. Taking the first match reported 2025-12-15 and
    // called a correct record a divergence.
    const html = `<p>41ª reunião, a ser realizada no dia 07 de dezembro de 2026, em São Paulo</p>
      <p>55ª reunião, a ser realizada no dia 08 de dezembro de 2026, em São Paulo</p>
      <p>Edições anteriores: GTER 54ª Reunião - 15 e 16 de dezembro de 2025</p>`

    expect(parsePortugueseDates(html, { expectedYear: '2026' })).toEqual({
      start: '2026-12-07',
      end: '2026-12-08',
    })
  })

  it('ignores a deadline when the page also names the meeting days', () => {
    const html = `<p>O prazo limite para envio de indicações é 17/10/2026.</p>
      <p>41ª reunião no dia 07 de dezembro de 2026</p>
      <p>55ª reunião no dia 08 de dezembro de 2026</p>`

    expect(parsePortugueseDates(html, { expectedYear: '2026' })).toEqual({
      start: '2026-12-07',
      end: '2026-12-08',
    })
  })

  it('says nothing when the page only lists another year', () => {
    const html = '<p>Edições anteriores: 15 e 16 de dezembro de 2025</p>'
    expect(parsePortugueseDates(html, { expectedYear: '2026' })).toEqual({ start: null, end: null })
  })

  it('keeps the plain single-date page working', () => {
    expect(parsePortugueseDates('<p>O evento acontece em 12 de dezembro de 2026.</p>')).toEqual({
      start: '2026-12-12',
      end: null,
    })
  })
})

describe('parsePortugueseDates: a page that states no year', () => {
  it('reads the days when the year sits near them, without being one phrase', () => {
    // tdcxpoa.com.br: "9 e 10 de Dezembro, Multiplan Hall Barra Shopping Sul
    // TDC 2026 em Porto Alegre". The year is evidence from the page.
    const html = `<p>Ingresso 9 e 10 de Dezembro, Multiplan Hall Barra Shopping Sul TDC 2026 em Porto Alegre</p>`
    expect(parsePortugueseDates(html, { expectedYear: '2026' })).toEqual({
      start: '2026-12-09',
      end: '2026-12-10',
    })
  })

  it('refuses when no year is anywhere near the date', () => {
    // codecon.dev/select says "Select Experience - 14 de novembro" and nothing
    // else; borrowing 2027 from the record would confirm a guess.
    const html = '<p>Select Experience - 14 de novembro</p><p>O encontro anual dos devs.</p>'
    expect(parsePortugueseDates(html, { expectedYear: '2027' })).toEqual({ start: null, end: null })
  })

  it('still refuses when the page names another year', () => {
    const html = '<p>Edição de 2025: 9 e 10 de dezembro de 2025</p>'
    expect(parsePortugueseDates(html, { expectedYear: '2026' })).toEqual({ start: null, end: null })
  })
})

describe('parsePortugueseDates: several editions on one page', () => {
  it('reads the meeting in the expected year, not the past edition listed above it', () => {
    // The GTER 55 page lists 41ª and 55ª meetings in 2026 and, under Edições
    // anteriores, the 2025 one. Taking the first match reported 2025-12-15 and
    // called a correct record a divergence.
    const html = `<p>41ª reunião, a ser realizada no dia 07 de dezembro de 2026, em São Paulo</p>
      <p>55ª reunião, a ser realizada no dia 08 de dezembro de 2026, em São Paulo</p>
      <p>Edições anteriores: GTER 54ª Reunião - 15 e 16 de dezembro de 2025</p>`

    expect(parsePortugueseDates(html, { expectedYear: '2026' })).toEqual({
      start: '2026-12-07',
      end: '2026-12-08',
    })
  })

  it('ignores a deadline when the page also names the meeting days', () => {
    const html = `<p>O prazo limite para envio de indicações é 17/10/2026.</p>
      <p>41ª reunião no dia 07 de dezembro de 2026</p>
      <p>55ª reunião no dia 08 de dezembro de 2026</p>`

    expect(parsePortugueseDates(html, { expectedYear: '2026' })).toEqual({
      start: '2026-12-07',
      end: '2026-12-08',
    })
  })

  it('says nothing when the page only lists another year', () => {
    const html = '<p>Edições anteriores: 15 e 16 de dezembro de 2025</p>'
    expect(parsePortugueseDates(html, { expectedYear: '2026' })).toEqual({ start: null, end: null })
  })

  it('keeps the plain single-date page working', () => {
    expect(parsePortugueseDates('<p>O evento acontece em 12 de dezembro de 2026.</p>')).toEqual({
      start: '2026-12-12',
      end: null,
    })
  })
})

