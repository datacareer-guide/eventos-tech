<template>
  <ClientOnly>
    <button
      type="button"
      class="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border-strong text-ink-muted transition-colors duration-150 hover:text-accent"
      :aria-pressed="isDark"
      :aria-label="isDark ? 'Desativar tema escuro' : 'Ativar tema escuro'"
      @click="toggleColorMode"
    >
      <!-- Sun: 20x20, 2px pixel blocks on integer coordinates. -->
      <svg
        v-if="isDark"
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="currentColor"
        shape-rendering="crispEdges"
        aria-hidden="true"
        focusable="false"
      >
        <rect x="7" y="7" width="6" height="6" />
        <rect x="9" y="3" width="2" height="2" />
        <rect x="9" y="15" width="2" height="2" />
        <rect x="3" y="9" width="2" height="2" />
        <rect x="15" y="9" width="2" height="2" />
        <rect x="4" y="4" width="2" height="2" />
        <rect x="14" y="4" width="2" height="2" />
        <rect x="4" y="14" width="2" height="2" />
        <rect x="14" y="14" width="2" height="2" />
      </svg>
      <!-- Moon: 8x8 pixel crescent scaled to 2px blocks, same grid. -->
      <svg
        v-else
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="currentColor"
        shape-rendering="crispEdges"
        aria-hidden="true"
        focusable="false"
      >
        <rect x="6" y="2" width="8" height="2" />
        <rect x="4" y="4" width="12" height="2" />
        <rect x="2" y="6" width="8" height="2" />
        <rect x="2" y="8" width="6" height="2" />
        <rect x="2" y="10" width="6" height="2" />
        <rect x="2" y="12" width="8" height="2" />
        <rect x="4" y="14" width="12" height="2" />
        <rect x="6" y="16" width="8" height="2" />
      </svg>
    </button>
    <template #fallback>
      <!-- Same box, no interaction, so hydration cannot shift the header. -->
      <span
        class="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border text-ink-muted"
        aria-hidden="true"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="currentColor"
          shape-rendering="crispEdges"
          focusable="false"
        >
          <rect x="6" y="2" width="8" height="2" />
          <rect x="4" y="4" width="12" height="2" />
          <rect x="2" y="6" width="8" height="2" />
          <rect x="2" y="8" width="6" height="2" />
          <rect x="2" y="10" width="6" height="2" />
          <rect x="2" y="12" width="8" height="2" />
          <rect x="4" y="14" width="12" height="2" />
          <rect x="6" y="16" width="8" height="2" />
        </svg>
      </span>
    </template>
  </ClientOnly>
</template>

<script setup lang="ts">
const colorMode = useColorMode()

const isDark = computed(() => colorMode.value === 'dark')

function toggleColorMode(): void {
  colorMode.preference = isDark.value ? 'light' : 'dark'
}
</script>
