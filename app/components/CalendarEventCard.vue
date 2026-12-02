<template>
  <NuxtLink
    :to="event.path"
    class="group flex items-center gap-2 rounded-[2px] border border-border bg-surface px-2 py-1.5 transition-colors duration-150 hover:border-accent"
    :class="compact ? 'min-h-6 gap-1 px-1 py-0' : undefined"
  >
    <img
      v-if="thumb"
      ref="imgEl"
      :src="thumb"
      alt=""
      width="32"
      height="32"
      loading="lazy"
      decoding="async"
      :class="compact ? 'size-5' : 'size-8'"
      class="shrink-0 rounded-[2px] border border-border object-cover"
      @error="thumbFailed = true"
    >
    <span
      v-else
      class="flex shrink-0 items-center justify-center rounded-[2px] text-ink-muted"
      :class="compact ? 'size-5 bg-transparent' : 'size-8 border border-border-strong bg-surface-raised'"
      aria-hidden="true"
    >
      <component :is="formatIcon" :class="compact ? 'size-3.5' : 'size-4'" />
    </span>

    <span class="flex min-w-0 flex-col">
      <span
        class="truncate font-bold leading-5 text-ink group-hover:text-accent"
        :class="compact ? 'font-body text-xs leading-4' : 'font-pixel text-sm'"
      >
        {{ event.name }}
      </span>
      <span v-if="!compact" class="flex items-center gap-1.5 font-body text-xs text-ink-muted">
        <span class="tabular-nums">{{ timeLabel }}</span>
        <span v-if="event.isFree === true || event.price?.from === 0" class="text-status-success" :title="'Gratuito'">
          <CheckCircleIcon class="size-3.5" aria-hidden="true" /><span class="sr-only">Gratuito</span>
        </span>
        <span v-if="cfpOpen" class="text-status-info" :title="'CFP aberto'">
          <MegaphoneIcon class="size-3.5" aria-hidden="true" /><span class="sr-only">CFP aberto</span>
        </span>
        <span v-if="event.format === 'online'" class="text-ink-muted" :title="'Online'">
          <GlobeAltIcon class="size-3.5" aria-hidden="true" /><span class="sr-only">Online</span>
        </span>
        <span v-else-if="event.format === 'hybrid'" class="text-ink-muted" :title="'Híbrido'">
          <ArrowsRightLeftIcon class="size-3.5" aria-hidden="true" /><span class="sr-only">Híbrido</span>
        </span>
      </span>
    </span>
  </NuxtLink>
</template>

<script setup lang="ts">
/**
 * The calendar's own card: smaller than the listing card, and carrying the
 * signal a month cell cannot show in words — a thumbnail when the organiser has
 * one, the format icon when it does not, and the three states a reader filters
 * by (free, CFP open, online/hybrid) as icons with a screen-reader label.
 */
import {
  ArrowsRightLeftIcon,
  CheckCircleIcon,
  GlobeAltIcon,
  MapPinIcon,
  MegaphoneIcon,
} from '@heroicons/vue/16/solid'
import type { Component } from 'vue'
import type { EventFormat, TechEvent } from '~/types/event'
import { isC4pActive } from '~/utils/event-time'

const props = withDefaults(defineProps<{
  event: TechEvent
  /** Month cells are 150 px wide: the card shrinks to an icon and a line. */
  compact?: boolean
}>(), { compact: false })

const thumbFailed = ref(false)
const imgEl = ref<HTMLImageElement | null>(null)

onMounted(() => {
  const el = imgEl.value
  if (el?.complete && el.naturalWidth === 0) thumbFailed.value = true
})

const thumb = computed(() => {
  if (thumbFailed.value) return null
  return props.event.image?.src ?? null
})

const FORMAT_ICONS: Record<EventFormat, Component> = {
  'in-person': MapPinIcon,
  online: GlobeAltIcon,
  hybrid: ArrowsRightLeftIcon,
}

const formatIcon = computed<Component>(() =>
  props.event.format ? FORMAT_ICONS[props.event.format] : MapPinIcon,
)

const cfpOpen = computed(() => isC4pActive(props.event.c4p))

const timeLabel = computed(() => {
  const start = props.event.startDate
  if (!start) return 'Data a definir'
  if (start.length === 10 || props.event.allDay) return 'dia inteiro'

  const parsed = new Date(start)
  if (Number.isNaN(parsed.getTime())) return 'dia inteiro'
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: props.event.timezone ?? 'America/Sao_Paulo',
  }).format(parsed)
})
</script>
