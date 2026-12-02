<template>
  <div class="flex flex-col gap-8">
    <header class="flex max-w-prose flex-col gap-2">
      <h1 class="font-pixel text-3xl font-bold leading-tight text-ink sm:text-4xl">
        Eventos de tecnologia no Brasil
      </h1>
      <p class="font-body text-base text-ink-muted">
        Meetups, conferências e workshops reunidos em um só lugar. A curadoria é da
        comunidade: cada evento é revisado em pull request e pode ser atualizado por
        qualquer pessoa.
      </p>
    </header>

    <EventsGrid
      v-model:query="query"
      v-model:category="category"
      v-model:format="formatFilter"
      v-model:only-cfp="onlyCfp"
      v-model:only-free="onlyFree"
      v-model:view-mode="viewMode"
      :events="events ?? []"
      :loading="isLoading"
      :error="loadError"
      :retry="refresh"
    />
  </div>
</template>

<script setup lang="ts">
import type { TechEvent } from '~/types/event'
import { sortEventsForListing } from '~/utils/event-time'
import { useEventFilters } from '~/composables/useEventFilters'

const SITE_URL = 'https://eventos.cadumagalhaes.dev'
const TITLE = 'Eventos de tecnologia no Brasil'
const DESCRIPTION
  = 'Agenda colaborativa de meetups, conferências e workshops de tecnologia no Brasil. Filtre por categoria, formato, CFP aberto e eventos gratuitos.'

// Filters live in the URL, so a filtered listing is shareable (DESIGN.md §3).
const {
  query,
  category,
  format: formatFilter,
  onlyCfp,
  onlyFree,
  viewMode,
} = useEventFilters()

const { data: events, status, error, refresh } = await useAsyncData<TechEvent[]>(
  'events:index',
  async () => {
    const rows = await queryCollection('events').all()
    const eventRows = rows.filter(row => /^\/events\/\d{4}\//.test(row.path))
    return sortEventsForListing(eventRows)
  },
)

const isLoading = computed(() => status.value === 'pending')
const loadError = computed(() => error.value?.message ?? null)

useSeoMeta({
  title: `${TITLE} · Eventos Tech`,
  description: DESCRIPTION,
  ogType: 'website',
  ogSiteName: 'Eventos Tech',
  ogTitle: TITLE,
  ogDescription: DESCRIPTION,
  ogUrl: `${SITE_URL}/`,
  ogImage: `${SITE_URL}/img/og-default.png`,
  ogImageAlt: 'Eventos Tech — agenda de eventos de tecnologia no Brasil',
  ogLocale: 'pt_BR',
  twitterCard: 'summary_large_image',
  twitterTitle: TITLE,
  twitterDescription: DESCRIPTION,
  twitterImage: `${SITE_URL}/img/og-default.png`,
})

useHead({
  link: [{ rel: 'canonical', href: `${SITE_URL}/` }],
  script: [
    {
      type: 'application/ld+json',
      textContent: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Eventos Tech',
        alternateName: 'Eventos de tecnologia no Brasil',
        url: `${SITE_URL}/`,
        inLanguage: 'pt-BR',
        description: DESCRIPTION,
      },
    },
  ],
})
</script>
