<template>
  <span
    class="inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-body text-xs leading-4"
    :class="tone === 'accent'
      ? 'border-accent bg-accent font-semibold whitespace-nowrap text-surface'
      : 'border-border bg-surface-raised text-ink-muted'"
  >
    {{ label }}
  </span>
</template>

<script setup lang="ts">
/**
 * Event tag (DESIGN.md §2), in two tones.
 *
 * Muted is the classification tone: a category classifies an event for a later
 * filter, it is not a status, so it never competes with the facts.
 *
 * Accent is the action tone, reserved for the one fact the reader can act on:
 * the open CFP with its deadline. It stays on one line, because a deadline that
 * wraps reads as two tags in the card's narrow column.
 */
withDefaults(
  defineProps<{
    label: string
    tone?: 'muted' | 'accent'
  }>(),
  {
    tone: 'muted',
  },
)
</script>
