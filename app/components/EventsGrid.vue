<template>
  <div class="flex min-h-[50vh] flex-col gap-6">
    <EventsFilterBar
      v-model:query="query"
      v-model:category="category"
      v-model:format="formatFilter"
      v-model:only-cfp="onlyCfp"
      v-model:only-free="onlyFree"
      v-model:view-mode="viewMode"
      :categories="categories"
      :result-count="matchedEvents.length"
      :total-count="events.length"
      @reset="resetFilters"
    />

    <div v-if="loading" class="flex flex-grow flex-col gap-4" aria-busy="true">
      <p role="status" class="sr-only">
        Carregando eventos…
      </p>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="placeholder in itemsPerPage"
          :key="placeholder"
          class="flex flex-col overflow-hidden rounded-[3px] border border-border bg-surface"
        >
          <div class="aspect-[2/1] w-full border-b border-border bg-surface-raised" />
          <div class="flex flex-col gap-3 p-4">
            <div class="h-4 w-24 bg-surface-raised" />
            <div class="h-6 w-3/4 bg-surface-raised" />
            <div class="h-4 w-1/2 bg-surface-raised" />
          </div>
        </div>
      </div>
    </div>

    <div
      v-else-if="error"
      class="flex flex-col items-start gap-3 rounded-[3px] border border-status-error bg-status-error-surface p-4"
    >
      <p class="flex items-center gap-2 font-body text-base font-semibold text-status-error">
        <ExclamationTriangleIcon class="size-5 shrink-0" aria-hidden="true" />
        Não foi possível carregar os eventos
      </p>
      <p class="font-body text-sm text-ink">
        {{ error }}
      </p>
      <button
        type="button"
        class="inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border border-status-error bg-surface px-3 font-body text-sm font-semibold text-status-error transition-colors duration-150 hover:border-accent hover:text-accent sm:min-h-10"
        @click="retryLoad"
      >
        <ArrowPathIcon class="size-4 shrink-0" aria-hidden="true" />
        Tentar novamente
      </button>
    </div>

    <div
      v-else-if="!matchedEvents.length"
      class="flex flex-col items-start gap-3 rounded-[3px] border border-border bg-surface-raised p-4"
    >
      <p class="font-pixel text-lg font-bold text-ink">
        Nenhum evento com esses filtros
      </p>
      <p class="font-body text-sm text-ink-muted">
        Nenhum evento corresponde à busca ou aos filtros ativos. Ajuste os critérios para ver a lista completa.
      </p>
      <button
        type="button"
        class="inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border border-border-strong bg-surface px-3 font-body text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent hover:text-accent sm:min-h-10"
        @click="resetFilters"
      >
        Limpar filtros
      </button>
    </div>

    <template v-else>
      <div class="flex flex-grow flex-col gap-6">
        <h2 class="sr-only">
          Próximos eventos
        </h2>

        <section
          v-for="section in sections"
          :key="section.key"
          class="flex flex-col gap-4"
        >
          <div
            v-if="section.heading"
            class="flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-8"
          >
            <h2 class="font-pixel text-xl font-bold text-ink">
              {{ section.heading }}
            </h2>
            <p class="font-body text-sm text-ink-muted tabular-nums">
              {{ section.count }} {{ section.count === 1 ? 'evento passado' : 'eventos passados' }}
            </p>
          </div>

          <div v-for="group in section.groups" :key="group.key" class="flex flex-col">
            <h3 class="sticky top-0 z-10 border-b border-border bg-surface px-1 py-2 font-pixel text-base font-bold text-ink">
              {{ group.label }}
            </h3>

            <div
              v-if="isGridView"
              class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              <EventCard v-for="event in group.events" :key="event.path" :event="event" />
            </div>
            <ul v-else class="mt-2 list-none border-t border-border">
              <li v-for="event in group.events" :key="event.path">
                <EventListRow :event="event" />
              </li>
            </ul>
          </div>
        </section>
      </div>

      <nav
        v-if="totalPages > 1"
        class="flex flex-wrap items-center justify-center gap-2"
        aria-label="Paginação de eventos"
      >
        <button
          type="button"
          class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[2px] border border-border-strong bg-surface text-ink transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-50 sm:min-h-10 sm:min-w-10"
          :disabled="currentPage === 1"
          aria-label="Página anterior"
          @click="currentPage -= 1"
        >
          <ArrowLeftIcon class="size-4 shrink-0" aria-hidden="true" />
        </button>

        <button
          v-for="page in visiblePages"
          :key="page"
          type="button"
          class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[2px] border px-2 font-body text-sm font-semibold tabular-nums transition-colors duration-150 sm:min-h-10 sm:min-w-10"
          :class="page === currentPage
            ? 'border-accent bg-accent text-surface'
            : 'border-border-strong bg-surface text-ink hover:border-accent hover:text-accent'"
          :aria-label="`Página ${page}`"
          :aria-current="page === currentPage ? 'page' : undefined"
          @click="currentPage = page"
        >
          {{ page }}
        </button>

        <button
          type="button"
          class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[2px] border border-border-strong bg-surface text-ink transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-50 sm:min-h-10 sm:min-w-10"
          :disabled="currentPage === totalPages"
          aria-label="Próxima página"
          @click="currentPage += 1"
        >
          <ArrowRightIcon class="size-4 shrink-0" aria-hidden="true" />
        </button>
      </nav>
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * Collection surface for events: filters, month breaks, grid/list views,
 * pagination, the "Anunciados" bucket, and the past-events archive.
 *
 * Legacy callers only pass `events`; every filter is a v-model with a local
 * default, so binding it (Phase 2C) is an upgrade, not a requirement.
 */
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  ArrowRightIcon,
  ExclamationTriangleIcon,
} from '@heroicons/vue/16/solid'
import type { TechEvent } from '~/types/event'
import { normalizeCategory } from '#shared/taxonomy'
import {
  DEFAULT_TIMEZONE,
  formatMonthHeader,
  isC4pActive,
  isEventPast,
  isEventTbd,
  sortEventsForListing,
} from '~/utils/event-time'

interface MonthGroup {
  key: string
  label: string
  events: TechEvent[]
}

interface CollectionSection {
  key: string
  heading?: string
  count?: number
  groups: MonthGroup[]
}

const TBD_GROUP_LABEL = 'Anunciados / Data a definir'

const props = withDefaults(
  defineProps<{
    events: TechEvent[]
    loading?: boolean
    error?: string | null
    retry?: () => void
    itemsPerPage?: number
    /** The archive lives on its own page on the home listing; year hubs keep it. */
    showArchive?: boolean
    /** Events whose date is not confirmed live on /anunciados instead of the listing. */
    hideTbd?: boolean
  }>(),
  {
    loading: false,
    error: null,
    retry: undefined,
    itemsPerPage: 9,
    showArchive: true,
    hideTbd: false,
  },
)

const query = defineModel<string>('query', { default: '' })
const category = defineModel<string>('category', { default: '' })
const formatFilter = defineModel<string>('format', { default: '' })
const onlyCfp = defineModel<boolean>('onlyCfp', { default: false })
const onlyFree = defineModel<boolean>('onlyFree', { default: false })
const viewMode = defineModel<string>('viewMode', { default: 'grid' })
const isGridView = computed(() => viewMode.value !== 'list')

const emit = defineEmits<{
  retry: []
}>()

// One "now" per request, shared between server render and hydration so the
// upcoming/past split cannot flip between the two.
const now = useState<Date>('events:listing-now', () => new Date())

const categories = computed(() => {
  const seen = new Set<string>()
  for (const event of props.events ?? []) {
    for (const value of event.categories ?? []) {
      const slug = normalizeCategory(value)
      if (slug) seen.add(slug)
    }
  }
  return [...seen].sort()
})

const matchedEvents = computed(() => {
  const needle = query.value.trim().toLowerCase()

  return (props.events ?? []).filter((event) => {
    if (needle) {
      const haystack = [event.name, event.city, event.venue]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(needle)) return false
    }

    if (category.value) {
      const hasCategory = (event.categories ?? [])
        .some(value => normalizeCategory(value) === category.value)
      if (!hasCategory) return false
    }

    if (formatFilter.value && event.format !== formatFilter.value) return false
    if (onlyCfp.value && !isC4pActive(event.c4p, now.value)) return false
    if (onlyFree.value && !(event.isFree === true || event.price?.from === 0)) return false

    return true
  })
})

const sortedEvents = computed(() => sortEventsForListing(matchedEvents.value, now.value))
const activeEvents = computed(() => sortedEvents.value.filter(event => !isEventPast(event, now.value)))
const archiveEvents = computed(() => sortedEvents.value.filter(event => isEventPast(event, now.value)))

const currentPage = ref(1)
const totalPages = computed(() =>
  Math.max(1, Math.ceil(activeEvents.value.length / props.itemsPerPage)),
)

const pagedActiveEvents = computed(() => {
  const start = (currentPage.value - 1) * props.itemsPerPage
  return activeEvents.value.slice(start, start + props.itemsPerPage)
})

const visiblePages = computed(() => {
  const total = totalPages.value
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const start = Math.min(Math.max(currentPage.value - 3, 1), total - 6)
  return Array.from({ length: 7 }, (_, index) => start + index)
})

function groupByMonth(events: TechEvent[]): MonthGroup[] {
  const groups: MonthGroup[] = []
  for (const event of events) {
    const label = formatMonthHeader(
      event.startDate ?? event.endDate,
      event.timezone ?? DEFAULT_TIMEZONE,
    )
    const last = groups.at(-1)
    if (last && last.label === label) last.events.push(event)
    else groups.push({ key: label, label, events: [event] })
  }
  return groups
}

const upcomingGroups = computed<MonthGroup[]>(() => {
  const dated: TechEvent[] = []
  const undated: TechEvent[] = []

  for (const event of pagedActiveEvents.value) {
    if (isEventTbd(event)) undated.push(event)
    else dated.push(event)
  }

  const groups = groupByMonth(dated)
  if (undated.length && !props.hideTbd) {
    groups.push({ key: 'tbd', label: TBD_GROUP_LABEL, events: undated })
  }
  return groups
})

const archiveGroups = computed(() => groupByMonth(archiveEvents.value))

const sections = computed<CollectionSection[]>(() => {
  const list: CollectionSection[] = []
  if (upcomingGroups.value.length) {
    list.push({ key: 'upcoming', groups: upcomingGroups.value })
  }
  if (archiveGroups.value.length && props.showArchive) {
    list.push({
      key: 'archive',
      heading: 'Eventos passados',
      count: archiveEvents.value.length,
      groups: archiveGroups.value,
    })
  }
  return list
})

watch([query, category, formatFilter, onlyCfp, onlyFree], () => {
  currentPage.value = 1
})

watch(totalPages, (total) => {
  if (currentPage.value > total) currentPage.value = total
})

function resetFilters(): void {
  query.value = ''
  category.value = ''
  formatFilter.value = ''
  onlyCfp.value = false
  onlyFree.value = false
  currentPage.value = 1
}

function retryLoad(): void {
  props.retry?.()
  emit('retry')
}
</script>
