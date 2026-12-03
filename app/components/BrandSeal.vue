<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    class="brand-seal"
    viewBox="0 0 16 16"
    :width="size"
    :height="size"
    shape-rendering="crispEdges"
    :role="decorative ? undefined : 'img'"
    :aria-label="decorative ? undefined : label"
    :aria-hidden="decorative ? 'true' : undefined"
    :focusable="decorative ? 'false' : undefined"
  >
    <!-- Pixel E, x=1..7, y=1..12. -->
    <g class="brand-seal__primary">
      <rect x="1" y="1" width="2" height="12" />
      <rect x="3" y="1" width="5" height="2" />
      <rect x="3" y="6" width="3" height="2" />
      <rect x="3" y="11" width="5" height="2" />
    </g>
    <!-- Interlocking pixel T, x=7..14, y=4..14. -->
    <g class="brand-seal__accent">
      <rect x="7" y="4" width="8" height="2" />
      <rect x="10" y="6" width="2" height="9" />
    </g>
  </svg>
</template>

<script setup lang="ts">
/**
 * The ET seal: a 16×16 pixel grid, primary = ink, accent = accent, no outline
 * and no monochrome variant. Approved sizes are 16 (favicon), 24 (header, next
 * to the wordmark), 32 (card), 64 (avatar) and 256 (badge); anything else
 * enlarges cells that were not drawn for it.
 *
 * Colours come from tokens, so the seal never needs a polarity prop: inside a
 * `.dark` subtree it takes the dark ink and the dark accent.
 */
withDefaults(
  defineProps<{
    size?: number
    /** True when the wordmark already carries the name: the seal is then purely visual. */
    decorative?: boolean
    /** Accessible name, used only when the seal is not decorative. */
    label?: string
  }>(),
  {
    size: 32,
    decorative: false,
    label: 'Selo ET do Eventos Tech',
  },
)
</script>

<style scoped>
.brand-seal {
  display: block;
  flex-shrink: 0;
}

.brand-seal__primary {
  fill: var(--ink);
}

.brand-seal__accent {
  fill: var(--accent);
}
</style>
