<template>
  <div
    :class="[
      'rounded-lg shadow-lg overflow-hidden transition-all duration-200 relative hover:ring-2 hover:ring-primary-500',
      isPastEvent ? 'opacity-60 bg-surface-raised' : 'bg-surface hover:shadow-xl',
    ]"
  >
    <NuxtLink :to="event.path" class="block h-full">
      <img v-if="imageUrl" :src="imageUrl" :alt="event.name" class="w-full h-48 object-cover">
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
          <span>{{ event.city }} - {{ event.location }}</span>
        </div>
        <div class="mt-2 flex gap-2">
          <span v-if="isPastEvent" class="px-2 py-1 bg-surface-raised text-ink-muted rounded-full text-xs">
            Evento passado
          </span>
          <span v-if="event.isFree" class="px-2 py-1 bg-status-success-surface text-status-success rounded-full text-xs">
            Gratuito
          </span>
          <span v-if="hasActiveC4P" class="px-2 py-1 bg-status-info-surface text-status-info rounded-full text-xs">
            CFP Aberto
          </span>
          <span v-if="hasAvailableTickets" class="px-2 py-1 bg-primary-100 text-primary-700 rounded-full text-xs">
            Ingressos disponíveis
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
import { formatDateRange, isDateRangeActive } from '~/utils/date'

const props = defineProps<{
  event: TechEvent
}>()

const imageUrl = computed(() => {
  const imagePath = props.event.image
  if (!imagePath) return undefined
  if (imagePath.startsWith('http')) return imagePath
  return imagePath.startsWith('/') ? imagePath : `/images/${imagePath}`
})

const hasActiveC4P = computed(() =>
  isDateRangeActive(props.event.c4p?.startDate, props.event.c4p?.endDate),
)

const hasAvailableTickets = computed(() => props.event.tickets?.available ?? false)

const isPastEvent = computed(() => {
  const endDate = new Date(props.event.endDate)
  if (Number.isNaN(endDate.getTime())) return false
  return endDate < new Date()
})
</script>
