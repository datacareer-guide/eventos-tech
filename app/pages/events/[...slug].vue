<template>
  <article v-if="page" class="flex flex-col gap-8">
    <img
      v-if="imageSrc && !heroFailed"
      ref="imgEl"
      :src="imageSrc"
      :alt="imageAlt"
      width="1120"
      height="560"
      class="aspect-[2/1] w-full rounded-[3px] border border-border"
      :class="[fitClass, letterboxed ? 'bg-surface-raised p-6' : undefined]"
      @load="onImageLoad"
      @error="heroFailed = true"
    >

    <div class="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div class="flex min-w-0 flex-col gap-8">
        <header class="flex flex-col gap-4">
          <h1 class="font-pixel text-3xl font-bold leading-tight break-words text-ink sm:text-4xl">
            {{ page.name }}
          </h1>

          <ul v-if="badges.length" class="flex list-none flex-wrap gap-1.5">
            <li v-for="kind in badges" :key="kind">
              <EventBadge :kind="kind" :detail="kind === 'cfp' ? cfpDeadline : null" />
            </li>
          </ul>

          <div class="flex flex-col gap-1.5 border-y border-border py-4">
            <p class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <CalendarDaysIcon class="size-5 shrink-0 self-center text-ink-muted" aria-hidden="true" />
              <span class="sr-only">Data:</span>
              <time
                :datetime="page.startDate ?? undefined"
                class="font-pixel text-xl font-bold leading-tight text-ink tabular-nums sm:text-2xl"
              >
                {{ dateLabel }}
              </time>
              <span v-if="relativeLabel" class="font-body text-sm font-semibold text-ink-muted">
                {{ relativeLabel }}
              </span>
            </p>
          </div>

          <div v-if="official || ticketsHref || calendar" class="flex flex-wrap items-center gap-2">
            <a
              v-if="official"
              :href="official.href"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex min-h-11 items-center rounded-[2px] border border-accent bg-accent px-4 font-body text-sm font-semibold text-surface transition-colors duration-150 hover:border-accent-strong hover:bg-accent-strong sm:min-h-10"
            >
              {{ official.label }}
              <span class="sr-only"> (abre em nova aba)</span>
            </a>
            <a
              v-if="ticketsHref"
              :href="ticketsHref"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex min-h-11 items-center rounded-[2px] border border-border-strong bg-surface px-4 font-body text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent hover:text-accent sm:min-h-10"
            >
              {{ ticketsLabel }}
              <span class="sr-only"> (abre em nova aba)</span>
            </a>
            <template v-if="calendar">
              <a
                :href="calendar.google"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Adicionar este evento ao Google Calendar (abre em nova aba)"
                class="inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border border-border-strong bg-surface px-4 font-body text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent hover:text-accent sm:min-h-10"
              >
                <CalendarDaysIcon class="size-4 shrink-0" aria-hidden="true" />
                Google Calendar
              </a>
              <a
                :href="calendar.ics"
                :download="calendar.filename"
                aria-label="Baixar o arquivo .ics deste evento"
                class="inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border border-border-strong bg-surface px-4 font-body text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent hover:text-accent sm:min-h-10"
              >
                <ArrowDownTrayIcon class="size-4 shrink-0" aria-hidden="true" />
                Baixar .ics
              </a>
            </template>
          </div>
        </header>

        <EventLocation :event="page" />

        <div
          v-if="page.body"
          class="prose max-w-prose"
        >
          <ContentRenderer :value="page" />
        </div>

        <section v-if="eventLinks.length" aria-labelledby="event-links-heading" class="flex flex-col gap-3">
          <h2 id="event-links-heading" class="font-pixel text-xl font-bold text-ink">
            Links
          </h2>
          <ul class="list-none divide-y divide-border border-y border-border">
            <li v-for="link in eventLinks" :key="link.href">
              <a
                :href="link.href"
                target="_blank"
                rel="noopener noreferrer"
                class="flex min-h-11 items-center gap-2 font-body text-sm font-semibold text-accent transition-colors duration-150 hover:text-accent-strong"
              >
                <component :is="link.icon" class="size-4 shrink-0" aria-hidden="true" />
                {{ link.title }}
                <span class="sr-only">(abre em nova aba)</span>
              </a>
            </li>
          </ul>
        </section>

        <section v-if="showTickets" aria-labelledby="event-tickets-heading" class="flex flex-col gap-3">
          <h2 id="event-tickets-heading" class="font-pixel text-xl font-bold text-ink">
            Ingressos
          </h2>
          <dl class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="flex flex-col gap-0.5">
              <dt class="font-body text-sm text-ink-muted">
                Preço
              </dt>
              <dd class="font-body text-base font-semibold text-ink tabular-nums">
                {{ priceLabel }}
              </dd>
            </div>
            <div class="flex flex-col gap-0.5">
              <dt class="font-body text-sm text-ink-muted">
                Situação
              </dt>
              <dd class="font-body text-base font-semibold text-ink">
                {{ ticketLabel }}
              </dd>
            </div>
            <div v-if="page.tickets?.startDate || page.tickets?.endDate" class="flex flex-col gap-0.5">
              <dt class="font-body text-sm text-ink-muted">
                Período de vendas
              </dt>
              <dd class="font-body text-base text-ink tabular-nums">
                {{ formatDateRange(page.tickets?.startDate, page.tickets?.endDate) }}
              </dd>
            </div>
            <div v-if="page.tickets?.couponCodes?.length" class="flex flex-col gap-0.5">
              <dt class="font-body text-sm text-ink-muted">
                Cupons
              </dt>
              <dd class="font-body text-base text-ink">
                {{ page.tickets?.couponCodes?.join(', ') }}
              </dd>
            </div>
          </dl>
          <p v-if="ticketsHref">
            <a
              :href="ticketsHref"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex min-h-11 items-center rounded-[2px] border px-3 font-body text-sm font-semibold transition-colors duration-150 sm:min-h-10"
              :class="ticketStatus === 'available'
                ? 'border-accent bg-accent text-surface hover:border-accent-strong hover:bg-accent-strong'
                : 'border-accent bg-surface text-accent hover:border-accent-strong hover:text-accent-strong'"
            >
              Ver ingressos
              <span class="sr-only">(abre em nova aba)</span>
            </a>
          </p>
        </section>

        <section v-if="page.c4p" aria-labelledby="event-cfp-heading" class="flex flex-col gap-3">
          <div class="flex flex-wrap items-center gap-2">
            <h2 id="event-cfp-heading" class="font-pixel text-xl font-bold text-ink">
              Chamada de trabalhos (CFP)
            </h2>
            <EventBadge
              :kind="hasActiveC4P ? 'cfp' : 'cfp-closed'"
              :detail="hasActiveC4P ? cfpDeadline : null"
            />
          </div>

          <p v-if="page.c4p.description" class="max-w-prose whitespace-pre-line font-body text-base text-ink-muted">
            {{ page.c4p.description }}
          </p>

          <div v-if="page.c4p.requirements?.length" class="flex flex-col gap-2">
            <h3 class="font-pixel text-base font-bold text-ink">
              Requisitos
            </h3>
            <ul class="list-disc space-y-1 pl-5 font-body text-sm text-ink-muted">
              <li v-for="requirement in page.c4p.requirements" :key="requirement">
                {{ requirement }}
              </li>
            </ul>
          </div>

          <div v-if="page.c4p.suggestions?.length" class="flex flex-col gap-2">
            <h3 class="font-pixel text-base font-bold text-ink">
              Tópicos sugeridos
            </h3>
            <ul class="list-disc space-y-1 pl-5 font-body text-sm text-ink-muted">
              <li v-for="suggestion in page.c4p.suggestions" :key="suggestion">
                {{ suggestion }}
              </li>
            </ul>
          </div>

          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p class="font-body text-sm text-ink-muted tabular-nums">
              Período de submissão: {{ formatDateRange(page.c4p.startDate, page.c4p.endDate) }}
            </p>
            <p v-if="hasActiveC4P && c4pHref">
              <a
                :href="c4pHref"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-11 items-center rounded-[2px] border border-accent bg-accent px-3 font-body text-sm font-semibold text-surface transition-colors duration-150 hover:border-accent-strong hover:bg-accent-strong sm:min-h-10"
              >
                Enviar proposta
                <span class="sr-only">(abre em nova aba)</span>
              </a>
            </p>
          </div>
        </section>

        <section aria-labelledby="event-info-heading" class="flex flex-col gap-3">
          <h2 id="event-info-heading" class="font-pixel text-xl font-bold text-ink">
            Informações adicionais
          </h2>
          <dl class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div v-if="categoryLabels.length" class="flex flex-col gap-0.5">
              <dt class="font-body text-sm text-ink-muted">
                Categorias
              </dt>
              <dd class="font-body text-base text-ink">
                {{ categoryLabels.join(', ') }}
              </dd>
            </div>
            <div class="flex flex-col gap-0.5">
              <dt class="font-body text-sm text-ink-muted">
                Enviado por
              </dt>
              <dd class="font-body text-base text-ink">
                {{ submitterLabel }}
              </dd>
            </div>
            <div v-if="recordDates" class="flex flex-col gap-0.5">
              <dt class="font-body text-sm text-ink-muted">
                No site desde
              </dt>
              <dd class="font-body text-base text-ink tabular-nums">
                {{ recordDates.addedAt ? formatLongDate(recordDates.addedAt) : 'data desconhecida' }}
              </dd>
            </div>
            <div v-if="recordDates?.updatedAt" class="flex flex-col gap-0.5">
              <dt class="font-body text-sm text-ink-muted">
                Última alteração
              </dt>
              <dd class="font-body text-base text-ink tabular-nums">
                {{ formatLongDate(recordDates.updatedAt) }}
              </dd>
            </div>
            <div v-if="page.verifiedAt" class="flex flex-col gap-0.5">
              <dt class="font-body text-sm text-ink-muted">
                Dados conferidos em
              </dt>
              <dd class="font-body text-base text-ink tabular-nums">
                {{ formatLongDate(page.verifiedAt) }}
              </dd>
            </div>
          </dl>
        </section>

        <p>
          <a
            :href="editHref"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex min-h-11 items-center gap-1.5 font-body text-sm text-ink-muted transition-colors duration-150 hover:text-accent sm:min-h-10"
          >
            <PencilSquareIcon class="size-4 shrink-0" aria-hidden="true" />
            Encontrou um dado errado? Editar no GitHub
            <span class="sr-only"> (abre em nova aba)</span>
          </a>
        </p>
      </div>

      <aside class="flex flex-col gap-6 lg:sticky lg:top-6 lg:self-start">
        <section
          aria-labelledby="event-timeline-heading"
          class="flex flex-col gap-4 rounded-[3px] border border-border bg-surface-raised p-4"
        >
          <h2 id="event-timeline-heading" class="font-pixel text-xl font-bold text-ink">
            Linha do tempo
          </h2>
          <EventTimeline :event="page" />
        </section>

        <section aria-labelledby="event-share-heading" class="flex flex-col gap-3">
          <h2 id="event-share-heading" class="font-pixel text-xl font-bold text-ink">
            Compartilhar
          </h2>
          <ShareLinks :title="page.name" />
        </section>
      </aside>
    </div>
  </article>
</template>

<script setup lang="ts">
import {
  ArrowDownTrayIcon,
  CalendarDaysIcon,
  ChatBubbleLeftIcon,
  CodeBracketIcon,
  GlobeAltIcon,
  PencilSquareIcon,
} from '@heroicons/vue/16/solid'
import type { Component } from 'vue'
import type { EventFormat, EventStatus, TechEvent } from '~/types/event'
import { getCategoryLabel, normalizeCategory } from '#shared/taxonomy'
import { LEGACY_DEFAULT_URL, cardSegment, eventCardUrl } from '~~/scripts/og/card'
import { eventIcsFilename, eventIcsPath, googleCalendarUrl } from '~/utils/calendar-link'
import {
  formatDateRange,
  formatPrice,
  getTicketStatus,
  isC4pActive,
  isEventPast,
  isEventTbd,
  parseEventDate,
  sanitizeExternalUrl,
  type TicketStatus,
  formatNumericDate,
} from '~/utils/event-time'

const SITE_URL = 'https://eventos.cadumagalhaes.dev'

const route = useRoute()
// Static directory hosts may redirect to a trailing slash; Content paths and
// prerendered payload keys use the slashless URL.
const eventPath = computed(() => route.path.replace(/\/+$/, ''))

const { data: page, error } = await useAsyncData(
  () => `event:${eventPath.value}`,
  () => queryCollection('events').path(eventPath.value).first(),
)

if (error.value) {
  throw createError({ statusCode: 500, message: 'Não foi possível carregar este evento.' })
}

if (!page.value) {
  throw createError({ statusCode: 404, message: 'Evento não encontrado.' })
}

// One "now" per request, shared with EventsGrid so the SSR pass and hydration
// agree on whether the event is past.
const now = useState<Date>('events:listing-now', () => new Date())

const LINK_ICONS: Record<string, Component> = {
  GlobeAltIcon,
  ChatBubbleLeftIcon,
  CodeBracketIcon,
}

const TICKET_LABELS: Record<TicketStatus, string> = {
  free: 'Gratuito',
  upcoming: 'Vendas abrem em breve',
  available: 'À venda',
  sold_out: 'Esgotados',
  closed: 'Vendas encerradas',
  tbd: 'A definir',
  none: 'Não informado',
}

const imageSrc = computed(() => sanitizeImageSrc(page.value?.image?.src))
const heroFailed = ref(false)
const { imgEl, onImageLoad, letterboxed, fitClass } = useImageFit()
const imageAlt = computed(() => page.value?.image?.alt ?? page.value?.name ?? '')

/** Editing an event is a Git edit today (docs/CURATION.md), so the link opens
 * the exact file on GitHub, which forks for anyone without write access. */
const editHref = computed(() => {
  const path = page.value?.path ?? eventPath.value
  return `https://github.com/linhagem-tech/eventos-tech/edit/main/content${path}.md`
})

/** `status: tbd` means the organiser page did not confirm the date, not that
 * the event has none: a dated event keeps its date and its badges stay honest. */
const datePending = computed(() => {
  const event = page.value
  if (!event) return false
  return isEventTbd(event)
})

/** How far the event is from now, in the reader's terms. A closed CFP and a
 * past event must not imply that acting today is still possible. */
const relativeLabel = computed(() => {
  const event = page.value
  if (!event || datePending.value) return ''

  const start = parseEventDate(event.startDate)
  if (!start) return ''

  const end = parseEventDate(event.endDate) ?? start
  const nowMs = now.value.getTime()
  if (nowMs > end.getTime()) return 'Já aconteceu'
  if (nowMs >= start.getTime()) return 'Acontecendo agora'

  const days = Math.ceil((start.getTime() - nowMs) / 86_400_000)
  if (days <= 0) return 'Hoje'
  if (days === 1) return 'Amanhã'
  return `Em ${days} dias`
})

const dateLabel = computed(() => {
  if (datePending.value) return 'Datas a confirmar'
  const event = page.value
  if (!event) return 'Data a definir'
  return formatDateRange(event.startDate, event.endDate, event.timezone ?? undefined)
})

const locationLabel = computed(() => {
  const event = page.value
  if (!event) return 'Local a definir'
  const parts = [event.city, event.venue].filter(Boolean)
  if (parts.length) return parts.join(' · ')
  if (event.format === 'online') return 'Online'
  return 'Local a definir'
})

const categoryLabels = computed(() =>
  (page.value?.categories ?? [])
    .map(category => normalizeCategory(category))
    .filter((slug): slug is NonNullable<typeof slug> => Boolean(slug))
    .map(slug => getCategoryLabel(slug)),
)

const recordDates = computed(() => useSiteMeta().eventDates(page.value?.path ?? null))

/** `2026-12-02` -> `2 de dezembro de 2026`, without inventing a timezone. */
function formatLongDate(value: string): string {
  const parsed = new Date(`${value}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
}

const submitterLabel = computed(() => {
  const submitter = page.value?.submitter
  if (!submitter) return 'Não informado'
  return submitter.github ?? submitter.name ?? 'Não informado'
})

const eventLinks = computed(() =>
  (page.value?.links ?? [])
    .map(link => ({
      title: link.title,
      icon: LINK_ICONS[link.icon ?? ''] ?? GlobeAltIcon,
      href: sanitizeExternalUrl(link.url),
    }))
    .filter((link): link is { title: string, icon: Component, href: string } => Boolean(link.href)),
)

/** Both calendar actions, or nothing: an announced event with no date has no
slot to add, so the buttons must not appear next to a "a confirmar" date. */
const calendar = computed(() => {
  const event = page.value
  if (!event) return null
  const google = googleCalendarUrl(event)
  if (!google) return null
  const path = event.path ?? eventPath.value
  return {
    google,
    ics: eventIcsPath(path),
    filename: eventIcsFilename(path),
  }
})

const ticketsHref = computed(() => sanitizeExternalUrl(page.value?.tickets?.url))
const c4pHref = computed(() => sanitizeExternalUrl(page.value?.c4p?.url))

/** Where to send someone who wants the event itself: the official page among
the curated links, or the record it was ingested from. */
const official = computed(() => {
  const links = page.value?.links ?? []
  const preferred = links.find(link => /site|website|oficial|página|pagina/i.test(link.title))
  const chosen = preferred ?? links[0]
  const fromLink = chosen ? sanitizeExternalUrl(chosen.url) : null
  if (fromLink) return { href: fromLink, label: preferred ? 'Site oficial' : 'Site do evento' }

  const source = page.value?.sources?.[0]
  const fromSource = source ? sanitizeExternalUrl(source.url) : null
  return fromSource ? { href: fromSource, label: 'Página do evento' } : null
})

const ticketStatus = computed<TicketStatus>(() =>
  page.value ? getTicketStatus(page.value, now.value) : 'none',
)
const ticketLabel = computed(() => TICKET_LABELS[ticketStatus.value])
const ticketsLabel = computed(() =>
  ticketStatus.value === 'available' ? 'Comprar ingresso' : 'Ingressos',
)
const priceLabel = computed(() => (page.value ? formatPrice(page.value) : 'Consulte o valor'))
const hasActiveC4P = computed(() => isC4pActive(page.value?.c4p, now.value))

const isFreeEvent = computed(() =>
  page.value?.isFree === true || page.value?.price?.from === 0,
)

/** Sales are only described once the event has a calendar slot: one with no
 * date must not imply tickets are on sale. */
const showTickets = computed(() =>
  Boolean(page.value && !datePending.value && (page.value.tickets || page.value.price)),
)

type DetailBadge = 'postponed' | 'cancelled' | 'past' | 'free' | 'cfp' | 'tickets' | EventFormat

/** The CFP deadline, short enough that the badge stays on one line. */
const cfpDeadline = computed(() => {
  const c4p = page.value?.c4p
  if (!c4p || !hasActiveC4P.value || !c4p.endDate) return null
  return formatNumericDate(c4p.endDate, page.value?.timezone ?? undefined) || null
})

const badges = computed<DetailBadge[]>(() => {
  const event = page.value
  if (!event) return []

  const kinds: DetailBadge[] = []

  if (event.status === 'cancelled') kinds.push('cancelled')
  else if (event.status === 'postponed') kinds.push('postponed')
  else if (isEventPast(event, now.value)) kinds.push('past')

  // "Presencial" is the default; only an online or hybrid format tells a
  // reader something they cannot infer, and the location block states it too.
  if (event.format === 'online' || event.format === 'hybrid') kinds.push(event.format)

  if (isFreeEvent.value) kinds.push('free')
  if (hasActiveC4P.value) kinds.push('cfp')
  if (ticketStatus.value === 'available') kinds.push('tickets')

  return kinds.slice(0, 4)
})

const canonical = computed(() => `${SITE_URL}${page.value?.path ?? eventPath.value}`)
const pageTitle = computed(() => `${page.value?.name ?? 'Evento'} · Eventos Tech`)
const pageDescription = computed(() => seoDescription())

/**
 * A share card is generated at build for every event that is still ahead
 * (`scripts/og-image.ts`), and past events get none: a card depicting a date
 * that has already passed ages badly in a preview. A past event keeps its own
 * banner, and the site card when it has none.
 */
const hasGeneratedCard = computed(() => Boolean(page.value && !isEventPast(page.value, now.value)))
const socialImage = computed(() => {
  if (hasGeneratedCard.value) return `${SITE_URL}${eventCardUrl(cardSegment(eventPath.value))}`
  const local = imageSrc.value
  if (!local) return `${SITE_URL}${LEGACY_DEFAULT_URL}`
  // og:image must be absolute; a `/img/...` value is not a valid one.
  return local.startsWith('/') ? `${SITE_URL}${local}` : local
})
const socialImageAlt = computed(() =>
  hasGeneratedCard.value ? (page.value?.name ?? 'Evento') : imageAlt.value,
)

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogType: 'article',
  ogSiteName: 'Eventos Tech',
  ogTitle: () => page.value?.name ?? 'Eventos Tech',
  ogDescription: pageDescription,
  ogUrl: canonical,
  ogImage: socialImage,
  ogImageAlt: socialImageAlt,
  ogLocale: 'pt_BR',
  twitterCard: 'summary_large_image',
})

function seoDescription(): string {
  const event = page.value
  if (!event) return 'Evento de tecnologia no Brasil.'
  const when = datePending.value
    ? 'Datas a confirmar'
    : formatDateRange(event.startDate, event.endDate, event.timezone ?? undefined)
  const where = locationLabel.value
  return `${event.name}: ${when}, ${where}. Programação, ingressos e chamada de trabalhos.`
}

/** `/img/...` assets stay relative; anything else must be an absolute http(s)
 * URL, so a placeholder value never becomes a broken <img>. */
function sanitizeImageSrc(value?: string | null): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('/img/')) return trimmed
  return sanitizeExternalUrl(trimmed)
}

const SCHEMA_STATUS: Record<EventStatus, string> = {
  announced: 'https://schema.org/EventScheduled',
  confirmed: 'https://schema.org/EventScheduled',
  tbd: 'https://schema.org/EventScheduled',
  postponed: 'https://schema.org/EventPostponed',
  cancelled: 'https://schema.org/EventCancelled',
}

const SCHEMA_ATTENDANCE: Record<EventFormat, string> = {
  'in-person': 'https://schema.org/OfflineEventAttendanceMode',
  online: 'https://schema.org/OnlineEventAttendanceMode',
  hybrid: 'https://schema.org/MixedEventAttendanceMode',
}

const SCHEMA_AVAILABILITY: Partial<Record<TicketStatus, string>> = {
  free: 'https://schema.org/InStock',
  upcoming: 'https://schema.org/PreOrder',
  available: 'https://schema.org/InStock',
  sold_out: 'https://schema.org/SoldOut',
}

function absoluteUrl(value: string): string {
  return value.startsWith('/') ? `${SITE_URL}${value}` : value
}

/**
 * schema.org Event for the detail page. Only facts the content actually states
 * are emitted: no date, no offer, no availability when the event is announced
 * without a confirmed slot.
 */
function buildEventJsonLd(event: TechEvent): Record<string, unknown> {
  const url = `${SITE_URL}${event.path}`
  const status = getTicketStatus(event, now.value)
  const isFree = event.isFree === true || event.price?.from === 0
  const priceFrom = event.price?.from ?? event.tickets?.price?.from
  const currency = event.price?.currency ?? event.tickets?.price?.currency ?? 'BRL'

  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.name,
    url,
    inLanguage: 'pt-BR',
    eventStatus: SCHEMA_STATUS[event.status ?? 'confirmed'] ?? SCHEMA_STATUS.confirmed,
    eventAttendanceMode: SCHEMA_ATTENDANCE[event.format],
  }

  if (event.startDate) ld.startDate = event.startDate
  if (event.endDate) ld.endDate = event.endDate
  if (imageSrc.value) ld.image = [absoluteUrl(imageSrc.value)]

  if (event.format === 'online') {
    ld.location = { '@type': 'VirtualLocation', url: ticketsHref.value ?? url }
  }
  else {
    const address: Record<string, unknown> = {
      '@type': 'PostalAddress',
      addressCountry: event.country ?? 'BR',
    }
    if (event.city) address.addressLocality = event.city
    if (event.state) address.addressRegion = event.state
    ld.location = {
      '@type': 'Place',
      name: event.venue ?? event.city ?? 'Local a definir',
      address,
    }
  }

  if (typeof event.isFree === 'boolean') ld.isAccessibleForFree = isFree

  const availability = SCHEMA_AVAILABILITY[status]
  if (availability && (isFree || typeof priceFrom === 'number')) {
    const offer: Record<string, unknown> = {
      '@type': 'Offer',
      price: isFree ? 0 : priceFrom,
      priceCurrency: currency,
      availability,
      url: ticketsHref.value ?? url,
    }
    ld.offers = offer
  }

  return ld
}

// Unhead evaluates reactive entries immediately on the client, so register
// this only after the schema lookup tables used by buildEventJsonLd exist.
useHead({
  link: computed(() => [{ rel: 'canonical', href: canonical.value }]),
  script: computed(() =>
    page.value
      ? [{ type: 'application/ld+json' as const, textContent: buildEventJsonLd(page.value) }]
      : [],
  ),
})
</script>
