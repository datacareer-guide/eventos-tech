<template>
  <!-- Retired 16x16 pixel calendar mark from public/img/logo-mark.svg for side-by-side comparison. -->
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 16 16"
    :width="size"
    :height="size"
    shape-rendering="crispEdges"
    role="img"
    aria-label="Marca antiga do Eventos Tech (calendário 16 por 16)"
  >
    <g :fill="frameColor">
      <rect x="4" y="0" width="2" height="4" />
      <rect x="10" y="0" width="2" height="4" />
      <rect x="2" y="2" width="12" height="2" />
      <rect x="2" y="4" width="2" height="8" />
      <rect x="12" y="4" width="2" height="8" />
      <rect x="4" y="12" width="8" height="2" />
    </g>
    <g :fill="sparkColor">
      <rect x="7" y="5" width="2" height="2" />
      <rect x="5" y="7" width="2" height="2" />
      <rect x="7" y="7" width="2" height="2" />
      <rect x="9" y="7" width="2" height="2" />
      <rect x="7" y="9" width="2" height="2" />
    </g>
  </svg>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number
    frameColor?: string
    sparkColor?: string
  }>(),
  {
    size: 48,
    frameColor: '#111827',
    sparkColor: '#0369a1',
  },
)
</script>
