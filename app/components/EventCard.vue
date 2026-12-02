<template>
  <NuxtLink
    :to="event.path"
    class="group flex h-full flex-col overflow-hidden rounded-[3px] border border-border bg-surface transition-colors duration-150 hover:border-accent"
  >
    <img
      v-if="showImage"
      :src="imageSrc ?? undefined"
      :alt="imageAlt"
      width="640"
      height="320"
      loading="lazy"
      decoding="async"
      class="aspect-[2/1] w-full border-b border-border object-cover"
      @error="imageFailed = true"
    >
    <EventPlaceholder
      v-else
      :format="event.format"
      :title="event.name"
      :city="event.city"
    />

    <div class="flex flex-1 flex-col gap-3 p-4">
      <ul v-if="badges.length" class="flex list-none flex-wrap gap-1.5">
        <li v-for="badge in badges" :key="badge">
          <EventBadge :kind="badge" />
        </li>
      </ul>

      <h3 class="font-pixel text-xl font-bold leading-6 break-words text-ink group-hover:text-accent">
        {{ event.name }}
      </h3>

      <div class="flex flex-col gap-1">
        <p class="flex items-center gap-1.5 font-pixel text-base text-ink tabular-nums">
          <CalendarDaysIcon class="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
          <span>{{ dateLabel }}</span>
        </p>
        <p class="flex items-center gap-1.5 font-body text-sm text-ink-muted">
          <MapPinIcon class="size-4 shrink-0" aria-hidden="true" />
          <span class="break-words">{{ locationLabel }}</span>
        </p>
      </div>

      <span class="mt-auto inline-flex items-center gap-1 font-body text-sm font-semibold text-accent">
        Ver evento
        <ArrowRightIcon class="size-4 shrink-0" aria-hidden="true" />
      </span>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
/**
 * Flat editorial card (DESIGN.md §2). The whole card is one link, the banner
 * falls back to the designed placeholder instead of a broken image, and every
 * fact is a prop — the page owns fetching.
 */
import { ArrowRightIcon, CalendarDaysIcon, MapPinIcon } from '@heroicons/vue/16/solid'
import type { EventFormat, TechEvent } from '~/types/event'
import {
  formatDateRange,
  getTicketStatus,
  isC4pActive,
  isEventPast,
} from '~/utils/event-time'

type CardBadge = 'free' | 'cfp' | 'tickets' | 'announced' | 'postponed' | 'cancelled' | 'past' | EventFormat

const props = defineProps<{
  event: TechEvent
}>()

const imageFailed = ref(false)

const imageSrc = computed(() => props.event.image?.src ?? null)
const imageAlt = computed(() => props.event.image?.alt ?? props.event.name)
const showImage = computed(() => Boolean(imageSrc.value) && !imageFailed.value)

const dateLabel = computed(() =>
  formatDateRange(props.event.startDate, props.event.endDate, props.event.timezone ?? undefined),
)

const locationLabel = computed(() => {
  const parts = [props.event.city, props.event.venue].filter(Boolean)
  if (parts.length) return parts.join(' · ')
  if (props.event.format === 'online') return 'Online'
  return 'Local a definir'
})

const badges = computed<CardBadge[]>(() => {
  const event = props.event
  const kinds: CardBadge[] = []

  if (event.status === 'cancelled') kinds.push('cancelled')
  else if (event.status === 'postponed') kinds.push('postponed')

  if (event.format) kinds.push(event.format)

  if (event.isFree === true || event.price?.from === 0) kinds.push('free')
  if (isC4pActive(event.c4p)) kinds.push('cfp')
  if (getTicketStatus(event) === 'available') kinds.push('tickets')
  if (isEventPast(event)) kinds.push('past')

  // Density guard: the card carries at most four badges, most important first.
  return kinds.slice(0, 4)
})
</script>
