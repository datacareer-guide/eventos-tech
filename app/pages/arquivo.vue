<template>
  <div class="flex flex-col gap-8">
    <header class="flex max-w-prose flex-col gap-2">
      <h1 class="font-pixel text-3xl font-bold leading-tight text-ink sm:text-4xl">
        Eventos passados
      </h1>
      <p class="font-body text-base text-ink-muted">
        O histórico da agenda, do mais recente ao mais antigo. Cada edição continua
        aberta para consulta: programação, local e links oficiais.
      </p>
      <p>
        <NuxtLink
          to="/"
          class="inline-flex min-h-11 items-center font-body text-sm font-semibold text-accent transition-colors duration-150 hover:text-accent-strong sm:min-h-10"
        >
          Ver os próximos eventos
        </NuxtLink>
      </p>
    </header>

    <section
      v-for="group in groups"
      :key="group.year"
      :aria-labelledby="`year-${group.year}`"
      class="flex flex-col gap-4"
    >
      <div class="flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-6">
        <h2 :id="`year-${group.year}`" class="font-pixel text-2xl font-bold text-ink tabular-nums">
          {{ group.year }}
        </h2>
        <p class="font-body text-sm text-ink-muted tabular-nums">
          {{ group.events.length }} {{ group.events.length === 1 ? 'evento' : 'eventos' }}
        </p>
      </div>

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <EventCard v-for="event in group.events" :key="event.path" :event="event" />
      </div>
    </section>

    <p
      v-if="!groups.length"
      class="max-w-prose rounded-[3px] border border-border bg-surface-raised p-4 font-body text-sm text-ink-muted"
    >
      Nenhum evento passado registrado ainda. Quando um evento termina, ele passa para cá.
    </p>
  </div>
</template>

<script setup lang="ts">
import type { TechEvent } from '~/types/event'
import { isEventPast } from '~/utils/event-time'

const SITE_URL = 'https://eventos.cadumagalhaes.dev'
const TITLE = 'Eventos passados'
const DESCRIPTION
  = 'Histórico da agenda de eventos de tecnologia no Brasil, organizado por ano, com local, programação e links oficiais de cada edição.'

const now = useState<Date>('events:listing-now', () => new Date())

const { data: events } = await useAsyncData<TechEvent[]>('events:archive', async () => {
  const rows = await queryCollection('events').all()
  return rows
    .filter(row => /^\/events\/\d{4}\//.test(row.path))
    .filter(event => isEventPast(event, now.value))
    .sort((a, b) => (b.endDate ?? b.startDate ?? '').localeCompare(a.endDate ?? a.startDate ?? ''))
})

const groups = computed(() => {
  const byYear = new Map<string, TechEvent[]>()

  for (const event of events.value ?? []) {
    const year = (event.startDate ?? event.endDate ?? '').slice(0, 4) || 'Sem data'
    const bucket = byYear.get(year)
    if (bucket) bucket.push(event)
    else byYear.set(year, [event])
  }

  return [...byYear.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([year, list]) => ({ year, events: list }))
})

useSeoMeta({
  title: `${TITLE} · Eventos Tech`,
  description: DESCRIPTION,
  ogType: 'website',
  ogSiteName: 'Eventos Tech',
  ogTitle: `${TITLE} · Eventos Tech`,
  ogDescription: DESCRIPTION,
  ogUrl: `${SITE_URL}/arquivo`,
  ogImage: `${SITE_URL}/img/og-default.png`,
  ogLocale: 'pt_BR',
  twitterCard: 'summary_large_image',
})

useHead({
  link: [{ rel: 'canonical', href: `${SITE_URL}/arquivo` }],
})
</script>
