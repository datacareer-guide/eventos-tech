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
    <!-- Capsule of the microphone, x=6..10, y=1..8. -->
    <g class="brand-seal__primary">
      <rect x="6" y="1" width="4" height="7" />
      <!-- U-shaped cradle, then the stem and the T base. -->
      <rect x="4" y="6" width="1" height="4" />
      <rect x="11" y="6" width="1" height="4" />
      <rect x="5" y="10" width="6" height="1" />
      <rect x="7" y="11" width="2" height="2" />
      <rect x="5" y="13" width="6" height="2" />
    </g>
    <!-- The on-air signal: two pixels of accent inside the capsule. -->
    <g class="brand-seal__accent">
      <rect x="7" y="3" width="2" height="2" />
    </g>
  </svg>
</template>

<script setup lang="ts">
/**
 * The seal: the on-air microphone on a 16×16 pixel grid, primary = ink,
 * accent = the signal light, no outline and no monochrome variant. Approved
 * sizes are 16 (favicon), 24 (header, next to the wordmark), 32 (card), 64
 * (avatar) and 256 (stage badge); anything else enlarges cells that were not
 * drawn for it.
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
    label: 'Selo do palco.dev',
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
