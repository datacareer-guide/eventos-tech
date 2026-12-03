<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 16 16"
    :width="size"
    :height="size"
    shape-rendering="crispEdges"
    role="img"
    :aria-label="ariaLabel"
  >
    <rect
      v-if="bgColor !== 'transparent'"
      x="0"
      y="0"
      width="16"
      height="16"
      :fill="bgColor"
    />
    <!-- Pixel E (x=1..7, y=1..12) -->
    <g :fill="primaryColor">
      <rect x="1" y="1" width="2" height="12" />
      <rect x="3" y="1" width="5" height="2" />
      <rect x="3" y="6" width="3" height="2" />
      <rect x="3" y="11" width="5" height="2" />
    </g>
    <!-- Interlocking pixel T (x=7..14, y=4..14) -->
    <g :fill="accentColor">
      <rect x="7" y="4" width="8" height="2" />
      <rect x="10" y="6" width="2" height="9" />
    </g>
  </svg>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number
    primaryColor?: string
    accentColor?: string
    bgColor?: string
    ariaLabel?: string
  }>(),
  {
    size: 32,
    primaryColor: '#111613',
    accentColor: '#0f6b4a',
    bgColor: 'transparent',
    ariaLabel: 'Monograma ET do Eventos Tech em grade 16 por 16',
  },
)
</script>
