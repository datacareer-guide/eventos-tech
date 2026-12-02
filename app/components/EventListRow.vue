<template>
  <NuxtLink
    :to="event.path"
    class="group grid min-h-11 grid-cols-1 items-center gap-x-4 gap-y-1 border-b border-border px-2 py-2 transition-colors duration-150 hover:bg-surface-raised sm:grid-cols-[9rem_minmax(0,1fr)_auto]"
  >
    <time :datetime="startDate" class="font-pixel text-base text-ink tabular-nums">
      {{ dateLabel }}
    </time>

    <span class="min-w-0">
      <span class="block font-pixel text-lg font-bold leading-6 break-words text-ink group-hover:text-accent">
        {{ event.name }}
      </span>
      <span class="block font-body text-sm text-ink-muted">
        {{ metaLabel }}
      </span>
    </span>

    <span class="flex flex-wrap gap-1.5 sm:justify-end">
      <EventBadge v-for="badge in badges" :key="badge" :kind="badge" />
    </span>
  </NuxtLink>
</template>

<script setup lang="ts">
/**
 * Dense list row (DESIGN.md §2): date block, title, city plus venue, status
 * badge. The row itself is the link target and keeps a 44 px minimum height.
 */
import type { EventFormat, TechEvent } from '~/types/event'
import {
  formatDateRange,
  getTicketStatus,
  isC4pActive,
  isEventPast,
} from '~/utils/event-time'

type RowBadge = 'free' | 'cfp' | 'tickets' | 'announced' | 'postponed' | 'cancelled' | 'past' | EventFormat

const props = defineProps<{
  event: TechEvent
}>()

const FORMAT_LABELS: Record<EventFormat, string> = {
  'in-person': 'Presencial',
  online: 'Online',
  hybrid: 'Híbrido',
}

const startDate = computed(() => props.event.startDate ?? undefined)

const dateLabel = computed(() =>
  formatDateRange(props.event.startDate, props.event.endDate, props.event.timezone ?? undefined),
)

const metaLabel = computed(() => {
  const event = props.event
  const format = FORMAT_LABELS[event.format]
  const place = [event.city, event.venue].filter(Boolean)

  if (!place.length) {
    return format === 'Online' ? format : `Local a definir · ${format}`
  }
  return [...place, format].join(' · ')
})

const badges = computed<RowBadge[]>(() => {
  const event = props.event
  const kinds: RowBadge[] = []

  if (event.status === 'cancelled') kinds.push('cancelled')
  else if (event.status === 'postponed') kinds.push('postponed')
  else if (event.status === 'announced' || event.status === 'tbd') kinds.push('announced')

  if (isEventPast(event)) kinds.push('past')
  if (event.isFree === true || event.price?.from === 0) kinds.push('free')
  if (isC4pActive(event.c4p)) kinds.push('cfp')
  if (getTicketStatus(event) === 'available') kinds.push('tickets')

  return kinds.slice(0, 3)
})
</script>
