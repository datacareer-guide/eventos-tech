<template>
  <div class="relative py-8 top-8">
    <div class="absolute left-1/2 h-full w-0.5 bg-border" />
    <div class="relative space-y-8">
      <TimelineItem
        v-if="event.c4p"
        :date="event.c4p.startDate"
        :end-date="event.c4p.endDate"
        title="Call for Papers"
        :active="isDateRangeActive(event.c4p.startDate, event.c4p.endDate)"
      >
        <template v-if="c4pHref" #description>
          <a :href="c4pHref" target="_blank" rel="noopener" class="text-accent hover:text-accent-strong underline">
            Envie sua proposta →
          </a>
        </template>
      </TimelineItem>

      <TimelineItem
        v-if="event.tickets"
        :date="event.tickets.startDate"
        :end-date="event.tickets.endDate"
        title="Ticket Sales"
        :active="isDateRangeActive(event.tickets.startDate, event.tickets.endDate)"
      >
        <template #description>
          <p class="mb-2">
            {{ formatPrice(event.tickets.price) }}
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
        :active="isDateRangeActive(event.startDate, event.endDate)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { TechEvent } from '~/types/event'
import { isDateRangeActive } from '~/utils/date'
import { httpUrl } from '~/utils/link'

const props = defineProps<{
  event: TechEvent
}>()

const c4pHref = computed(() => httpUrl(props.event.c4p?.link))
const ticketsHref = computed(() => httpUrl(props.event.tickets?.link))

function formatPrice(price?: string | number) {
  if (price === undefined || price === null || price === '') return 'Consulte o valor'
  if (price === 0) return 'Evento gratuito'
  return `Valor: ${price}`
}
</script>
