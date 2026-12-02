<template>
  <section
    aria-labelledby="event-location-heading"
    class="flex flex-col gap-3 rounded-[3px] border border-border bg-surface-raised p-4"
  >
    <h2 id="event-location-heading" class="font-pixel text-lg font-bold text-ink">
      Local
    </h2>

    <div class="flex flex-col gap-1">
      <p class="font-pixel text-base leading-5 break-words text-ink">
        {{ headline }}
      </p>
      <p v-if="addressLine" class="font-body text-sm text-ink-muted">
        {{ addressLine }}
      </p>
      <p class="font-body text-sm text-ink-muted">
        {{ formatLabel }}
      </p>
    </div>

    <a
      v-if="mapsHref"
      :href="mapsHref"
      target="_blank"
      rel="noopener noreferrer"
      class="inline-flex min-h-11 items-center font-body text-sm font-semibold text-accent transition-colors duration-150 hover:text-accent-strong sm:min-h-10"
    >
      Ver no mapa
      <span class="sr-only"> (abre em nova aba)</span>
    </a>
    <!-- A map embed lands here once the schema carries coordinates or a place
         id. Until then the link opens the map with venue, city and state. -->
  </section>
</template>

<script setup lang="ts">
/**
 * Location block for the event page: venue, city and state, plus a map link
 * built from the same fields. No embed yet, and no pin when the event is
 * online or still has no place.
 */
import type { EventFormat, TechEvent } from '~/types/event'

const props = defineProps<{
  event: TechEvent
}>()

const FORMAT_LABELS: Record<EventFormat, string> = {
  'in-person': 'Presencial',
  online: 'Online',
  hybrid: 'Híbrido',
}

const headline = computed(() => {
  if (props.event.venue) return props.event.venue
  if (props.event.city) return props.event.city
  if (props.event.format === 'online') return 'Evento online'
  return 'Local a definir'
})

const addressLine = computed(() =>
  [props.event.city, props.event.state].filter(Boolean).join(' · '),
)

const formatLabel = computed(() =>
  props.event.format ? FORMAT_LABELS[props.event.format] : 'Formato a definir',
)

const mapsHref = computed(() => {
  if (props.event.format === 'online') return null

  const place = [props.event.venue, props.event.city, props.event.state, props.event.country]
    .filter(Boolean)
    .join(', ')
  if (!place) return null

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`
})
</script>
