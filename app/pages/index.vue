<template>
  <div class="flex flex-col gap-10">
    <section class="flex flex-col gap-6 border-b border-border pb-10">
      <p class="font-body text-xs font-semibold tracking-[0.2em] text-ink-muted uppercase">
        Agenda colaborativa
      </p>

      <h1 class="max-w-[18ch] font-pixel text-4xl font-bold leading-[1.1] text-ink sm:text-5xl lg:text-6xl">
        Eventos de tecnologia no Brasil
      </h1>

      <p class="max-w-prose font-body text-base text-ink-muted sm:text-lg">
        Conferências, meetups e workshops com data, local, ingressos e prazos de
        submissão. A comunidade revisa cada evento em pull request.
      </p>

      <dl class="flex flex-wrap items-end gap-x-10 gap-y-4">
        <div class="flex flex-col gap-0.5">
          <dd class="font-pixel text-3xl font-bold leading-none text-ink tabular-nums">
            {{ stats.upcoming }}
          </dd>
          <dt class="font-body text-sm text-ink-muted">
            {{ stats.upcoming === 1 ? 'evento por vir' : 'eventos por vir' }}
          </dt>
        </div>
        <div class="flex flex-col gap-0.5">
          <dd class="font-pixel text-3xl font-bold leading-none text-ink tabular-nums">
            {{ stats.cities }}
          </dd>
          <dt class="font-body text-sm text-ink-muted">
            {{ stats.cities === 1 ? 'cidade' : 'cidades' }}
          </dt>
        </div>
        <div class="flex flex-col gap-0.5">
          <dd class="font-pixel text-3xl font-bold leading-none text-accent tabular-nums">
            {{ stats.cfp }}
          </dd>
          <dt class="font-body text-sm text-ink-muted">
            com CFP aberto
          </dt>
        </div>
      </dl>

      <div class="flex flex-wrap items-center gap-2">
        <a
          href="#agenda"
          class="inline-flex min-h-11 items-center rounded-[2px] border border-accent bg-accent px-4 font-body text-sm font-semibold text-surface transition-colors duration-150 hover:border-accent-strong hover:bg-accent-strong sm:min-h-10"
        >
          Ver agenda
        </a>
        <NuxtLink
          to="/arquivo"
          class="inline-flex min-h-11 items-center rounded-[2px] border border-border-strong bg-surface px-4 font-body text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent hover:text-accent sm:min-h-10"
        >
          Eventos por ano
        </NuxtLink>
        <NuxtLink
          v-if="stats.announced"
          to="/sem-data"
          class="inline-flex min-h-11 items-center rounded-[2px] border border-border-strong bg-surface px-4 font-body text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent hover:text-accent sm:min-h-10"
        >
          {{ stats.announced }} por confirmar
        </NuxtLink>
      </div>
    </section>

    <section id="agenda" class="flex scroll-mt-20 flex-col gap-6">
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
        :show-archive="false"
        hide-tbd
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import type { TechEvent } from '~/types/event'
import { HOME_LIGHT_URL } from '~~/scripts/og/card'
import { isC4pActive, isEventPast, isEventTbd, sortEventsForListing } from '~/utils/event-time'
import { useEventFilters } from '~/composables/useEventFilters'

const SITE_URL = 'https://eventos.cadumagalhaes.dev'
const TITLE = 'Eventos de tecnologia no Brasil'
const DESCRIPTION
  = 'Agenda colaborativa de meetups, conferências e workshops de tecnologia no Brasil. Datas, locais, ingressos e prazos de submissão.'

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

// Same "now" the grid uses, so the hero numbers and the listing agree.
const now = useState<Date>('events:listing-now', () => new Date())

const stats = computed(() => {
  const upcoming = (events.value ?? []).filter(event => !isEventPast(event, now.value))
  const dated = upcoming.filter(event => !isEventTbd(event))
  const cities = new Set(dated.map(event => event.city).filter(Boolean))
  const cfp = dated.filter(event => isC4pActive(event.c4p, now.value))

  return {
    upcoming: dated.length,
    cities: cities.size,
    cfp: cfp.length,
    announced: upcoming.filter(event => isEventTbd(event)).length,
  }
})

useSeoMeta({
  title: `${TITLE} · Eventos Tech`,
  description: DESCRIPTION,
  ogType: 'website',
  ogSiteName: 'Eventos Tech',
  ogTitle: TITLE,
  ogDescription: DESCRIPTION,
  ogUrl: `${SITE_URL}/`,
  // The card build writes both polarities (scripts/og-image.ts). A crawler has no
  // colour-scheme preference to ask, so the light card is the one referenced.
  ogImage: `${SITE_URL}${HOME_LIGHT_URL}`,
  ogImageAlt: 'Eventos Tech, agenda de eventos de tecnologia no Brasil',
  ogLocale: 'pt_BR',
  twitterCard: 'summary_large_image',
  twitterTitle: TITLE,
  twitterDescription: DESCRIPTION,
  twitterImage: `${SITE_URL}${HOME_LIGHT_URL}`,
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
