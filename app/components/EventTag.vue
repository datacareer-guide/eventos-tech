<template>
  <span
    class="inline-flex items-center rounded-[2px] border border-border bg-surface-raised px-1.5 py-0.5 font-body text-xs leading-4 text-ink-muted"
  >
    {{ label }}
  </span>
</template>

<script setup lang="ts">
/**
 * Category tag (DESIGN.md §2). Muted on purpose: it classifies an event for a
 * later filter, it is not a status. Statuses keep the stronger EventBadge
 * treatment, so a row of tags never competes with "CFP aberto".
 */
defineProps<{
  label: string
}>()
</script>
