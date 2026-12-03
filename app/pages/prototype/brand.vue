<template>
  <BrandPrototypeHost :events="prototypeEvents" :gallery="prototypeGallery" :stats="prototypeStats" />
</template>

<script setup lang="ts">
/**
 * PROTOTYPE (throwaway): three Editorial Pixel brand guide & logo variants
 * switchable via `?variant=A|B|C`. Remove before merging to main.
 */
import BrandPrototypeHost from '~/components/prototype/brand/BrandPrototypeHost.vue'
import type { TechEvent } from '~/types/event'
import type {
  PrototypeEventItem,
  PrototypeGalleryItem,
  PrototypeStats,
} from '~/components/prototype/brand/types'
import { getCategoryLabel, normalizeCategory } from '#shared/taxonomy'
import {
  formatDateRange,
  formatMonthHeader,
  getTicketStatus,
  isC4pActive,
  isEventPast,
  isEventTbd,
  sanitizeExternalUrl,
  sortEventsForListing,
} from '~/utils/event-time'

definePageMeta({
  layout: false,
})

useHead({
  title: 'Protótipo de Marca · Eventos Tech',
  meta: [
    { name: 'robots', content: 'noindex, nofollow' },
  ],
})

const LOCAL_BANNERS: Record<string, { src: string, caption: string }> = {
  '/events/2026/tdc-experience-porto-alegre-2026': {
    src: '/prototype/brand/tdc-poa-2026.jpg',
    caption: 'TDC Experience Porto Alegre 2026 · Porto Alegre, RS',
  },
  '/events/2026/devopsdays-recife-2026': {
    src: '/prototype/brand/devopsdays-recife-2026.jpg',
    caption: 'DevOpsDays Recife 2026 · Recife, PE',
  },
  '/events/2026/devfest-santos-2026': {
    src: '/prototype/brand/devfest-santos-2026.jpg',
    caption: 'DevFest Santos 2026 · Santos, SP',
  },
  '/events/2026/analytics-summit-presencial-2026': {
    src: '/prototype/brand/analytics-summit-2026.png',
    caption: 'Analytics Summit Presencial 2026 · São Paulo, SP',
  },
  '/events/2026/cora-tech-meetup-ia-no-desenvolvimento-de-software-2026': {
    src: '/prototype/brand/cora-meetup-2026.png',
    caption: 'Cora Tech Meetup · São Paulo, SP',
  },
  '/events/2026/pyladies-sao-paulo-apresenta-wokshop-automatizando-tarefas-com-python-2026': {
    src: '/prototype/brand/pyladies-sp-2026.jpg',
    caption: 'PyLadies São Paulo · São Paulo, SP',
  },
}

const FORMAT_LABELS: Record<'in-person' | 'online' | 'hybrid', string> = {
  'in-person': 'Presencial',
  online: 'Online',
  hybrid: 'Híbrido',
}

const { data: allRows } = await useAsyncData<TechEvent[]>(
  'prototype:brand-events',
  async () => {
    const rows = await queryCollection('events').all()
    const eventRows = rows.filter(row => /^\/events\/\d{4}\//.test(row.path))
    return sortEventsForListing(eventRows)
  },
)

const now = useState<Date>('prototype:brand-now', () => new Date())

function buildExcerpt(row: TechEvent): string {
  const body = (row as TechEvent & { body?: unknown }).body
  const name = row.name.toLowerCase()
  const useful = mdcParagraphs(body).filter((paragraph) => {
    const lower = paragraph.toLowerCase()
    return !lower.startsWith(name) && !lower.startsWith('texto escrito pela curadoria')
  })
  return truncateText(useful.join(' '), 145)
}

function resolveStatusLabel(row: TechEvent, currentNow: Date): string {
  if (row.status === 'cancelled') return 'Cancelado'
  if (row.status === 'postponed') return 'Adiado'
  if (isEventPast(row, currentNow)) return 'Evento passado'
  if (isC4pActive(row.c4p, currentNow)) return 'CFP aberto'
  if (row.isFree === true || row.price?.from === 0) return 'Gratuito'
  if (getTicketStatus(row, currentNow) === 'available') return 'Ingressos à venda'
  return 'Anunciado'
}

function toPrototypeEvent(row: TechEvent, currentNow: Date): PrototypeEventItem {
  const tz = row.timezone ?? undefined
  const format = row.format ?? 'in-person'
  const place = [row.city, row.state].filter(Boolean).join(', ')
  const localBanner = LOCAL_BANNERS[row.path]?.src ?? null
  const categories = (row.categories ?? [])
    .map(raw => normalizeCategory(raw))
    .filter((slug): slug is NonNullable<typeof slug> => Boolean(slug))
    .map(slug => getCategoryLabel(slug))
    .filter((label, index, arr) => Boolean(label) && arr.indexOf(label) === index)
    .slice(0, 3)

  const linkUrl = row.links?.map(link => sanitizeExternalUrl(link.url)).find(Boolean) ?? null

  return {
    path: row.path,
    name: row.name,
    startDate: row.startDate ?? null,
    endDate: row.endDate ?? null,
    dateLabel: formatDateRange(row.startDate, row.endDate, tz),
    monthLabel: formatMonthHeader(row.startDate, tz),
    city: row.city ?? null,
    state: row.state ?? null,
    placeLabel: place || (format === 'online' ? 'Online' : 'Local a definir'),
    venue: row.venue ?? null,
    format,
    formatLabel: FORMAT_LABELS[format],
    categories,
    isFree: row.isFree === true || row.price?.from === 0,
    hasOpenCfp: isC4pActive(row.c4p, currentNow),
    cfpEndDate: row.c4p?.endDate
      ? formatDateRange(row.c4p.endDate, row.c4p.endDate, tz)
      : null,
    cfpEndIso: row.c4p?.endDate ? String(row.c4p.endDate).slice(0, 10) : null,
    ticketsAvailable: getTicketStatus(row, currentNow) === 'available',
    statusLabel: resolveStatusLabel(row, currentNow),
    localBanner,
    bannerAlt: row.image?.alt ?? `Capa de ${row.name}`,
    excerpt: buildExcerpt(row) || `${row.name} em ${place || 'Brasil'}.`,
    sourceUrl: linkUrl,
  }
}

const prototypeStats = computed<PrototypeStats>(() => {
  const rows = allRows.value ?? []
  const currentNow = now.value
  const upcomingDated = rows.filter(row => !isEventPast(row, currentNow) && !isEventTbd(row))
  const past = rows.filter(row => isEventPast(row, currentNow))
  const cities = new Set(upcomingDated.map(row => row.city).filter(Boolean))
  const openCfp = upcomingDated.filter(row => isC4pActive(row.c4p, currentNow))

  return {
    totalArchive: past.length,
    upcoming: upcomingDated.length,
    cities: cities.size,
    openCfp: openCfp.length,
    totalEvents: rows.length,
  }
})

const prototypeEvents = computed<PrototypeEventItem[]>(() => {
  const rows = allRows.value ?? []
  const currentNow = now.value
  const byPath = new Map(rows.map(row => [row.path, row]))

  const preferredPaths = [
    '/events/2026/tdc-experience-porto-alegre-2026',
    '/events/2026/devopsdays-recife-2026',
    '/events/2026/devfest-santos-2026',
    '/events/2026/analytics-summit-presencial-2026',
    '/events/2026/cora-tech-meetup-ia-no-desenvolvimento-de-software-2026',
    '/events/2026/pyladies-sao-paulo-apresenta-wokshop-automatizando-tarefas-com-python-2026',
    '/events/2027/devopsdays-vitoria-2027',
    '/events/2026/307-temporary-security-conference-2026',
  ]

  const picked: PrototypeEventItem[] = []
  const seen = new Set<string>()
  for (const path of preferredPaths) {
    const row = byPath.get(path)
    if (row) {
      picked.push(toPrototypeEvent(row, currentNow))
      seen.add(path)
    }
  }

  for (const row of rows) {
    if (picked.length >= 8) break
    if (seen.has(row.path) || isEventPast(row, currentNow) || isEventTbd(row)) continue
    picked.push(toPrototypeEvent(row, currentNow))
    seen.add(row.path)
  }

  return picked
})

const prototypeGallery = computed<PrototypeGalleryItem[]>(() => {
  const eventsByPath = new Map(prototypeEvents.value.map(item => [item.path, item]))
  return Object.entries(LOCAL_BANNERS).map(([path, asset]) => {
    const matched = eventsByPath.get(path)
    return {
      src: asset.src,
      alt: matched?.bannerAlt ?? asset.caption,
      caption: asset.caption,
      eventName: matched?.name ?? asset.caption,
      city: matched?.placeLabel ?? 'Brasil',
      dateLabel: matched?.dateLabel ?? 'Dezembro de 2026',
    }
  })
})
</script>
