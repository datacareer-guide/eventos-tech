<template>
  <NuxtLayout>
    <div v-if="page">
      <!-- Hero Image Section - Full width -->
      <div class="relative h-96 -mx-4 sm:-mx-8 lg:-mx-16">
        <img v-if="page.image?.src" :src="page.image.src" :alt="page.image.alt ?? page.name" class="w-full h-full object-cover">
        <div class="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
      </div>

      <div class="py-8 bg-background-light dark:bg-background-dark">
        <!-- Two Column Layout -->
        <div class="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <!-- Main Content - Left Column -->
          <div class="lg:col-span-3 prose prose-lg dark:prose-invert max-w-none">
            <!-- Event Header -->
            <div class="mb-8 not-prose">
              <h1 class="text-4xl font-bold mb-4">
                {{ page.name }}
              </h1>

              <div class="flex flex-wrap gap-4 mb-4">
                <div class="flex items-center gap-2">
                  <CalendarIcon class="w-5 h-5" />
                  <span>{{ formatDateRange(page.startDate, page.endDate) }}</span>
                </div>
                <div class="flex items-center gap-2">
                  <MapPinIcon class="w-5 h-5" />
                  <span>{{ locationLabel }}</span>
                </div>
              </div>

              <div class="flex flex-wrap gap-2 mb-8">
                <span
                  v-if="isFreeEvent"
                  class="px-3 py-1 bg-status-success-surface text-status-success rounded-full"
                >
                  Evento Gratuito
                </span>
                <span
                  v-if="hasActiveC4P"
                  class="px-3 py-1 bg-status-info-surface text-status-info rounded-full"
                >
                  CFP Aberto
                </span>
                <span v-if="ticketBadge" class="px-3 py-1 bg-surface-raised text-ink-muted rounded-full">
                  {{ ticketBadge }}
                </span>
              </div>
            </div>

            <!-- Event Details -->
            <div class="space-y-8">
              <!-- Event Description -->
              <div>
                <h2 class="text-2xl font-bold mb-4">
                  Sobre o evento
                </h2>
                <ContentRenderer :value="page" />
              </div>

              <!-- Event Links -->
              <div
                v-if="eventLinks.length"
                class="border border-border rounded-lg p-6 bg-surface"
              >
                <h2 class="text-2xl font-bold mb-4 text-ink">
                  Links
                </h2>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <a
                    v-for="link in eventLinks"
                    :key="link.href"
                    :href="link.href"
                    target="_blank"
                    rel="noopener"
                    class="flex items-center gap-2 text-accent hover:text-accent-strong"
                  >
                    <component :is="iconFor(link.icon)" class="w-5 h-5" />
                    <span>{{ link.title }}</span>
                  </a>
                </div>
              </div>

              <!-- Tickets Section -->
              <div v-if="page.tickets || page.price" class="border border-border rounded-lg p-6">
                <h2 class="text-2xl font-bold mb-4">
                  Ingressos
                </h2>
                <dl class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                  <div>
                    <dt class="text-sm text-ink-muted">
                      Preço
                    </dt>
                    <dd class="font-medium">
                      {{ priceLabel }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-sm text-ink-muted">
                      Situação
                    </dt>
                    <dd class="font-medium">
                      {{ ticketLabel }}
                    </dd>
                  </div>
                  <div v-if="page.tickets?.startDate || page.tickets?.endDate">
                    <dt class="text-sm text-ink-muted">
                      Período de vendas
                    </dt>
                    <dd class="font-medium">
                      {{ formatDateRange(page.tickets?.startDate ?? undefined, page.tickets?.endDate ?? undefined) }}
                    </dd>
                  </div>
                  <div v-if="page.tickets?.couponCodes?.length">
                    <dt class="text-sm text-ink-muted">
                      Cupons
                    </dt>
                    <dd class="font-medium">
                      {{ page.tickets.couponCodes.join(', ') }}
                    </dd>
                  </div>
                </dl>
                <div class="flex justify-end">
                  <a
                    v-if="ticketsHref"
                    :href="ticketsHref"
                    target="_blank"
                    rel="noopener"
                    class="inline-flex items-center px-6 py-3 text-lg rounded-lg font-semibold transition-colors duration-200"
                    :class="hasTickets
                      ? 'bg-primary-600 text-white hover:bg-primary-700'
                      : 'border border-primary-600 text-primary-600 hover:bg-primary-50'"
                  >
                    {{ hasTickets ? 'Conseguir ingresso' : 'Saiba mais' }}
                    <ArrowRightIcon class="w-5 h-5 ml-2" />
                  </a>
                </div>
              </div>

              <!-- CFP Section -->
              <div v-if="page.c4p" class="border border-border rounded-lg p-6">
                <h2 class="text-2xl font-bold mb-4">
                  Call for Papers
                </h2>
                <p v-if="page.c4p.description" class="mb-4">
                  {{ page.c4p.description }}
                </p>

                <div v-if="page.c4p.requirements?.length" class="mb-4">
                  <h3 class="text-lg font-semibold mb-2">
                    Requisitos
                  </h3>
                  <ul class="list-disc list-inside space-y-1">
                    <li v-for="req in page.c4p.requirements" :key="req">
                      {{ req }}
                    </li>
                  </ul>
                </div>

                <div v-if="page.c4p.suggestions?.length" class="mb-4">
                  <h3 class="text-lg font-semibold mb-2">
                    Tópicos sugeridos
                  </h3>
                  <ul class="list-disc list-inside space-y-1">
                    <li v-for="sug in page.c4p.suggestions" :key="sug">
                      {{ sug }}
                    </li>
                  </ul>
                </div>

                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mt-6">
                  <p class="text-sm text-ink-muted flex-grow">
                    Período de submissão: {{ formatDateRange(c4p?.startDate ?? undefined, c4p?.endDate ?? undefined) }}
                  </p>
                  <div class="flex gap-4 whitespace-nowrap">
                    <a
                      v-if="c4pHref"
                      :href="c4pHref"
                      target="_blank"
                      rel="noopener"
                      class="inline-flex items-center px-6 py-3 text-lg rounded-lg font-semibold transition-colors duration-200"
                      :class="hasActiveC4P
                        ? 'bg-primary-600 text-white hover:bg-primary-700'
                        : 'border border-primary-600 text-primary-600 hover:bg-primary-50'"
                    >
                      {{ hasActiveC4P ? 'Envie sua proposta' : 'Saiba mais' }}
                      <ArrowRightIcon class="w-5 h-5 ml-2" />
                    </a>
                  </div>
                </div>
              </div>

              <!-- Additional Info -->
              <div class="not-prose">
                <h2 class="text-2xl font-bold mb-4">
                  Informações adicionais
                </h2>
                <dl class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <dt class="text-sm text-ink-muted">
                      Categorias
                    </dt>
                    <dd class="font-medium">
                      {{ categoryLabels.join(', ') }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-sm text-ink-muted">
                      Submetido por
                    </dt>
                    <dd class="font-medium">
                      {{ submitterLabel }}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>

          <!-- Timeline - Right Column -->
          <div class="lg:col-span-1">
            <div class="sticky top-4">
              <h2 class="text-xl font-bold mb-4 text-ink">
                Event Timeline
              </h2>
              <EventTimeline :event="page" />
              <div class="mt-16">
                <h2 class="text-2xl font-bold mb-4">
                  Compartilhe nas redes sociais
                </h2>
                <ShareLinks :title="page.name" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </NuxtLayout>
</template>

<script setup lang="ts">
import { CalendarIcon, MapPinIcon, ArrowRightIcon, GlobeAltIcon, ChatBubbleLeftIcon, CodeBracketIcon } from '@heroicons/vue/24/outline'
import { getCategoryLabel, normalizeCategory } from '#shared/taxonomy'
import {
  formatDateRange,
  formatPrice,
  getTicketStatus,
  isC4pActive,
  sanitizeExternalUrl,
  type TicketStatus,
} from '~/utils/event-time'

definePageMeta({
  layout: 'default',
})

const icons = {
  GlobeAltIcon,
  ChatBubbleLeftIcon,
  CodeBracketIcon,
} as const

const iconFor = (name?: string) => icons[name as keyof typeof icons] ?? GlobeAltIcon

const route = useRoute()

const { data: page } = await useAsyncData(`event:${route.path}`, () =>
  queryCollection('events').path(route.path).first(),
)

if (!page.value) {
  throw createError({
    statusCode: 404,
    message: 'Event not found',
  })
}

const c4p = computed(() => page.value?.c4p ?? null)

const eventLinks = computed(() =>
  (page.value?.links ?? [])
    .map(link => ({ title: link.title, icon: link.icon, href: sanitizeExternalUrl(link.url) }))
    .filter((link): link is { title: string, icon: string | undefined, href: string } => Boolean(link.href)),
)

const ticketsHref = computed(() => sanitizeExternalUrl(page.value?.tickets?.url))
const c4pHref = computed(() => sanitizeExternalUrl(c4p.value?.url))

const locationLabel = computed(() => {
  const parts = [page.value?.city, page.value?.venue].filter(Boolean)
  return parts.length ? parts.join(' - ') : 'Local a definir'
})

const categoryLabels = computed(() =>
  (page.value?.categories ?? [])
    .map(category => normalizeCategory(category))
    .filter((slug): slug is NonNullable<typeof slug> => Boolean(slug))
    .map(slug => getCategoryLabel(slug)),
)

const submitterLabel = computed(() => {
  const submitter = page.value?.submitter
  if (!submitter) return 'Não informado'
  return submitter.github ?? submitter.name ?? 'Não informado'
})

const ticketStatus = computed<TicketStatus>(() =>
  page.value ? getTicketStatus(page.value) : 'none',
)

const TICKET_LABELS: Record<TicketStatus, string> = {
  free: 'Gratuito',
  upcoming: 'Em breve',
  available: 'Disponíveis',
  sold_out: 'Esgotados',
  closed: 'Encerrados',
  tbd: 'A definir',
  none: 'A definir',
}

const ticketLabel = computed(() => TICKET_LABELS[ticketStatus.value])

const ticketBadge = computed(() =>
  ticketStatus.value === 'none' ? '' : `Ingressos: ${ticketLabel.value.toLowerCase()}`,
)

const priceLabel = computed(() => (page.value ? formatPrice(page.value) : 'Consulte o valor'))

const isFreeEvent = computed(() => page.value?.isFree === true || page.value?.price?.from === 0)

const hasActiveC4P = computed(() => isC4pActive(c4p.value))

const hasTickets = computed(() => {
  const status = ticketStatus.value
  return status === 'available' || status === 'sold_out'
})
</script>
