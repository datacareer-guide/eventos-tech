<template>
  <div class="flex flex-col gap-8">
    <header class="flex max-w-prose flex-col gap-2">
      <h1 class="font-pixel text-3xl font-bold leading-tight text-ink sm:text-4xl">
        Arquivo
      </h1>
      <p class="font-body text-base text-ink-muted">
        A coleção inteira, ano por ano. Cada ano abre a lista completa, do mais
        recente ao mais antigo.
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

    <EventBarChart
      :rows="bars"
      caption="Eventos por ano na coleção, do mais antigo ao mais recente."
      class="max-w-2xl"
    />

    <ul class="flex list-none flex-col border-t border-border">
      <li v-for="group in groups" :key="group.year" class="border-b border-border">
        <NuxtLink
          :to="`/events/${group.year}`"
          class="flex min-h-11 flex-wrap items-baseline justify-between gap-2 py-4 transition-colors duration-150 hover:text-accent"
        >
          <span class="font-pixel text-2xl font-bold tabular-nums text-ink">{{ group.year }}</span>
          <span class="font-body text-sm text-ink-muted tabular-nums">
            {{ group.events.length }} {{ group.events.length === 1 ? 'evento' : 'eventos' }}
          </span>
        </NuxtLink>
      </li>
    </ul>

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

const SITE_URL = 'https://palco.dev.br'
const TITLE = 'Arquivo'
const DESCRIPTION
  = 'Agenda de eventos de tecnologia no Brasil, ano a ano, com local, programação e links oficiais de cada edição.'

const { data: events } = await useAsyncData<TechEvent[]>('events:archive', async () => {
  const rows = await queryCollection('events').all()
  // Every year, including the one that has not happened yet: the index and the
  // chart describe the collection, and 2027 already has twelve events.
  return rows
    .filter(row => /^\/events\/\d{4}\//.test(row.path))
    .sort((a, b) => (b.endDate ?? b.startDate ?? '').localeCompare(a.endDate ?? a.startDate ?? ''))
})

/**
 * A year index, not the whole archive: 884 cards in one document was 3.8 MB of
 * HTML. The year hubs already list their own events, so this page only counts.
 */
const groups = computed(() => {
  const byYear = new Map<string, TechEvent[]>()

  for (const event of events.value ?? []) {
    const year = (event.startDate ?? event.endDate ?? '').slice(0, 4)
    // An undated event has no year to index, and it already has its own page.
    if (!/^\d{4}$/.test(year)) continue
    const bucket = byYear.get(year)
    if (bucket) bucket.push(event)
    else byYear.set(year, [event])
  }

  return [...byYear.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([year, list]) => ({ year, events: list }))
})

/** Oldest first: a series reads left to right in time. */
const bars = computed(() =>
  [...groups.value]
    .filter(group => /^\d{4}$/.test(group.year))
    .sort((a, b) => a.year.localeCompare(b.year))
    .map(group => ({ label: group.year, count: group.events.length })),
)

useSeoMeta({
  title: `${TITLE} · palco.dev`,
  description: DESCRIPTION,
  ogType: 'website',
  ogSiteName: 'palco.dev',
  ogTitle: `${TITLE} · palco.dev`,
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
