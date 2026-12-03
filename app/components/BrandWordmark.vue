<template>
  <span class="brand-wordmark" :style="sizeStyle">
    Eventos Tech<span class="brand-wordmark__block" aria-hidden="true" />
  </span>
</template>

<script setup lang="ts">
/**
 * The wordmark: the words in PixelOperator 700 plus a square accent block at
 * the end, baseline-aligned and one letter wide. PixelOperator is not uniformly
 * 0.5em per glyph (`t` is 0.438em, `space` 0.25em, `W` 0.563em, measured on the
 * shipped woff2), so the block is sized to the widest common glyph, 0.5em, and
 * may sit a couple of pixels narrower or wider than the last letter.
 *
 * Colour is inherited (ink) and the block takes --accent, so one component
 * serves both polarities: it flips with `.dark` like every other token.
 *
 * Sizes: 20px is the floor — below it the seal carries the brand and the
 * wordmark is never used. 20px is the site header, 112px the hero ceiling.
 */
const MIN_SIZE_PX = 20

const props = defineProps<{
  /** Square block side in px at the end of the words. Omit to inherit the parent size. */
  size?: number
}>()

const sizeStyle = computed(() => {
  if (!props.size) return undefined
  return { fontSize: `${Math.max(MIN_SIZE_PX, props.size)}px` }
})
</script>

<style scoped>
.brand-wordmark {
  display: inline-block;
  font-family: var(--font-pixel);
  /* Floor of the class, not of the prop: an inherited 16px body size must
     never shrink the mark. */
  font-size: max(20px, 1em);
  font-weight: 700;
  line-height: 1;
  color: inherit;
  -webkit-font-smoothing: none;
  -moz-osx-font-smoothing: unset;
  font-variant-ligatures: none;
  white-space: nowrap;
}

.brand-wordmark__block {
  display: inline-block;
  width: 0.5em;
  height: 0.5em;
  margin-inline-start: 0.12em;
  background-color: var(--accent);
  vertical-align: baseline;
}
</style>
