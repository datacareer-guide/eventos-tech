<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 16 16"
    :width="size"
    :height="size"
    shape-rendering="crispEdges"
    :role="decorative ? undefined : 'img'"
    :aria-label="decorative ? undefined : label"
    :aria-hidden="decorative ? 'true' : undefined"
  >
    <!-- Lanyard clip and top badge collar with open strap slot (x=6..9, y=3) -->
    <g :fill="frameColor">
      <rect x="6" y="0" width="4" height="1" />
      <rect x="7" y="1" width="2" height="1" />
      <rect x="2" y="2" width="12" height="1" />
      <rect x="2" y="3" width="4" height="1" />
      <rect x="10" y="3" width="4" height="1" />
      <rect x="2" y="4" width="12" height="1" />

      <!-- Left outer badge frame -->
      <rect x="2" y="5" width="2" height="9" />

      <!-- Right outer badge frame with ticket perforation notch (y=8..10) -->
      <rect x="12" y="5" width="2" height="3" />
      <rect x="11" y="8" width="1" height="3" />
      <rect x="12" y="11" width="2" height="3" />

      <!-- Bottom outer badge frame -->
      <rect x="2" y="14" width="12" height="2" />
    </g>

    <!-- Internal solid crimson beacon block -->
    <rect x="5" y="6" width="5" height="7" :fill="beaconColor" />
  </svg>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number
    frameColor?: string
    beaconColor?: string
    label?: string
    decorative?: boolean
  }>(),
  {
    size: 32,
    frameColor: '#111113',
    beaconColor: '#b81d38',
    label: 'Emblema crachá Eventos Tech',
    decorative: false,
  },
)
</script>
