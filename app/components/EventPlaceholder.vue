<template>
  <div class="placeholder flex aspect-[2/1] w-full flex-col items-center justify-center gap-1 border-b border-border px-4 py-6 text-center">
    <component :is="formatIcon" class="size-5 text-ink-muted" aria-hidden="true" />
    <p class="font-body text-xs font-semibold tracking-wider text-ink-muted uppercase">
      {{ formatLabel }}
    </p>
    <p v-if="title" class="line-clamp-2 font-body text-sm font-semibold leading-5 text-ink">
      {{ title }}
    </p>
    <p v-if="city" class="font-body text-xs text-ink-muted">
      {{ city }}
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * Designed missing banner (DESIGN.md §2): a pixel-dot field per event format
 * instead of a broken <img> or a decorative gradient. Purely presentational;
 * the card decides when to show it.
 */
import type { Component } from 'vue'
import { ArrowsRightLeftIcon, GlobeAltIcon, MapPinIcon } from '@heroicons/vue/16/solid'
import type { EventFormat } from '~/types/event'

const props = defineProps<{
  format?: EventFormat | null
  title?: string | null
  city?: string | null
}>()

const FORMATS: Record<EventFormat, { label: string, icon: Component }> = {
  'in-person': { label: 'Presencial', icon: MapPinIcon },
  online: { label: 'Online', icon: GlobeAltIcon },
  hybrid: { label: 'Híbrido', icon: ArrowsRightLeftIcon },
}

const format = computed(() => (props.format ? FORMATS[props.format] : undefined))
const formatLabel = computed(() => format.value?.label ?? 'Evento')
const formatIcon = computed<Component>(() => format.value?.icon ?? MapPinIcon)
</script>

<style scoped>
/* Pixel-dot field: one 1 px dot per 16 px cell, drawn from the border token so
   it inherits both light and dark values. */
.placeholder {
  background-color: var(--surface-raised);
  background-image: radial-gradient(var(--border) 1px, transparent 1px);
  background-position: center;
  background-size: 16px 16px;
}
</style>
