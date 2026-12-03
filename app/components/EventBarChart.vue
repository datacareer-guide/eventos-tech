<template>
  <figure class="flex flex-col gap-3">
    <figcaption class="font-body text-sm text-ink-muted">
      {{ caption }}
    </figcaption>

    <ul class="flex list-none items-end gap-1 sm:gap-2" :style="{ height: `${height}px` }">
      <li
        v-for="row in rows"
        :key="row.label"
        class="flex h-full min-w-0 flex-1 flex-col justify-end gap-1"
      >
        <span class="font-body text-xs tabular-nums text-ink-muted">{{ row.count }}</span>
        <div
          class="w-full rounded-[1px] bg-accent/80"
          aria-hidden="true"
          :style="{ height: `${barHeight(row.count)}px` }"
        />
        <span class="truncate font-body text-xs tabular-nums text-ink">{{ row.label }}</span>
      </li>
    </ul>
  </figure>
</template>

<script setup lang="ts">
/**
 * Events per period, as bars.
 *
 * The numbers are text, not only height: a screen reader reads "2024, 291" and
 * the bar carries no information of its own, so it is decorative. Heights are
 * proportional to the largest count in the series, with a floor so a period with
 * one event still shows a mark instead of nothing.
 */
const props = withDefaults(defineProps<{
  rows: { label: string, count: number }[]
  caption: string
  height?: number
}>(), { height: 160 })

const max = computed(() => Math.max(1, ...props.rows.map(row => row.count)))

function barHeight(count: number): number {
  if (count <= 0) return 2
  // 4px keeps a single event visible; the rest scales up to the plot height.
  return Math.max(4, Math.round((count / max.value) * (props.height - 44)))
}
</script>
