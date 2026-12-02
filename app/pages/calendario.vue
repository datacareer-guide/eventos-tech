<template>
  <div class="flex flex-col gap-8">
    <header class="flex max-w-prose flex-col gap-2">
      <h1 class="font-pixel text-3xl font-bold leading-tight text-ink sm:text-4xl">
        Calendário
      </h1>
      <p class="font-body text-base text-ink-muted">
        A agenda mês a mês, do mês corrente até a última data confirmada. Eventos de vários
        dias aparecem em todos os dias que ocupam.
      </p>
      <p>
        <NuxtLink
          to="/"
          class="inline-flex min-h-11 items-center font-body text-sm font-semibold text-accent transition-colors duration-150 hover:text-accent-strong sm:min-h-10"
        >
          Ver a lista completa
        </NuxtLink>
      </p>
    </header>

    <MonthCalendar
      v-for="month in months"
      :key="`${month.year}-${month.month}`"
      :year="month.year"
      :month="month.month"
      :events="month.events"
    />

    <p
      v-if="!months.length"
      class="max-w-prose rounded-[3px] border border-border bg-surface-raised p-4 font-body text-sm text-ink-muted"
    >
      Nenhum evento futuro com data. Os passados ficam em <NuxtLink to="/arquivo" class="font-semibold text-accent">/arquivo</NuxtLink>.
    </p>
  </div>
</template>

<script setup lang="ts">
import type { TechEvent } from '~/types/event'
import { monthsBetween } from '~/utils/calendar-grid'
import { sortEventsForListing } from '~/utils/event-time'

const SITE_URL = 'https://eventos.cadumagalhaes.dev'
const TITLE = 'Calendário'
const DESCRIPTION = 'A agenda de eventos de tecnologia no Brasil, mês a mês.'

const now = useState<Date>('events:listing-now', () => new Date())

const { data: events } = await useAsyncData<TechEvent[]>('events:calendar', async () => {
  const rows = await queryCollection('events').all()
  return sortEventsForListing(rows.filter(row => /^\/events\/\d{4}\//.test(row.path)))
})

const upcoming = computed(() => {
  const today = now.value.toISOString().slice(0, 10)
  return (events.value ?? []).filter(event => event.startDate && event.startDate.slice(0, 10) >= today)
})

const months = computed(() => {
  const list = upcoming.value
  if (list.length === 0) return []

  const first = now.value
  const last = new Date(list.map(event => event.startDate ?? '').sort().at(-1) ?? now.value)
  // A month with no event is noise; the reader wants the ones that have one.
  const withEvents = new Set(
    list.map(event => (event.startDate ?? '').slice(0, 7)),
  )

  return monthsBetween(first, last)
    .filter(({ year, month }) => withEvents.has(`${year}-${String(month).padStart(2, '0')}`))
    .map(({ year, month }) => ({
      year,
      month,
      events: list.filter(event => (event.startDate ?? '').slice(0, 7) === `${year}-${String(month).padStart(2, '0')}`),
    }))
})

useSeoMeta({
  title: `${TITLE} · Eventos Tech`,
  description: DESCRIPTION,
  ogType: 'website',
  ogSiteName: 'Eventos Tech',
  ogTitle: `${TITLE} · Eventos Tech`,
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
