<template>
  <div class="relative py-8 top-8">
    <div class="absolute left-1/2 h-full w-0.5 bg-border" />
    <div class="relative space-y-8">
      <TimelineItem
        v-if="event.c4p"
        :date="event.c4p.startDate"
        :end-date="event.c4p.endDate"
        title="Call for Papers"
        :active="c4pActive"
      >
        <template v-if="c4pHref" #description>
          <a :href="c4pHref" target="_blank" rel="noopener" class="text-accent hover:text-accent-strong underline">
            Envie sua proposta →
          </a>
        </template>
      </TimelineItem>

      <TimelineItem
        v-if="event.tickets || event.price"
        :date="event.tickets?.startDate"
        :end-date="event.tickets?.endDate"
        title="Ingressos"
        :active="ticketsActive"
      >
        <template #description>
          <p class="mb-2">
            {{ priceLabel }}
          </p>
          <a
            v-if="ticketsHref"
            :href="ticketsHref"
            target="_blank"
            rel="noopener"
            class="text-accent hover:text-accent-strong underline"
          >
            Ingressos →
          </a>
        </template>
      </TimelineItem>

      <TimelineItem
        :date="event.startDate"
        :end-date="event.endDate"
        :title="event.name"
        :active="isEventOngoing(props.event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { TechEvent } from '~/types/event'
import {
  formatPrice,
  getTicketStatus,
  isC4pActive,
  isEventOngoing,
  sanitizeExternalUrl,
} from '~/utils/event-time'

const props = defineProps<{
  event: TechEvent
}>()

const c4pHref = computed(() => sanitizeExternalUrl(props.event.c4p?.url))
const ticketsHref = computed(() => sanitizeExternalUrl(props.event.tickets?.url))

const c4pActive = computed(() => isC4pActive(props.event.c4p))
const ticketsActive = computed(() => {
  const status = getTicketStatus(props.event)
  return status === 'available' || status === 'sold_out'
})

const priceLabel = computed(() => formatPrice(props.event))
</script>
