<template>
  <div class="brand-prototype-host" :data-active-variant="current">
    <PrototypeSwitcher :variants="BRAND_VARIANTS" :current="current" @select="selectVariant" />

    <VariantA v-if="current === 'A'" :events="events" :gallery="gallery" :stats="stats" />
    <VariantB v-else-if="current === 'B'" :events="events" :gallery="gallery" :stats="stats" />
    <VariantC v-else-if="current === 'C'" :events="events" :gallery="gallery" :stats="stats" />
    <VariantD v-else :events="events" :gallery="gallery" :stats="stats" />
  </div>
</template>

<script setup lang="ts">
import PrototypeSwitcher from '../PrototypeSwitcher.vue'
import VariantA from './VariantA.vue'
import VariantB from './VariantB.vue'
import VariantC from './VariantC.vue'
import VariantD from './VariantD.vue'
import {
  BRAND_VARIANTS,
  parseBrandVariant,
  type BrandVariantKey,
  type PrototypeEventItem,
  type PrototypeGalleryItem,
  type PrototypeStats,
} from './types'

defineProps<{
  events: PrototypeEventItem[]
  gallery: PrototypeGalleryItem[]
  stats: PrototypeStats
}>()

const route = useRoute()
const router = useRouter()

// Static prerender builds /prototype/brand without query strings; sync ?variant=
// on client mount and route readiness so hydration matches cleanly across all variants.
const current = ref<BrandVariantKey>('A')

function variantFromRoute(): BrandVariantKey {
  const raw = Array.isArray(route.query.variant) ? route.query.variant[0] : route.query.variant
  if (typeof raw === 'string') {
    const upper = raw.trim().toUpperCase()
    if (upper === 'A' || upper === 'B' || upper === 'C' || upper === 'D') return upper
  }
  return 'A'
}

function syncFromLocation(): void {
  if (typeof window === 'undefined') return
  const fromWindow = parseBrandVariant(window.location.search)
  const resolved = fromWindow !== 'A' ? fromWindow : variantFromRoute()
  if (resolved !== current.value) {
    current.value = resolved
  }
}

function selectVariant(key: BrandVariantKey): void {
  current.value = key
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href)
    url.searchParams.set('variant', key)
    window.history.replaceState(null, '', url.toString())
    window.scrollTo({ top: 0, behavior: 'auto' })
  }
}

let syncTimer: ReturnType<typeof setTimeout> | undefined

watch(
  () => route.fullPath,
  () => {
    syncFromLocation()
  },
)

onMounted(() => {
  syncFromLocation()
  void router.isReady().then(() => {
    syncFromLocation()
  })
  syncTimer = setTimeout(syncFromLocation, 80)
  window.addEventListener('popstate', syncFromLocation)
})

onBeforeUnmount(() => {
  if (syncTimer) clearTimeout(syncTimer)
  window.removeEventListener('popstate', syncFromLocation)
})
</script>

<style scoped>
.brand-prototype-host {
  min-height: 100dvh;
}
</style>
