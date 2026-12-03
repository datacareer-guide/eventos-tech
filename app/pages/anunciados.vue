<template>
  <div class="flex flex-col gap-8">
    <header class="flex max-w-prose flex-col gap-2">
      <h1 class="font-pixel text-3xl font-bold leading-tight text-ink sm:text-4xl">
        Eventos sem data confirmada
      </h1>
      <p class="font-body text-base text-ink-muted">
        Edições que já foram anunciadas mas cuja data o organizador ainda não publicou, ou cuja
        data não aparece na página oficial. Ficam aqui, fora da agenda, até a confirmação.
      </p>
      <p>
        <NuxtLink
          to="/"
          class="inline-flex min-h-11 items-center font-body text-sm font-semibold text-accent transition-colors duration-150 hover:text-accent-strong sm:min-h-10"
        >
          Ver a agenda confirmada
        </NuxtLink>
      </p>
    </header>

    <section
      v-for="group in groups"
      :key="group.key"
      :aria-labelledby="`anunciados-${group.key}`"
      class="flex flex-col gap-4"
    >
      <div class="flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-6">
        <h2 :id="`anunciados-${group.key}`" class="font-pixel text-2xl font-bold text-ink">
          {{ group.heading }}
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
      Nenhum evento esperando data agora. Quando um organizador anuncia uma edição sem calendário,
      ela aparece aqui.
    </p>
  </div>
</template>

<script setup lang="ts">
import type { TechEvent } from '~/types/event'
import { isEventTbd } from '~/utils/event-time'

const SITE_URL = 'https://eventos.cadumagalhaes.dev'
const TITLE = 'Eventos sem data confirmada'
const DESCRIPTION
  = 'Edições de eventos de tecnologia já anunciadas no Brasil que ainda não têm data ou local confirmados.'

const { data: events } = await useAsyncData<TechEvent[]>('events:anunciados', async () => {
  const rows = await queryCollection('events').all()
  return rows
    .filter(row => /^\/events\/\d{4}\//.test(row.path))
    .filter(event => isEventTbd(event))
    .sort((a, b) => {
      const year = (a.startDate ?? '').slice(0, 4).localeCompare((b.startDate ?? '').slice(0, 4))
      return year !== 0 ? year : a.name.localeCompare(b.name)
    })
})

/** Two different problems, named apart: a date the source published but the
 * organiser page does not confirm, and no date at all. */
const groups = computed(() => {
  const all = events.value ?? []
  const dated = all.filter(event => Boolean(event.startDate))
  const undated = all.filter(event => !event.startDate)

  return [
    { key: 'a-confirmar', heading: 'Data a confirmar', events: dated },
    { key: 'sem-data', heading: 'Sem data publicada', events: undated },
  ].filter(group => group.events.length > 0)
})

useSeoMeta({
  title: `${TITLE} · Eventos Tech`,
  description: DESCRIPTION,
  ogType: 'website',
  ogSiteName: 'Eventos Tech',
  ogTitle: `${TITLE} · Eventos Tech`,
  ogDescription: DESCRIPTION,
  ogUrl: `${SITE_URL}/anunciados`,
  ogImage: `${SITE_URL}/img/og-default.png`,
  ogLocale: 'pt_BR',
  twitterCard: 'summary_large_image',
})

useHead({
  link: [{ rel: 'canonical', href: `${SITE_URL}/anunciados` }],
})
</script>
