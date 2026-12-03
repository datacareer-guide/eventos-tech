<template>
  <aside
    data-ui
    class="proto-switcher"
    role="region"
    aria-label="Seletor de variantes do protótipo"
  >
    <button
      type="button"
      class="proto-btn"
      aria-label="Variante anterior (seta esquerda)"
      @click="step(-1)"
    >
      ←
    </button>

    <div class="proto-status" aria-live="polite">
      <span class="proto-name">{{ currentMeta.key }} · {{ currentMeta.name }}</span>
      <span class="proto-count">{{ currentIndex + 1 }} de {{ variants.length }}</span>
    </div>

    <button
      type="button"
      class="proto-btn"
      aria-label="Próxima variante (seta direita)"
      @click="step(1)"
    >
      →
    </button>
  </aside>
</template>

<script setup lang="ts">
import type { BrandVariantKey, BrandVariantMeta } from './brand/types'

const props = defineProps<{
  variants: readonly BrandVariantMeta[]
  current: BrandVariantKey
}>()

const emit = defineEmits<{
  select: [key: BrandVariantKey]
}>()

const currentIndex = computed(() =>
  Math.max(
    0,
    props.variants.findIndex(item => item.key === props.current),
  ),
)

const currentMeta = computed(() => props.variants[currentIndex.value] ?? props.variants[0]!)

function step(delta: -1 | 1): void {
  if (!props.variants.length) return
  const nextIndex = (currentIndex.value + delta + props.variants.length) % props.variants.length
  const nextVariant = props.variants[nextIndex]
  if (nextVariant) {
    emit('select', nextVariant.key)
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
  const target = event.target
  if (target instanceof HTMLElement) {
    const tag = target.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
      return
    }
  }
  if (event.key === 'ArrowLeft') {
    event.preventDefault()
    step(-1)
  }
  else if (event.key === 'ArrowRight') {
    event.preventDefault()
    step(1)
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<style scoped>
/*
 * The switcher keeps its own row in the flow, above the variant. It used to float fixed over the
 * bottom of the viewport, which put it on top of statements mid-scroll (it covered 50% of a specimen
 * line at 1440px and 44% of the intro statement at 768px). In flow, nothing ever sits under it.
 */
.proto-switcher {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 6px 12px;
  background-color: #111315;
  color: #f8fafc;
  font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.proto-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  padding: 0 12px;
  background-color: #202429;
  color: #f8fafc;
  border: 0;
  font-size: 16px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  transition: background-color 150ms ease-out;
}

@media (hover: hover) {
  .proto-btn:hover {
    background-color: #343b44;
  }
}

.proto-btn:focus-visible {
  outline: 2px solid #f8fafc;
  outline-offset: 2px;
}

.proto-status {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding-inline: 10px;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
}

.proto-name {
  font-size: 14px;
  font-weight: 600;
  color: #f8fafc;
  overflow: hidden;
  text-overflow: ellipsis;
}

.proto-count {
  font-size: 13px;
  color: #cbd5e1;
  font-variant-numeric: tabular-nums;
}

@media (max-width: 480px) {
  .proto-count {
    display: none;
  }
}
</style>
