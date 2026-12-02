<template>
  <div
    :class="[
      'rounded-lg shadow-lg overflow-hidden transition-all duration-200 relative hover:ring-2 hover:ring-primary-500',
      isPastEvent ? 'opacity-60 bg-surface-raised' : 'bg-surface hover:shadow-xl',
    ]"
  >
    <NuxtLink :to="event.path" class="block h-full">
      <img v-if="imageSrc" :src="imageSrc" :alt="imageAlt" class="w-full h-48 object-cover">
      <div class="p-4 pb-16">
        <h3 class="text-3xl font-bold text-text-primary-light dark:text-text-primary-dark">
          {{ event.name }}
        </h3>
        <div class="flex items-center gap-2 text-text-primary-light dark:text-text-primary-dark">
          <CalendarIcon class="w-5 h-5" />
          <span>{{ formatDateRange(event.startDate, event.endDate) }}</span>
        </div>

        <div class="flex items-center gap-2 text-text-primary-light dark:text-text-primary-dark">
          <MapPinIcon class="w-5 h-5" />
          <span>{{ locationLabel }}</span>
        </div>
        <div class="mt-2 flex gap-2">
          <span v-if="isPastEvent" class="px-2 py-1 bg-surface-raised text-ink-muted rounded-full text-xs">
            Evento passado
          </span>
          <span v-if="event.isFree" class="px-2 py-1 bg-status-success-surface text-status-success rounded-full text-xs">
            Gratuito
          </span>
          <span v-if="hasActiveC4P" class="px-2 py-1 bg-status-info-surface text-status-info rounded-full text-xs">
            CFP aberto
          </span>
          <span v-if="ticketLabel" class="px-2 py-1 bg-primary-100 text-primary-700 rounded-full text-xs">
            {{ ticketLabel }}
          </span>
        </div>
        <div class="absolute bottom-4 right-4 text-accent hover:underline text-lg">
          Ver detalhes →
        </div>
      </div>
    </NuxtLink>
  </div>
</template>

<script setup lang="ts">
import { CalendarIcon, MapPinIcon } from '@heroicons/vue/24/outline'
import type { TechEvent } from '~/types/event'
import {
  formatDateRange,
  getTicketStatus,
  isC4pActive,
  isEventPast,
  type TicketStatus,
} from '~/utils/event-time'

const props = defineProps<{
  event: TechEvent
}>()

const imageSrc = computed(() => props.event.image?.src ?? undefined)
const imageAlt = computed(() => props.event.image?.alt ?? props.event.name)

const locationLabel = computed(() => {
  const parts = [props.event.city, props.event.venue].filter(Boolean)
  return parts.length ? parts.join(' - ') : 'Local a definir'
})

const hasActiveC4P = computed(() => isC4pActive(props.event.c4p))

const TICKET_LABELS: Record<TicketStatus, string> = {
  free: '',
  upcoming: 'Ingressos em breve',
  available: 'Ingressos à venda',
  sold_out: 'Ingressos esgotados',
  closed: 'Ingressos encerrados',
  tbd: 'Ingressos a definir',
  none: '',
}

const ticketLabel = computed(() => TICKET_LABELS[getTicketStatus(props.event)])

const isPastEvent = computed(() => isEventPast(props.event))
</script>
