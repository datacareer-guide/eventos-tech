<template>
  <span
    class="inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-body text-xs font-semibold leading-4"
    :class="tone.classes"
  >
    {{ label ?? tone.label }}
  </span>
</template>

<script setup lang="ts">
/**
 * One badge for the whole site (DESIGN.md §2): one shape, one size, a text
 * label. Colour never carries the meaning on its own, and the vocabulary is
 * closed, so call sites pass a kind instead of a class list. No icons here:
 * a row of four badges would put four more glyphs next to a card title.
 */
interface BadgeTone {
  label: string
  classes: string
}

type BadgeKind =
  | 'free'
  | 'cfp'
  | 'tickets'
  | 'announced'
  | 'postponed'
  | 'cancelled'
  | 'past'
  | 'in-person'
  | 'online'
  | 'hybrid'

const TONES: Record<BadgeKind, BadgeTone> = {
  free: {
    label: 'Gratuito',
    classes: 'border-status-success bg-status-success-surface text-status-success',
  },
  cfp: {
    label: 'CFP aberto',
    classes: 'border-status-info bg-status-info-surface text-status-info',
  },
  tickets: {
    label: 'Ingressos à venda',
    classes: 'border-accent bg-surface text-accent',
  },
  announced: {
    label: 'Anunciado',
    classes: 'border-border-strong bg-surface-raised text-ink-muted',
  },
  postponed: {
    label: 'Adiado',
    classes: 'border-status-warning bg-status-warning-surface text-status-warning',
  },
  cancelled: {
    label: 'Cancelado',
    classes: 'border-status-error bg-status-error-surface text-status-error',
  },
  past: {
    label: 'Evento passado',
    classes: 'border-border bg-surface-raised text-ink-muted',
  },
  'in-person': {
    label: 'Presencial',
    classes: 'border-border-strong bg-surface text-ink-muted',
  },
  online: {
    label: 'Online',
    classes: 'border-border-strong bg-surface text-ink-muted',
  },
  hybrid: {
    label: 'Híbrido',
    classes: 'border-border-strong bg-surface text-ink-muted',
  },
}

const props = defineProps<{
  kind: BadgeKind
  /** Overrides the fixed vocabulary label. */
  label?: string
}>()

const tone = computed(() => TONES[props.kind] ?? TONES.announced)
</script>
