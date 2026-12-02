<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 16 16"
    fill="none"
    shape-rendering="crispEdges"
    focusable="false"
    :role="title ? 'img' : undefined"
    :aria-hidden="title ? undefined : 'true'"
    :aria-label="title || undefined"
    class="shrink-0"
  >
    <title v-if="title">{{ title }}</title>
    <!-- Calendar frame: 2-unit pixel strokes on integer coordinates, so the
         mark stays sharp at 16px and on 2x screens. Draws with currentColor. -->
    <g fill="currentColor">
      <rect x="4" y="0" width="2" height="4" />
      <rect x="10" y="0" width="2" height="4" />
      <rect x="2" y="2" width="12" height="2" />
      <rect x="2" y="4" width="2" height="8" />
      <rect x="12" y="4" width="2" height="8" />
      <rect x="4" y="12" width="8" height="2" />
    </g>
    <!-- Spark: a chunky pixel plus in the accent, the "event happening" pixel. -->
    <g fill="var(--accent, currentColor)">
      <rect x="7" y="5" width="2" height="2" />
      <rect x="5" y="7" width="2" height="2" />
      <rect x="7" y="7" width="2" height="2" />
      <rect x="9" y="7" width="2" height="2" />
      <rect x="7" y="9" width="2" height="2" />
    </g>
  </svg>
</template>

<script setup lang="ts">
interface Props {
  /** Rendered square size in CSS px. 16 = favicon scale, 24 = header. */
  size?: number
  /** Accessible name. Omit when the mark sits next to the wordmark. */
  title?: string
}

withDefaults(defineProps<Props>(), {
  size: 24,
  title: '',
})
</script>
