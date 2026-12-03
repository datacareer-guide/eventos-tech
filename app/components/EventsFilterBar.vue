<template>
  <section class="flex flex-col gap-4" aria-label="Filtros de eventos">
    <div class="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-1">
        <label for="events-search" class="font-body text-sm font-semibold text-ink">
          Buscar eventos
        </label>
        <div class="relative">
          <BrandIcon
            name="search"
            :size="16"
            class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <input
            id="events-search"
            v-model="query"
            type="search"
            inputmode="search"
            autocomplete="off"
            placeholder="Nome, cidade ou venue"
            class="min-h-10 w-full rounded-[2px] border border-border-strong bg-surface py-2 pl-9 pr-3 font-body text-base text-ink transition-colors duration-150 placeholder:text-ink-muted hover:border-accent"
          >
        </div>
      </div>

      <div class="flex flex-col gap-1">
        <label for="events-category" class="font-body text-sm font-semibold text-ink">
          Categoria
        </label>
        <select
          id="events-category"
          v-model="category"
          class="min-h-10 w-full rounded-[2px] border border-border-strong bg-surface px-3 py-2 font-body text-base text-ink transition-colors duration-150 hover:border-accent"
        >
          <option value="">
            Todas as categorias
          </option>
          <option v-for="slug in categories" :key="slug" :value="slug">
            {{ getCategoryLabel(slug) }}
          </option>
        </select>
      </div>

      <div class="flex flex-col gap-1">
        <label for="events-format" class="font-body text-sm font-semibold text-ink">
          Formato
        </label>
        <select
          id="events-format"
          v-model="format"
          class="min-h-10 w-full rounded-[2px] border border-border-strong bg-surface px-3 py-2 font-body text-base text-ink transition-colors duration-150 hover:border-accent"
        >
          <option value="">
            Todos os formatos
          </option>
          <option v-for="option in FORMAT_OPTIONS" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          :aria-pressed="onlyCfp"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border px-3 font-body text-sm font-semibold transition-colors duration-150 sm:min-h-10"
          :class="pillClass(onlyCfp, 'info')"
          @click="onlyCfp = !onlyCfp"
        >
          <BrandIcon name="mic" :size="16" />
          CFP aberto
        </button>

        <button
          type="button"
          :aria-pressed="onlyFree"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border px-3 font-body text-sm font-semibold transition-colors duration-150 sm:min-h-10"
          :class="pillClass(onlyFree, 'success')"
          @click="onlyFree = !onlyFree"
        >
          <CheckCircleIcon class="size-4 shrink-0" aria-hidden="true" />
          Gratuito
        </button>

        <button
          v-if="isDirty"
          type="button"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border border-border-strong bg-surface px-3 font-body text-sm font-semibold text-ink-muted transition-colors duration-150 hover:border-accent hover:text-accent sm:min-h-10"
          @click="reset"
        >
          Limpar filtros
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <p role="status" class="font-body text-sm text-ink-muted tabular-nums">
          {{ countLabel }}
        </p>

        <div class="inline-flex rounded-[2px] border border-border-strong bg-surface" role="group" aria-label="Modo de exibição">
          <button
            type="button"
            :aria-pressed="viewMode === 'grid'"
            aria-label="Ver em grade"
            class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 px-2 font-body text-sm font-semibold transition-colors duration-150 sm:min-h-10 sm:min-w-10"
            :class="viewClass(viewMode === 'grid')"
            @click="viewMode = 'grid'"
          >
            <Squares2X2Icon class="size-5 shrink-0" aria-hidden="true" />
            <span class="hidden sm:inline">Grade</span>
          </button>
          <button
            type="button"
            :aria-pressed="viewMode === 'list'"
            aria-label="Ver em lista"
            class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 border-l border-border-strong px-2 font-body text-sm font-semibold transition-colors duration-150 sm:min-h-10 sm:min-w-10"
            :class="viewClass(viewMode === 'list')"
            @click="viewMode = 'list'"
          >
            <Bars3Icon class="size-5 shrink-0" aria-hidden="true" />
            <span class="hidden sm:inline">Lista</span>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
/**
 * Filter bar for the collection views. Every control is a v-model so the page
 * can mirror it in the URL, and the result counter is a polite live region.
 */
import {
  Bars3Icon,
  CheckCircleIcon,
  Squares2X2Icon,
} from '@heroicons/vue/20/solid'
import { getCategoryLabel } from '#shared/taxonomy'

const FORMAT_OPTIONS = [
  { value: 'in-person', label: 'Presencial' },
  { value: 'online', label: 'Online' },
  { value: 'hybrid', label: 'Híbrido' },
] as const

const props = withDefaults(
  defineProps<{
    /** Canonical category slugs present in the current collection. */
    categories?: string[]
    resultCount?: number
    totalCount?: number
  }>(),
  {
    categories: () => [],
    resultCount: 0,
    totalCount: 0,
  },
)

const query = defineModel<string>('query', { default: '' })
const category = defineModel<string>('category', { default: '' })
const format = defineModel<string>('format', { default: '' })
const onlyCfp = defineModel<boolean>('onlyCfp', { default: false })
const onlyFree = defineModel<boolean>('onlyFree', { default: false })
const viewMode = defineModel<string>('viewMode', { default: 'grid' })

const emit = defineEmits<{
  reset: []
}>()

const isDirty = computed(() =>
  Boolean(query.value.trim() || category.value || format.value || onlyCfp.value || onlyFree.value),
)

const countLabel = computed(() => {
  const shown = props.resultCount
  const total = props.totalCount
  const noun = shown === 1 ? 'evento' : 'eventos'
  if (total > shown) return `${shown} de ${total} ${noun}`
  if (shown === 0) return 'Nenhum evento'
  return `${shown} ${noun}`
})

function pillClass(active: boolean, tone: 'info' | 'success'): string {
  if (!active) return 'border-border-strong bg-surface text-ink-muted hover:border-accent hover:text-accent'
  if (tone === 'info') return 'border-status-info bg-status-info-surface text-status-info'
  return 'border-status-success bg-status-success-surface text-status-success'
}

function viewClass(active: boolean): string {
  return active ? 'bg-surface-raised text-accent' : 'text-ink-muted hover:text-accent'
}

function reset(): void {
  query.value = ''
  category.value = ''
  format.value = ''
  onlyCfp.value = false
  onlyFree.value = false
  emit('reset')
}
</script>
