<template>
  <li class="timeline-item">
    <span class="timeline-marker" :data-active="active ? 'true' : 'false'" aria-hidden="true" />
    <div class="flex flex-col gap-1">
      <time :datetime="date ?? undefined" class="font-pixel text-base text-ink tabular-nums">
        {{ dateLabel }}
      </time>
      <h3 class="font-pixel text-base font-bold leading-5 break-words text-ink">
        {{ title }}
      </h3>
      <div v-if="$slots.description" class="font-body text-sm text-ink-muted">
        <slot name="description" />
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
/**
 * One timeline entry. The marker is a pixel square, not a dot: it inherits the
 * accent when the window is live and the neutral border otherwise, so state is
 * never carried by colour alone (the entry text says what it is).
 *
 * Positioning contract: the parent <ol> pads 24 px and draws the rail at 3 px.
 */
import { formatDateRange } from '~/utils/event-time'

const props = withDefaults(
  defineProps<{
    date?: string | null
    endDate?: string | null
    title: string
    active?: boolean
  }>(),
  {
    date: null,
    endDate: null,
    active: false,
  },
)

const dateLabel = computed(() => formatDateRange(props.date, props.endDate))
</script>
