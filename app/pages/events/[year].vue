<template>
  <div class="flex flex-col gap-8">
    <header class="flex max-w-prose flex-col gap-2">
      <h1 class="font-pixel text-3xl font-bold leading-tight text-ink sm:text-4xl">
        Eventos em {{ year }}
      </h1>
      <p class="font-body text-base text-ink-muted">
        Eventos confirmados e anúncios de {{ year }}. Quando um evento termina, ele passa
        para o arquivo.
      </p>
    </header>

    <section
      v-if="isYearEmpty"
      class="flex max-w-prose flex-col items-start gap-3 rounded-[3px] border border-border bg-surface-raised p-4"
    >
      <p class="font-pixel text-lg font-bold text-ink">
        Ainda não há eventos de {{ year }} por aqui
      </p>
      <p class="font-body text-sm text-ink-muted">
        Nada foi cadastrado para este ano. Se você organiza um encontro, envie os dados;
        se ele já existe, veja a agenda completa.
      </p>
      <div class="flex flex-wrap items-center gap-2">
        <a
          href="https://github.com/datacareer-guide/eventos-tech/issues/new?template=new_event.yml"
          class="inline-flex min-h-11 items-center rounded-[2px] border border-accent bg-accent px-3 font-body text-sm font-semibold text-surface transition-colors duration-150 hover:border-accent-strong hover:bg-accent-strong sm:min-h-10"
        >
          Submeter evento
        </a>
        <NuxtLink
          to="/"
          class="inline-flex min-h-11 items-center rounded-[2px] border border-border-strong bg-surface px-3 font-body text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent hover:text-accent sm:min-h-10"
        >
          Ver todos os eventos
        </NuxtLink>
      </div>
    </section>

    <EventsGrid
      v-else
      v-model:query="query"
      v-model:category="category"
      v-model:format="formatFilter"
      v-model:only-cfp="onlyCfp"
      v-model:only-free="onlyFree"
      v-model:view-mode="viewMode"
      :events="yearEvents ?? []"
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

const route = useRoute()
const year = computed(() => String(route.params.year))

const {
  query,
  category,
  format: formatFilter,
  onlyCfp,
  onlyFree,
  viewMode,
} = useEventFilters()

const { data: yearEvents, status, error, refresh } = await useAsyncData<TechEvent[]>(
  () => `events:year:${year.value}`,
  async () => {
    const rows = await queryCollection('events')
      .where('path', 'LIKE', `/events/${year.value}/%`)
      .all()
    return sortEventsForListing(rows)
  },
  { watch: [year] },
)

const isLoading = computed(() => status.value === 'pending')
const loadError = computed(() => error.value?.message ?? null)
const isYearEmpty = computed(
  () => !isLoading.value && !loadError.value && (yearEvents.value?.length ?? 0) === 0,
)

const canonical = computed(() => `${SITE_URL}/events/${year.value}`)
const pageTitle = computed(() => `Eventos em ${year.value} · Eventos Tech`)
const pageDescription = computed(() =>
  `Agenda de eventos de tecnologia no Brasil em ${year.value}: meetups, conferências e workshops, com CFP, ingressos e local.`,
)

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogType: 'website',
  ogSiteName: 'Eventos Tech',
  ogTitle: () => `Eventos em ${year.value}`,
  ogDescription: pageDescription,
  ogUrl: canonical,
  ogImage: `${SITE_URL}/img/og-default.png`,
  ogImageAlt: () => `Eventos Tech, agenda de ${year.value}`,
  ogLocale: 'pt_BR',
  twitterCard: 'summary_large_image',
})

useHead({
  link: computed(() => [{ rel: 'canonical', href: canonical.value }]),
})</script>
