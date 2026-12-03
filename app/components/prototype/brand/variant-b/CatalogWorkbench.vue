<template>
  <div class="workbench-stage" data-reveal>
    <div class="workbench-split">
      <div
        data-ui
        class="workbench-preview"
        :class="{ 'is-dark': previewTheme === 'dark' }"
      >
        <div class="wb-topbar">
          <div class="wb-brand-slot">
            <LatticeMark
              :size="markNumericSize"
              :node-color="previewTheme === 'dark' ? '#f3f4f6' : '#111317'"
              :rail-color="previewTheme === 'dark' ? '#a1a7b3' : '#464c57'"
              :active-color="previewTheme === 'dark' ? '#f2b93b' : '#8a5200'"
            />
            <span v-if="brandScale === 'lockup'" class="wb-wordmark">
              Eventos Tech
            </span>
          </div>

          <span class="wb-scale-tag">
            {{ scaleTagLabel }}
          </span>
        </div>

        <div v-if="activeEvent" class="wb-body">
          <div v-if="viewMode === 'grid'" class="wb-card">
            <div v-if="activeEvent.localBanner" class="wb-banner-frame">
              <img
                :src="activeEvent.localBanner"
                :alt="activeEvent.bannerAlt ?? activeEvent.name"
                width="640"
                height="320"
                class="wb-banner-img"
              >
            </div>
            <div v-else class="wb-banner-fallback">
              <LatticeMark
                :size="32"
                :node-color="previewTheme === 'dark' ? '#f3f4f6' : '#111317'"
                :rail-color="previewTheme === 'dark' ? '#a1a7b3' : '#464c57'"
                :active-color="previewTheme === 'dark' ? '#f2b93b' : '#8a5200'"
              />
              <span class="wb-fallback-label">{{ activeEvent.formatLabel }}</span>
            </div>

            <div class="wb-card-meta">
              <span class="wb-date">{{ activeEvent.dateLabel }}</span>
              <span class="wb-badge" :class="badgeClass(activeEvent.statusLabel)">
                {{ activeEvent.statusLabel }}
              </span>
            </div>

            <p class="wb-card-title">
              {{ activeEvent.name }}
            </p>
            <p class="wb-card-place">
              {{ activeEvent.placeLabel }} · {{ activeEvent.formatLabel }}
            </p>
          </div>

          <div v-else class="wb-list">
            <div
              v-for="item in listSample"
              :key="item.path"
              class="wb-list-row"
              :class="{ 'is-selected': item.path === activeEvent.path }"
            >
              <span class="wb-list-date">{{ item.dateLabel }}</span>
              <span class="wb-list-name">{{ item.name }}</span>
              <span class="wb-list-place">{{ item.placeLabel }}</span>
              <span class="wb-badge" :class="badgeClass(item.statusLabel)">
                {{ item.statusLabel }}
              </span>
            </div>
          </div>

          <div class="wb-code-block">
            <div class="wb-code-head">
              <span class="wb-code-path">{{ yamlPath }}</span>
              <span class="wb-code-lang">YAML</span>
            </div>
            <pre class="wb-pre"><code>{{ yamlSnippet }}</code></pre>
          </div>
        </div>

        <div class="wb-panel-footer">
          <a href="#kit" class="wb-panel-link">
            Ver aplicação completa no kit digital
          </a>
        </div>
      </div>

      <div class="workbench-controls" aria-label="Controles da bancada de marca">
        <div class="ctrl-group">
          <span class="ctrl-label">Tema</span>
          <div class="ctrl-segmented" role="group" aria-label="Tema da visualização">
            <button
              type="button"
              class="ctrl-btn"
              :aria-pressed="previewTheme === 'light'"
              @click="previewTheme = 'light'"
            >
              Claro
            </button>
            <button
              type="button"
              class="ctrl-btn"
              :aria-pressed="previewTheme === 'dark'"
              @click="previewTheme = 'dark'"
            >
              Escuro
            </button>
          </div>
        </div>

        <div class="ctrl-group">
          <span class="ctrl-label">Modo da agenda</span>
          <div class="ctrl-segmented" role="group" aria-label="Modo de exibição da agenda">
            <button
              type="button"
              class="ctrl-btn"
              :aria-pressed="viewMode === 'grid'"
              @click="viewMode = 'grid'"
            >
              Grade
            </button>
            <button
              type="button"
              class="ctrl-btn"
              :aria-pressed="viewMode === 'list'"
              @click="viewMode = 'list'"
            >
              Lista
            </button>
          </div>
        </div>

        <div class="ctrl-group">
          <span class="ctrl-label">Escala da marca</span>
          <div class="ctrl-segmented ctrl-segmented-4" role="group" aria-label="Escala do símbolo">
            <button
              v-for="scale in scaleOptions"
              :key="scale.id"
              type="button"
              class="ctrl-btn"
              :aria-pressed="brandScale === scale.id"
              @click="brandScale = scale.id"
            >
              {{ scale.label }}
            </button>
          </div>
        </div>

        <div class="ctrl-group">
          <label for="wb-event-select" class="ctrl-label">Evento do repositório</label>
          <select
            id="wb-event-select"
            v-model="selectedPath"
            class="ctrl-select"
          >
            <option
              v-for="ev in selectableEvents"
              :key="ev.path"
              :value="ev.path"
            >
              {{ ev.name }} ({{ ev.placeLabel }})
            </option>
          </select>
        </div>

        <div class="ctrl-summary">
          <span class="ctrl-summary-key">Contraste ativo</span>
          <span class="ctrl-summary-val">
            {{ previewTheme === 'dark' ? '#f2b93b em #0f1114 · 10,61:1' : '#8a5200 em #ffffff · 6,39:1' }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { PrototypeEventItem } from '../types'
import LatticeMark from './LatticeMark.vue'

type BrandScale = '16' | '32' | '64' | 'lockup'

const props = defineProps<{
  events: PrototypeEventItem[]
}>()

const previewTheme = ref<'light' | 'dark'>('light')
const viewMode = ref<'grid' | 'list'>('grid')
const brandScale = ref<BrandScale>('lockup')

const scaleOptions: readonly { id: BrandScale, label: string }[] = [
  { id: '16', label: '16 px' },
  { id: '32', label: '32 px' },
  { id: '64', label: '64 px' },
  { id: 'lockup', label: 'Lockup' },
]

const selectableEvents = computed(() => {
  const from2026 = props.events.filter(item => item.path.includes('/2026/'))
  return (from2026.length ? from2026 : props.events).slice(0, 6)
})

const selectedPath = ref<string>(selectableEvents.value[0]?.path ?? '')

watch(
  selectableEvents,
  (list) => {
    if (list.length && !list.some(item => item.path === selectedPath.value)) {
      selectedPath.value = list[0]!.path
    }
  },
  { immediate: true },
)

const activeEvent = computed(() =>
  selectableEvents.value.find(item => item.path === selectedPath.value) ?? selectableEvents.value[0] ?? null,
)

const listSample = computed(() => selectableEvents.value.slice(0, 4))

const markNumericSize = computed(() => {
  if (brandScale.value === '16') return 16
  if (brandScale.value === '32') return 32
  if (brandScale.value === '64') return 64
  return 28
})

const scaleTagLabel = computed(() => {
  if (brandScale.value === 'lockup') return 'Lockup · 28 px + PixelOperator 700'
  return `Símbolo · ${brandScale.value}×${brandScale.value} px`
})

const yamlPath = computed(() => {
  const path = activeEvent.value?.path ?? '/events/2026/evento'
  return `content${path}.md`
})

const yamlSnippet = computed(() => {
  const ev = activeEvent.value
  if (!ev) return ''
  const slugCats = ev.categories.length ? ev.categories.map(cat => `  - ${cat.toLowerCase()}`).join('\n') : '  - comunidade'
  const lines = [
    '---',
    `name: ${ev.name}`,
    `startDate: "${ev.startDate ?? '2026-12-09'}"`,
    `format: ${ev.format}`,
    `city: ${ev.city ?? 'Brasil'}`,
    `isFree: ${ev.isFree}`,
    'categories:',
    slugCats,
    '---',
  ]
  return lines.join('\n')
})

function badgeClass(status: string): string {
  if (status === 'Gratuito' || status === 'CFP aberto') return 'is-success'
  if (status === 'Ingressos à venda') return 'is-accent'
  if (status === 'Cancelado') return 'is-error'
  return 'is-info'
}
</script>

<style scoped>
.workbench-stage {
  background-color: #f2f3f5;
  border-radius: 8px;
  padding: 20px;
}

.workbench-split {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}

.workbench-preview {
  --wb-bg: #ffffff;
  --wb-surface: #f2f3f5;
  --wb-surface-deep: #e4e7ec;
  --wb-ink: #111317;
  --wb-muted: #464c57;
  --wb-accent: #8a5200;
  --wb-border: #d0d5dd;
  --wb-code-bg: #f8f9fa;

  background-color: var(--wb-bg);
  color: var(--wb-ink);
  border: 1px solid var(--wb-border);
  border-radius: 6px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  transition: background-color 180ms ease-out, color 180ms ease-out, border-color 180ms ease-out;
}

.workbench-preview.is-dark {
  --wb-bg: #0f1114;
  --wb-surface: #181b20;
  --wb-surface-deep: #23272f;
  --wb-ink: #f3f4f6;
  --wb-muted: #a1a7b3;
  --wb-accent: #f2b93b;
  --wb-border: #2f3540;
  --wb-code-bg: #14171c;
}

.wb-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--wb-border);
}

.wb-brand-slot {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.wb-wordmark {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: 24px;
  line-height: 1;
  color: var(--wb-ink);
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.wb-scale-tag {
  font-family: "JetBrains Mono", ui-monospace, monospace;
  font-size: 13px;
  color: var(--wb-muted);
  font-variant-numeric: tabular-nums;
}

.wb-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.wb-card {
  background-color: var(--wb-surface);
  border: 1px solid var(--wb-border);
  border-radius: 4px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.wb-banner-frame {
  aspect-ratio: 2 / 1;
  width: 100%;
  overflow: hidden;
  border-radius: 2px;
  background-color: var(--wb-surface-deep);
}

.wb-banner-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.wb-banner-fallback {
  aspect-ratio: 4 / 1;
  background-color: var(--wb-surface-deep);
  border-radius: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.wb-fallback-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--wb-ink);
}

.wb-card-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.wb-date {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 18px;
  line-height: 1.1;
  color: var(--wb-ink);
  font-variant-numeric: tabular-nums;
  -webkit-font-smoothing: none;
}

.wb-card-title {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: 24px;
  line-height: 1.1;
  color: var(--wb-ink);
  margin: 0;
  -webkit-font-smoothing: none;
}

.wb-card-place {
  font-size: 14px;
  color: var(--wb-muted);
  margin: 0;
}

.wb-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 2px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
}

.wb-badge.is-accent {
  background-color: var(--wb-accent);
  color: #ffffff;
}

.workbench-preview.is-dark .wb-badge.is-accent {
  color: #0f1114;
}

.wb-badge.is-success {
  background-color: #166534;
  color: #ffffff;
}

.workbench-preview.is-dark .wb-badge.is-success {
  background-color: #86efac;
  color: #0f1114;
}

.wb-badge.is-info {
  background-color: #0e5a6d;
  color: #ffffff;
}

.workbench-preview.is-dark .wb-badge.is-info {
  background-color: #67e8f9;
  color: #0f1114;
}

.wb-badge.is-error {
  background-color: #9f1239;
  color: #ffffff;
}

.workbench-preview.is-dark .wb-badge.is-error {
  background-color: #fda4af;
  color: #0f1114;
}

.wb-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.wb-list-row {
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background-color: var(--wb-surface);
  border: 1px solid var(--wb-border);
  border-radius: 4px;
  font-size: 14px;
}

.wb-list-row.is-selected {
  border-color: var(--wb-accent);
  background-color: var(--wb-surface-deep);
}

.wb-list-date {
  font-variant-numeric: tabular-nums;
  color: var(--wb-muted);
  font-size: 13px;
}

.wb-list-name {
  font-weight: 600;
  color: var(--wb-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wb-list-place {
  color: var(--wb-muted);
  font-size: 13px;
  white-space: nowrap;
}

.wb-code-block {
  background-color: var(--wb-code-bg);
  border: 1px solid var(--wb-border);
  border-radius: 4px;
  overflow: hidden;
  min-width: 0;
}

.wb-code-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  background-color: var(--wb-surface);
  border-bottom: 1px solid var(--wb-border);
  font-size: 13px;
}

.wb-code-path {
  color: var(--wb-ink);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wb-code-lang {
  color: var(--wb-muted);
}

.wb-pre {
  margin: 0;
  padding: 12px;
  font-family: "JetBrains Mono", ui-monospace, monospace;
  font-size: 13px;
  line-height: 1.45;
  color: var(--wb-ink);
  overflow-x: auto;
  max-width: 100%;
}

.wb-panel-footer {
  padding-top: 4px;
}

.wb-panel-link {
  font-size: 14px;
  font-weight: 600;
  color: var(--wb-accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.workbench-controls {
  background-color: #e4e7ec;
  border-radius: 6px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.ctrl-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ctrl-label {
  font-size: 14px;
  font-weight: 600;
  color: #111317;
}

.ctrl-segmented {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.ctrl-segmented-4 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.ctrl-btn {
  min-height: 44px;
  padding: 8px 10px;
  border: 1px solid #b8c0cc;
  border-radius: 4px;
  background-color: #ffffff;
  color: #111317;
  font-family: "JetBrains Mono", ui-monospace, monospace;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 150ms ease-out, border-color 150ms ease-out, color 150ms ease-out;
}

.ctrl-btn[aria-pressed='true'] {
  background-color: #8a5200;
  border-color: #6b3f00;
  color: #ffffff;
}

@media (hover: hover) {
  .ctrl-btn:hover:not([aria-pressed='true']) {
    background-color: #f2f3f5;
    border-color: #464c57;
  }
}

.ctrl-select {
  min-height: 44px;
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #464c57;
  border-radius: 4px;
  background-color: #ffffff;
  color: #111317;
  font-family: "JetBrains Mono", ui-monospace, monospace;
  font-size: 14px;
  cursor: pointer;
}

.ctrl-summary {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 8px;
}

.ctrl-summary-key {
  font-size: 13px;
  font-weight: 600;
  color: #464c57;
}

.ctrl-summary-val {
  font-size: 14px;
  font-weight: 600;
  color: #111317;
  font-variant-numeric: tabular-nums;
}

@media (max-width: 960px) {
  .workbench-split {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .workbench-stage {
    padding: 12px;
  }

  .workbench-preview {
    padding: 14px;
  }

  .wb-list-row {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 6px 10px;
  }

  .wb-list-date {
    grid-column: 1;
    grid-row: 1;
  }

  .wb-list-row .wb-badge {
    grid-column: 2;
    grid-row: 1;
  }

  .wb-list-name {
    grid-column: 1 / -1;
    grid-row: 2;
  }

  .wb-list-place {
    display: none;
  }
}
</style>
