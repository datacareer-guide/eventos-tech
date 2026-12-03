<template>
  <svg
    :viewBox="`0 0 ${grid} ${grid}`"
    :width="size"
    :height="size"
    :aria-hidden="decorative ? true : undefined"
    :role="decorative ? undefined : 'img'"
    :aria-label="decorative ? undefined : label"
    shape-rendering="crispEdges"
    class="shrink-0"
  >
    <rect v-for="(rect, index) in rects" :key="index" v-bind="rect" fill="currentColor" />
  </svg>
</template>

<script setup lang="ts">
/**
 * The brand icon kit: eight icons drawn on the 16 and 20 grids, as rectangles.
 *
 * Each icon ships in both sizes because the kit draws them twice instead of
 * scaling: a 1px stem at 16 does not survive being scaled to 20. The component
 * picks the matching size and falls back to the nearest one, so a caller never
 * gets a blurry icon.
 */
type IconName = 'calendar' | 'pin' | 'mic' | 'ticket' | 'external' | 'search' | 'filter' | 'clock'

const props = withDefaults(defineProps<{
  name: IconName
  size?: 16 | 20
  /** Decorative when a visible label sits beside it. */
  decorative?: boolean
  label?: string
}>(), { size: 16, decorative: true, label: '' })

/**
 * Rectangles straight from the handoff (`kits.html`), as x:y:w:h. Both sizes are
 * kept because the kit draws them twice; scaling the 16 would break the 1px stems.
 */
const GEOMETRY: Record<IconName, { 16: string, 20: string }> = {
  calendar: { 16: '4:1:2:2 10:1:2:2 2:3:12:2 2:5:1:9 13:5:1:9 2:13:12:1 5:7:2:2 9:7:2:2 5:10:2:2', 20: '5:2:2:2 13:2:2:2 2:4:16:3 2:7:2:11 16:7:2:11 2:16:16:2 6:9:2:2 10:9:2:2 6:13:2:2 10:13:2:2' },
  pin: { 16: '5:1:6:1 4:2:1:5 11:2:1:5 7:4:2:2 5:7:1:3 10:7:1:3 6:10:1:3 9:10:1:3 7:13:2:2', 20: '6:2:8:2 4:4:2:5 14:4:2:5 8:6:4:3 6:9:2:3 12:9:2:3 8:12:2:4 10:12:2:4 9:16:2:2' },
  mic: { 16: '6:2:4:6 4:6:1:3 11:6:1:3 5:9:6:1 7:10:2:3 5:13:6:1', 20: '7:2:6:8 4:7:2:4 14:7:2:4 6:11:8:2 9:13:2:3 6:16:8:2' },
  ticket: { 16: '2:4:12:1 2:11:12:1 2:5:1:2 2:9:1:2 13:5:1:2 13:9:1:2 6:6:1:1 6:9:1:1 9:7:3:2', 20: '2:5:16:2 2:13:16:2 2:7:2:2 2:11:2:2 16:7:2:2 16:11:2:2 7:8:2:1 7:11:2:1 11:9:3:2' },
  external: { 16: '9:2:5:2 12:4:2:3 10:4:2:2 8:6:2:2 6:8:2:2 2:4:5:1 2:5:1:9 2:13:10:1 11:9:1:4', 20: '11:2:7:2 16:4:2:5 13:5:2:2 11:7:2:2 9:9:2:2 2:5:7:2 2:7:2:11 2:16:13:2 13:11:2:5' },
  search: { 16: '4:2:6:1 4:10:6:1 3:3:1:7 10:3:1:7 10:10:2:2 12:12:2:2', 20: '5:2:7:2 5:12:7:2 3:4:2:8 12:4:2:8 12:12:2:2 14:14:2:2 16:16:2:2' },
  filter: { 16: '2:3:12:2 4:7:8:2 6:11:4:2', 20: '2:4:16:2 5:9:10:2 8:14:4:2' },
  clock: { 16: '5:2:6:1 5:13:6:1 2:5:1:6 13:5:1:6 3:3:2:2 11:3:2:2 3:11:2:2 11:11:2:2 7:5:2:4 9:8:2:2', 20: '6:2:8:2 6:16:8:2 2:6:2:8 16:6:2:8 4:4:2:2 14:4:2:2 4:14:2:2 14:14:2:2 9:6:2:5 11:9:3:2' },
}

const grid = computed(() => (props.size >= 20 ? 20 : 16))

/** "rect:x:y:w:h" strings become attributes; w or h of 0 is dropped by the kit. */
const rects = computed(() =>
  GEOMETRY[props.name][grid.value]
    .split(' ')
    .filter(Boolean)
    .map((entry) => {
      const [x, y, width, height] = entry.split(':')
      return { x: Number(x), y: Number(y), width: Number(width), height: Number(height) }
    })
    .filter(rect => rect.width > 0 && rect.height > 0),
)

</script>
