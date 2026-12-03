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

    <span class="flex flex-wrap items-center gap-1.5 sm:justify-end">
      <EventTag v-if="cfpTag" :label="cfpTag" tone="accent" />
      <EventBadge
        v-for="badge in badges"
        :key="badge"
        :kind="badge"
      />
    </span>
  </NuxtLink>
</template>

<script setup lang="ts">
/**
 * Dense list row (DESIGN.md §2): date block, title, city plus venue, status
 * badge. The row itself is the link target and keeps a 44 px minimum height.
 *
 * The CFP is the same accent tag the card carries, not a badge: it is the one
 * fact a reader can act on, and it keeps its wording and its deadline here too.
 */
import type { EventFormat, TechEvent } from '~/types/event'
import {
  formatDateRange,
  getTicketStatus,
  isC4pActive,
  isEventPast,
  formatNumericDate,
} from '~/utils/event-time'

type RowBadge = 'free' | 'tickets' | 'postponed' | 'cancelled' | 'past' | EventFormat

const props = defineProps<{
  event: TechEvent
}>()

const startDate = computed(() => props.event.startDate ?? undefined)

const dateLabel = computed(() =>
  formatDateRange(props.event.startDate, props.event.endDate, props.event.timezone ?? undefined),
)

/** City and state only: the venue belongs to the event page, and the format
 * is a badge, so the row says it once. */
const metaLabel = computed(() => {
  const event = props.event
  const place = [event.city, event.state].filter(Boolean).join(', ')

  if (place) return place
  return event.format === 'online' ? 'Online' : 'Local a definir'
})

/** The tag says what the reader can do and until when; an open call without a
 * closing date still names the action. */
const cfpTag = computed(() => {
  const c4p = props.event.c4p
  if (!c4p || !isC4pActive(c4p)) return null
  const deadline = c4p.endDate
    ? formatNumericDate(c4p.endDate, props.event.timezone ?? undefined)
    : ''
  return deadline ? `CFP aberto até ${deadline}` : 'CFP aberto'
})

const badges = computed<RowBadge[]>(() => {
  const event = props.event
  const kinds: RowBadge[] = []

  if (event.status === 'cancelled') kinds.push('cancelled')
  else if (event.status === 'postponed') kinds.push('postponed')

  if (event.format) kinds.push(event.format)
  if (isEventPast(event)) kinds.push('past')
  if (event.isFree === true || event.price?.from === 0) kinds.push('free')
  if (getTicketStatus(event) === 'available') kinds.push('tickets')

  return kinds.slice(0, 4)
})
</script>
