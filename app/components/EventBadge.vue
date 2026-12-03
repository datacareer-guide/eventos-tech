<template>
  <span
    class="inline-flex items-center gap-1 rounded-[2px] border px-1.5 py-0.5 font-body text-xs font-semibold leading-4"
    :class="tone.classes"
  >
    <component :is="tone.icon" class="size-4 shrink-0" aria-hidden="true" />
    <span>{{ tone.label }}<template v-if="detail"> até {{ detail }}</template></span>
  </span>
</template>

<script setup lang="ts">
/**
 * One badge for the whole site (DESIGN.md §2): one shape, one size, icon plus
 * text label. Colour never carries the meaning on its own, and the vocabulary
 * is closed, so call sites pass a kind instead of a class list.
 */
import type { Component } from 'vue'
import {
  ArchiveBoxIcon,
  ArrowsRightLeftIcon,
  CheckCircleIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  GlobeAltIcon,
  MapPinIcon,
  MegaphoneIcon,
  TicketIcon,
  XCircleIcon,
} from '@heroicons/vue/16/solid'

type BadgeKind =
  | 'free'
  | 'cfp'
  | 'cfp-closed'
  | 'tickets'
  | 'postponed'
  | 'cancelled'
  | 'past'
  | 'in-person'
  | 'online'
  | 'hybrid'

interface BadgeTone {
  label: string
  icon: Component
  classes: string
}

const TONES: Record<BadgeKind, BadgeTone> = {
  free: {
    label: 'Gratuito',
    icon: CheckCircleIcon,
    classes: 'border-status-success bg-status-success-surface text-status-success',
  },
  cfp: {
    label: 'CFP aberto',
    icon: MegaphoneIcon,
    classes: 'border-status-info bg-status-info-surface text-status-info',
  },
  'cfp-closed': {
    label: 'CFP encerrado',
    icon: ClockIcon,
    classes: 'border-border bg-surface-raised text-ink-muted',
  },
  tickets: {
    label: 'Ingressos à venda',
    icon: TicketIcon,
    classes: 'border-accent bg-surface text-accent',
  },
  postponed: {
    label: 'Adiado',
    icon: ExclamationTriangleIcon,
    classes: 'border-status-warning bg-status-warning-surface text-status-warning',
  },
  cancelled: {
    label: 'Cancelado',
    icon: XCircleIcon,
    classes: 'border-status-error bg-status-error-surface text-status-error',
  },
  past: {
    label: 'Evento passado',
    icon: ArchiveBoxIcon,
    classes: 'border-border bg-surface-raised text-ink-muted',
  },
  'in-person': {
    label: 'Presencial',
    icon: MapPinIcon,
    classes: 'border-border-strong bg-surface text-ink-muted',
  },
  online: {
    label: 'Online',
    icon: GlobeAltIcon,
    classes: 'border-border-strong bg-surface text-ink-muted',
  },
  hybrid: {
    label: 'Híbrido',
    icon: ArrowsRightLeftIcon,
    classes: 'border-border-strong bg-surface text-ink-muted',
  },
}

const props = defineProps<{
  kind: BadgeKind
  /** Overrides the fixed vocabulary label. */
  label?: string
  /**
   * The fact that turns a state into something the reader can act on, appended
   * after the label — today only the CFP deadline (`09/12/2026`). An open call
   * without its closing date asks the reader to go and find out.
   */
  detail?: string | null
}>()

const tone = computed(() => TONES[props.kind] ?? TONES['in-person'])
</script>
