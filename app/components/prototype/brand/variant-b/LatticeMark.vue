<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 16 16"
    :width="size"
    :height="size"
    shape-rendering="crispEdges"
    role="img"
    :aria-label="ariaLabel"
    class="lattice-mark"
  >
    <g
      :fill="railColor"
      :opacity="partOpacity('rail-1')"
      class="lattice-part"
    >
      <rect x="3" y="4" width="2" height="4" />
      <rect x="5" y="6" width="4" height="2" />
    </g>

    <g
      :fill="railColor"
      :opacity="partOpacity('rail-2')"
      class="lattice-part"
    >
      <rect x="10" y="9" width="2" height="4" />
    </g>

    <rect
      x="2"
      y="1"
      width="5"
      height="3"
      :fill="nodeColor"
      :opacity="partOpacity('node-1')"
      class="lattice-part"
    />

    <rect
      x="9"
      y="6"
      width="5"
      height="3"
      :fill="activeColor"
      :opacity="partOpacity('node-2')"
      class="lattice-part"
    />

    <rect
      x="5"
      y="11"
      width="5"
      height="3"
      :fill="nodeColor"
      :opacity="partOpacity('node-3')"
      class="lattice-part"
    />
  </svg>
</template>

<script setup lang="ts">
export type LatticePart = 'node-1' | 'rail-1' | 'node-2' | 'rail-2' | 'node-3' | 'grid'

const props = withDefaults(
  defineProps<{
    size?: number
    nodeColor?: string
    railColor?: string
    activeColor?: string
    highlightPart?: LatticePart | null
    ariaLabel?: string
  }>(),
  {
    size: 32,
    nodeColor: '#111317',
    railColor: '#464c57',
    activeColor: '#8a5200',
    highlightPart: null,
    ariaLabel: 'Símbolo grade de três nós do Eventos Tech',
  },
)

function partOpacity(part: Exclude<LatticePart, 'grid'>): number {
  if (!props.highlightPart || props.highlightPart === 'grid') return 1
  return props.highlightPart === part ? 1 : 0.28
}
</script>

<style scoped>
.lattice-mark {
  display: block;
  flex-shrink: 0;
}

.lattice-part {
  transition: opacity 160ms ease-out, fill 160ms ease-out;
}
</style>
