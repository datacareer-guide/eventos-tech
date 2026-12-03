<template>
  <div class="flex flex-col gap-6">
    <header class="flex max-w-prose flex-col gap-2">
      <h1 class="font-pixel text-3xl font-bold leading-tight text-ink sm:text-4xl">
        Calendário
      </h1>
    </header>

    <div class="flex flex-col gap-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="inline-flex rounded-[2px] border border-border-strong" role="group" aria-label="Escala do calendário">
          <button
            v-for="option in VIEWS"
            :key="option.value"
            type="button"
            class="inline-flex min-h-11 items-center px-3 font-body text-sm font-semibold transition-colors duration-150 sm:min-h-10"
            :class="view === option.value ? 'bg-accent text-surface' : 'text-ink hover:text-accent'"
            :aria-pressed="view === option.value"
            @click="view = option.value"
          >
            {{ option.label }}
          </button>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            class="inline-flex size-11 items-center justify-center rounded-[2px] border border-border-strong text-ink transition-colors duration-150 hover:border-accent hover:text-accent sm:size-10"
            :aria-label="previousLabel"
            @click="step(-1)"
          >
            <ChevronLeftIcon class="size-4" aria-hidden="true" />
          </button>
          <p class="min-w-40 text-center font-pixel text-lg font-bold text-ink tabular-nums">
            {{ periodLabel }}
          </p>
          <button
            type="button"
            class="inline-flex size-11 items-center justify-center rounded-[2px] border border-border-strong text-ink transition-colors duration-150 hover:border-accent hover:text-accent sm:size-10"
            :aria-label="nextLabel"
            @click="step(1)"
          >
            <ChevronRightIcon class="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="inline-flex min-h-11 items-center rounded-[2px] border border-border-strong px-3 font-body text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent hover:text-accent sm:min-h-10"
            @click="goToday"
          >
            Hoje
          </button>
        </div>
      </div>

      <div class="flex flex-wrap items-end gap-3">
        <label class="flex min-w-48 flex-1 flex-col gap-1">
          <span class="font-body text-sm font-semibold text-ink">Buscar</span>
          <span class="relative flex">
            <BrandIcon
              name="search"
              :size="16"
              class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <input
              v-model="query"
              type="search"
              placeholder="Nome, cidade ou venue"
              class="min-h-10 w-full rounded-[2px] border border-border-strong bg-surface py-2 pl-9 pr-3 font-body text-base text-ink placeholder:text-ink-muted"
            >
          </span>
        </label>

        <label class="flex flex-col gap-1">
          <span class="font-body text-sm font-semibold text-ink">Cidade</span>
          <select
            v-model="city"
            class="min-h-10 rounded-[2px] border border-border-strong bg-surface px-3 py-2 font-body text-base text-ink"
          >
            <option value="">
              Todas as cidades
            </option>
            <option v-for="option in cityOptions" :key="option.slug" :value="option.slug">
              {{ option.label }}
            </option>
          </select>
        </label>

        <label class="flex flex-col gap-1">
          <span class="font-body text-sm font-semibold text-ink">Formato</span>
          <select
            v-model="format"
            class="min-h-10 rounded-[2px] border border-border-strong bg-surface px-3 py-2 font-body text-base text-ink"
          >
            <option value="">
              Todos
            </option>
            <option value="in-person">
              Presencial
            </option>
            <option value="online">
              Online
            </option>
            <option value="hybrid">
              Híbrido
            </option>
          </select>
        </label>

        <button
          type="button"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border px-3 font-body text-sm font-semibold transition-colors duration-150 sm:min-h-10"
          :class="onlyCfp ? 'border-status-info bg-status-info-surface text-status-info' : 'border-border-strong text-ink'"
          :aria-pressed="onlyCfp"
          @click="onlyCfp = !onlyCfp"
        >
          <BrandIcon name="mic" :size="16" />
          CFP aberto
        </button>

        <button
          type="button"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border px-3 font-body text-sm font-semibold transition-colors duration-150 sm:min-h-10"
          :class="onlyFree ? 'border-status-success bg-status-success-surface text-status-success' : 'border-border-strong text-ink'"
          :aria-pressed="onlyFree"
          @click="onlyFree = !onlyFree"
        >
          <CheckCircleIcon class="size-4" aria-hidden="true" />
          Gratuito
        </button>
      </div>

      <!-- The feed follows the filter: the whole agenda with no filter, one
           city or one category when exactly one is selected. The URL is shown
           as text because clicking a .ics downloads a file, and a reader who
           wants it inside Google Agenda needs to paste the address instead. -->
      <div v-if="subscribeFeed" class="flex flex-col gap-1 border-t border-border pt-3">
        <p class="font-body text-sm text-ink">
          <a
            :href="subscribeFeed.href"
            class="inline-flex min-h-6 items-center gap-1.5 font-semibold text-accent underline-offset-4 hover:underline"
          >
            <BrandIcon name="calendar" :size="16" />
            Assinar {{ subscribeFeed.label }} no seu calendário
          </a>
        </p>
        <p class="font-body text-xs text-ink-muted">
          Baixa um arquivo .ics para Apple Calendário e Outlook. No Google Agenda, use
          <span class="text-ink">Outros calendários</span> e cole o endereço
          <code class="break-all rounded-[2px] bg-surface-raised px-1 py-0.5">{{ feedAddress }}</code>
        </p>
      </div>

    </div>

    <MonthCalendar
      v-if="view === 'mes'"
      :year="anchor.getUTCFullYear()"
      :month="anchor.getUTCMonth() + 1"
      :events="visibleEvents"
      :today="todayIso"
    />

    <section
      v-else-if="view === 'semana'"
      :aria-label="`Semana de ${periodLabel}`"
      class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7"
    >
      <div
        v-for="day in days"
        :key="day.iso"
        class="flex min-h-24 flex-col gap-2 rounded-[3px] border p-2"
        :class="dayClass(day.iso)"
      >
        <p class="font-body text-xs font-semibold tabular-nums" :class="dayLabelClass(day.iso)">
          {{ day.weekday }} {{ day.day }}<span v-if="day.iso === todayIso" class="sr-only"> (hoje)</span>
        </p>
        <p v-if="eventsOf(day.iso).length === 0" class="font-body text-xs text-ink-muted">
          sem eventos
        </p>
        <CalendarEventCard v-for="event in eventsOf(day.iso)" :key="event.path" :event="event" />
      </div>
    </section>

    <section v-else :aria-label="`Dia ${periodLabel}`" class="flex flex-col gap-3">
      <p v-if="dayEvents.length === 0" class="max-w-prose rounded-[3px] border border-border bg-surface-raised p-4 font-body text-sm text-ink-muted">
        Nenhum evento neste dia com os filtros atuais.
      </p>
      <CalendarEventCard v-for="event in dayEvents" :key="event.path" :event="event" />
    </section>
  </div>
</template>

<script setup lang="ts">
import {
  CheckCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@heroicons/vue/16/solid'
import type { TechEvent } from '~/types/event'
import { useEventFilters } from '~/composables/useEventFilters'
import { weekDays, weekStart } from '~/utils/calendar-grid'
import { citySlug } from '#shared/city-slug'
import { getCategoryLabel, normalizeCategory, normalizeCategoryKey } from '#shared/taxonomy'
import { isC4pActive } from '~/utils/event-time'

const SITE_URL = 'https://palco.dev.br'
const TITLE = 'Calendário'
const DESCRIPTION = 'A agenda de eventos de tecnologia no Brasil em mês, semana ou dia.'

const VIEWS = [
  { value: 'mes', label: 'Mês' },
  { value: 'semana', label: 'Semana' },
  { value: 'dia', label: 'Dia' },
] as const

type View = typeof VIEWS[number]['value']

const { query, category, city, format, onlyCfp, onlyFree } = useEventFilters()

/**
 * `useState` carries the build's clock into the payload, which a static site
 * freezes: between deploys the highlighted "today" would lag behind the reader.
 * The build date renders first, then the browser's own clock replaces it.
 */
const buildNow = useState<Date>('events:listing-now', () => new Date())
const now = ref(buildNow.value)
onMounted(() => {
  now.value = new Date()
})
const todayIso = computed(() => now.value.toISOString().slice(0, 10))

const view = ref<View>('mes')
/** The day the period is anchored on; moving it moves the whole window. */
const anchor = ref(new Date(Date.UTC(
  buildNow.value.getUTCFullYear(),
  buildNow.value.getUTCMonth(),
  buildNow.value.getUTCDate(),
)))

const { data: events } = await useAsyncData<TechEvent[]>(
  'events:calendar',
  async () => {
    const rows = await queryCollection('events').all()
    return rows.filter(row => /^\/events\/\d{4}\//.test(row.path))
  },
)

const visibleEvents = computed(() => {
  const needle = query.value.trim().toLowerCase()

  return (events.value ?? []).filter((event) => {
    if (!event.startDate) return false
    if (needle) {
      const haystack = [event.name, event.city, event.venue].filter(Boolean).join(' ').toLowerCase()
      if (!haystack.includes(needle)) return false
    }
    if (category.value) {
      const matches = (event.categories ?? []).some(value => normalizeCategoryKey(value) === category.value)
      if (!matches) return false
    }
    if (city.value && citySlug(event.city) !== city.value) return false
    if (format.value && event.format !== format.value) return false
    if (onlyCfp.value && !isC4pActive(event.c4p, now.value)) return false
    if (onlyFree.value && !(event.isFree === true || event.price?.from === 0)) return false
    return true
  })
})

/** Every city present in the archive, by slug, with one display spelling. */
const cityOptions = computed(() => {
  const bySlug = new Map<string, string>()
  for (const event of events.value ?? []) {
    if (!event.startDate) continue
    const slug = citySlug(event.city)
    if (!slug || bySlug.has(slug)) continue
    bySlug.set(slug, String(event.city).trim())
  }
  return [...bySlug].map(([slug, label]) => ({ slug, label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
})

/**
 * The feed matching the current filter, or nothing.
 *
 * Only a single city or a single category maps onto a published `.ics`; with no
 * filter, or with both at once, there is no file to point at and a link would
 * promise something that does not exist.
 */
const subscribeFeed = computed(() => {
  const selected = [city.value, category.value].filter(Boolean)
  // No filter is the whole agenda, which is the feed most people want first.
  if (selected.length === 0) return { href: '/calendar.ics', label: 'a agenda inteira' }
  if (selected.length !== 1) return null

  if (city.value) {
    const option = cityOptions.value.find(entry => entry.slug === city.value)
    if (!option) return null
    return { href: `/ics/cidade/${option.slug}.ics`, label: option.label }
  }

  const canonical = normalizeCategory(category.value)
  if (!canonical) return null
  return { href: `/ics/tema/${canonical}.ics`, label: getCategoryLabel(canonical) }
})

/** The absolute address to paste into Google Agenda's "add by URL". */
const feedAddress = computed(() =>
  subscribeFeed.value ? `${SITE_URL}${subscribeFeed.value.href}` : '',
)

/** Every day an event occupies, so a multi-day event shows on each of them. */
const eventsByDay = computed(() => {
  const map = new Map<string, TechEvent[]>()

  for (const event of visibleEvents.value) {
    const start = (event.startDate ?? '').slice(0, 10)
    if (!start) continue
    const end = (event.endDate ?? event.startDate ?? '').slice(0, 10) || start
    let cursor = start
    let guard = 0
    while (cursor <= end && guard < 90) {
      map.set(cursor, [...(map.get(cursor) ?? []), event])
      const next = new Date(`${cursor}T12:00:00Z`)
      next.setUTCDate(next.getUTCDate() + 1)
      cursor = next.toISOString().slice(0, 10)
      guard += 1
    }
  }
  return map
})

function eventsOf(iso: string): TechEvent[] {
  return eventsByDay.value.get(iso) ?? []
}

/**
 * Past days recede, today carries the accent, future days stay plain.
 *
 * Past cells used to dim their whole box with `opacity-60`, which also dimmed
 * the text inside them to 2.8:1 against the page: below the 4.5:1 a small label
 * needs. The fade now lives in the surface, the border and the day number, so
 * the content keeps its own contrast.
 */
function dayClass(iso: string): string {
  if (iso === todayIso.value) return 'border-accent bg-accent/5'
  if (iso < todayIso.value) return 'border-border/60 bg-surface-raised/50'
  return 'border-border bg-surface-raised'
}

/** Today takes the accent, past days a quiet number, future days a full one. */
function dayLabelClass(iso: string): string {
  if (iso === todayIso.value) return 'text-accent'
  if (iso < todayIso.value) return 'text-ink-muted'
  return 'text-ink'
}

const days = computed(() => {
  if (view.value === 'semana') return weekDays(anchor.value)
  return [{ iso: anchor.value.toISOString().slice(0, 10), weekday: '', day: anchor.value.getUTCDate() }]
})

const dayEvents = computed(() => eventsOf(anchor.value.toISOString().slice(0, 10)))

const periodLabel = computed(() => {
  const date = anchor.value
  if (view.value === 'mes') {
    const label = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    return label.charAt(0).toUpperCase() + label.slice(1)
  }
  if (view.value === 'dia') {
    return date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  }
  const start = weekStart(date)
  const end = new Date(start.getTime() + 6 * 86_400_000)
  return `${start.getUTCDate()}/${start.getUTCMonth() + 1} a ${end.getUTCDate()}/${end.getUTCMonth() + 1}`
})

const stepLabels = computed(() => {
  if (view.value === 'mes') return { previous: 'Mês anterior', next: 'Próximo mês' }
  if (view.value === 'semana') return { previous: 'Semana anterior', next: 'Próxima semana' }
  return { previous: 'Dia anterior', next: 'Próximo dia' }
})
const previousLabel = computed(() => stepLabels.value.previous)
const nextLabel = computed(() => stepLabels.value.next)

function step(direction: number): void {
  const date = new Date(anchor.value.getTime())
  if (view.value === 'mes') {
    date.setUTCDate(1)
    date.setUTCMonth(date.getUTCMonth() + direction)
    if (direction < 0) {
      // Land on the last day of the previous month instead of skipping one.
      date.setUTCMonth(date.getUTCMonth() + 1)
      date.setUTCDate(0)
    }
  }
  else if (view.value === 'semana') {
    date.setUTCDate(date.getUTCDate() + 7 * direction)
  }
  else {
    date.setUTCDate(date.getUTCDate() + direction)
  }
  anchor.value = date
}

function goToday(): void {
  now.value = new Date()
  anchor.value = new Date(Date.UTC(now.value.getUTCFullYear(), now.value.getUTCMonth(), now.value.getUTCDate()))
}

useSeoMeta({
  title: `${TITLE} · palco.dev`,
  description: DESCRIPTION,
  ogType: 'website',
  ogSiteName: 'palco.dev',
  ogTitle: `${TITLE} · palco.dev`,
  ogDescription: DESCRIPTION,
  ogUrl: `${SITE_URL}/calendario`,
  ogImage: `${SITE_URL}/img/og-default.png`,
  ogLocale: 'pt_BR',
  twitterCard: 'summary_large_image',
})

useHead({
  link: [{ rel: 'canonical', href: `${SITE_URL}/calendario` }],
})
</script>
