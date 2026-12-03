<template>
  <div class="studio-wrap">
    <div class="studio-controls" data-reveal>
      <div class="control-field">
        <label for="vc-event-select" class="control-label">
          Evento em cartaz (agenda 2026)
        </label>
        <select
          id="vc-event-select"
          v-model="selectedPath"
          class="control-select"
        >
          <option
            v-for="item in studioEvents"
            :key="item.path"
            :value="item.path"
          >
            {{ item.name }} · {{ item.placeLabel }}
          </option>
        </select>
      </div>

      <div class="control-field">
        <span id="vc-polarity-label" class="control-label">Polaridade dos artefatos</span>
        <div class="polarity-group" role="group" aria-labelledby="vc-polarity-label">
          <button
            type="button"
            class="polarity-btn"
            :class="{ 'is-active': !isDark }"
            :aria-pressed="!isDark"
            @click="isDark = false"
          >
            Modo Claro
          </button>
          <button
            type="button"
            class="polarity-btn"
            :class="{ 'is-active': isDark }"
            :aria-pressed="isDark"
            @click="isDark = true"
          >
            Modo Escuro
          </button>
        </div>
      </div>
    </div>

    <div class="studio-outputs">
      <!-- (a) Cartão OG 1200x630 -->
      <article
        data-ui
        data-reveal
        class="output-panel"
        :class="themeClass"
        aria-label="Prévia do cartão OG 1200 por 630"
      >
        <div class="panel-meta-bar">
          <span class="panel-title">Cartão OG · 1200×630</span>
          <span class="panel-domain tabular-nums">{{ siteDomain }}</span>
        </div>

        <div class="og-frame">
          <div class="og-copy">
            <div class="og-brand">
              <BadgeEmblem
                :size="24"
                :frame-color="emblemFrame"
                :beacon-color="emblemBeacon"
                decorative
              />
              <span class="og-brand-name">Eventos Tech</span>
            </div>

            <p class="og-event-name">
              {{ activeEvent.name }}
            </p>

            <p class="og-event-meta tabular-nums">
              {{ activeEvent.dateLabel }} · {{ activeEvent.placeLabel }}
            </p>

            <div class="og-footer">
              <span class="status-tag" :class="statusToneClass">
                {{ activeEvent.statusLabel }}
              </span>
              <span class="og-url">{{ siteDomain }}</span>
            </div>
          </div>

          <div class="og-media">
            <img
              v-if="activeEvent.localBanner"
              :src="activeEvent.localBanner"
              :alt="activeEvent.bannerAlt ?? activeEvent.name"
              width="600"
              height="315"
              class="og-img"
            >
            <div v-else class="og-fallback">
              <BadgeEmblem
                :size="48"
                :frame-color="emblemFrame"
                :beacon-color="emblemBeacon"
                decorative
              />
              <span class="og-fallback-place">{{ activeEvent.placeLabel }}</span>
            </div>
          </div>
        </div>
      </article>

      <!-- (b) Crachá de Conferência -->
      <article
        data-ui
        data-reveal
        class="output-panel"
        :class="themeClass"
        aria-label="Prévia do crachá de conferência"
      >
        <div class="panel-meta-bar">
          <span class="panel-title">Crachá presencial</span>
          <span class="panel-domain">Fenda e picote</span>
        </div>

        <div class="badge-card">
          <div class="lanyard-slot-bar" aria-hidden="true">
            <span class="lanyard-slot" />
          </div>

          <div class="badge-body">
            <div class="badge-top">
              <BadgeEmblem
                :size="36"
                :frame-color="emblemFrame"
                :beacon-color="emblemBeacon"
                decorative
              />
              <span class="badge-format">{{ activeEvent.formatLabel }}</span>
            </div>

            <p class="badge-title">
              {{ activeEvent.name }}
            </p>

            <p class="badge-place">
              {{ activeEvent.venue ?? activeEvent.placeLabel }}
            </p>

            <div class="badge-bottom">
              <span class="badge-date tabular-nums">{{ activeEvent.dateLabel }}</span>
              <span class="badge-city">{{ activeEvent.placeLabel }}</span>
            </div>
          </div>

          <div class="badge-perforation">
            <span class="perforation-notch" aria-hidden="true" />
            <span class="status-tag" :class="statusToneClass">
              {{ activeEvent.statusLabel }}
            </span>
            <span class="badge-code tabular-nums">{{ activeEvent.monthLabel }}</span>
          </div>
        </div>
      </article>

      <!-- (c) Card do Site -->
      <article
        data-ui
        data-reveal
        class="output-panel"
        :class="themeClass"
        aria-label="Prévia do card na listagem do site"
      >
        <div class="panel-meta-bar">
          <span class="panel-title">Card do site</span>
          <span class="panel-domain">Listagem pública</span>
        </div>

        <div class="site-card">
          <div class="site-card-date">
            <span class="site-date-text tabular-nums">{{ activeEvent.dateLabel }}</span>
            <span class="site-format-text">{{ activeEvent.formatLabel }}</span>
          </div>

          <div class="site-card-main">
            <p class="site-card-title">
              {{ activeEvent.name }}
            </p>
            <p class="site-card-place">
              {{ activeEvent.placeLabel }}
            </p>
            <p class="site-card-excerpt">
              {{ activeEvent.excerpt }}
            </p>
            <div class="site-card-tags">
              <span class="status-tag" :class="statusToneClass">
                {{ activeEvent.statusLabel }}
              </span>
              <span
                v-for="cat in activeEvent.categories.slice(0, 2)"
                :key="cat"
                class="category-chip"
              >
                {{ cat }}
              </span>
            </div>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import BadgeEmblem from './BadgeEmblem.vue'
import { OG_CARD_EVENT_PATH } from './brandData'
import { BRAND_SITE, type PrototypeEventItem } from '../types'

const props = defineProps<{
  events: PrototypeEventItem[]
}>()

const FALLBACK_EVENT: PrototypeEventItem = {
  path: '/events/2026/tdc-experience-porto-alegre-2026',
  name: 'TDC Experience Porto Alegre 2026',
  startDate: '2026-12-03',
  endDate: '2026-12-04',
  dateLabel: '3–4 de dezembro de 2026',
  monthLabel: 'Dezembro de 2026',
  city: 'Porto Alegre',
  state: 'RS',
  placeLabel: 'Porto Alegre, RS',
  venue: 'PUCRS',
  format: 'in-person',
  formatLabel: 'Presencial',
  categories: ['Engenharia', 'IA'],
  isFree: false,
  hasOpenCfp: false,
  cfpEndDate: null,
  ticketsAvailable: true,
  statusLabel: 'Ingressos à venda',
  localBanner: '/prototype/brand/tdc-poa-2026.jpg',
  bannerAlt: 'Banner TDC Experience Porto Alegre 2026',
  excerpt: 'Conferência presencial com trilhas técnicas em Porto Alegre.',
  sourceUrl: null,
}

const studioEvents = computed<PrototypeEventItem[]>(() => {
  const withBanners = props.events.filter(item => Boolean(item.localBanner))
  if (withBanners.length > 0) return withBanners
  return props.events.length > 0 ? props.events : [FALLBACK_EVENT]
})

const selectedPath = ref<string>(
  studioEvents.value.find(item => item.path === OG_CARD_EVENT_PATH)?.path
  ?? studioEvents.value[0]?.path
  ?? FALLBACK_EVENT.path,
)
const isDark = ref(false)
const siteDomain = BRAND_SITE.domain

watch(studioEvents, (list) => {
  if (!list.some(item => item.path === selectedPath.value)) {
    selectedPath.value = list[0]?.path ?? FALLBACK_EVENT.path
  }
})

const activeEvent = computed<PrototypeEventItem>(() => {
  return studioEvents.value.find(item => item.path === selectedPath.value)
    ?? studioEvents.value[0]
    ?? FALLBACK_EVENT
})

const themeClass = computed(() => (isDark.value ? 'is-dark' : 'is-light'))
const emblemFrame = computed(() => (isDark.value ? '#f9fafb' : '#111113'))
const emblemBeacon = computed(() => (isDark.value ? '#ff6b81' : '#b81d38'))

const statusToneClass = computed(() => {
  const label = activeEvent.value.statusLabel
  if (label === 'Gratuito') return 'tone-success'
  if (label === 'CFP aberto') return 'tone-info'
  if (label === 'Adiado') return 'tone-warning'
  if (label === 'Cancelado') return 'tone-error'
  return 'tone-accent'
})
</script>

<style scoped>
.studio-wrap {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.studio-controls {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 16px;
  align-items: end;
}

.control-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.control-label {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  font-weight: 700;
  color: #fafafa;
}

.control-select {
  min-height: 44px;
  padding: 10px 12px;
  background-color: #111113;
  color: #f9fafb;
  border: 2px solid #fafafa;
  border-radius: 2px;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 15px;
  font-weight: 400;
  cursor: pointer;
}

.control-select:focus-visible {
  outline: 2px solid #fafafa;
  outline-offset: 2px;
}

.polarity-group {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.polarity-btn {
  min-height: 44px;
  padding: 10px 14px;
  background-color: #8f142a;
  color: #fafafa;
  border: 2px solid #fafafa;
  border-radius: 2px;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 160ms ease-out, color 160ms ease-out;
}

.polarity-btn.is-active {
  background-color: #fafafa;
  color: #111113;
}

.polarity-btn:focus-visible {
  outline: 2px solid #fafafa;
  outline-offset: 2px;
}

.studio-outputs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.output-panel {
  --panel-ground: #fafafa;
  --panel-surface: #efeff1;
  --panel-deep: #e2e2e6;
  --panel-ink: #111113;
  --panel-muted: #46464f;
  --panel-accent: #b81d38;
  --panel-on-accent: #fafafa;
  --panel-border: #111113;

  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  background-color: var(--panel-ground);
  color: var(--panel-ink);
  border: 2px solid var(--panel-border);
  border-radius: 2px;
  transition: background-color 180ms ease-out, color 180ms ease-out;
}

.output-panel:first-child {
  grid-column: 1 / -1;
}

.output-panel.is-dark {
  --panel-ground: #111113;
  --panel-surface: #1b1b1f;
  --panel-deep: #26262c;
  --panel-ink: #f9fafb;
  --panel-muted: #a6a6b2;
  --panel-accent: #ff6b81;
  --panel-on-accent: #111113;
  --panel-border: #26262c;
}

.panel-meta-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--panel-deep);
}

.panel-title {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  font-weight: 700;
  color: var(--panel-ink);
}

.panel-domain {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  color: var(--panel-muted);
}

.og-frame {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 16px;
  padding: 16px;
  background-color: var(--panel-surface);
  align-items: stretch;
}

.og-copy {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}

.og-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.og-brand-name {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 20px;
  font-weight: 700;
  line-height: 1;
  color: var(--panel-ink);
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.og-event-name {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: clamp(22px, 2.5vw, 30px);
  font-weight: 700;
  line-height: 1.08;
  color: var(--panel-ink);
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.og-event-meta {
  margin: 0;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  color: var(--panel-muted);
}

.og-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.og-url {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  font-weight: 700;
  color: var(--panel-accent);
}

.og-media {
  position: relative;
  overflow: hidden;
  background-color: var(--panel-deep);
  aspect-ratio: 1200 / 630;
}

.og-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.og-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
  padding: 16px;
}

.og-fallback-place {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  color: var(--panel-ink);
}

.badge-card {
  display: flex;
  flex-direction: column;
  background-color: var(--panel-surface);
  border: 2px solid var(--panel-ink);
}

.lanyard-slot-bar {
  display: flex;
  justify-content: center;
  padding: 10px 16px 6px;
  background-color: var(--panel-deep);
}

.lanyard-slot {
  width: 64px;
  height: 10px;
  background-color: var(--panel-ground);
  border: 2px solid var(--panel-ink);
}

.badge-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
}

.badge-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.badge-format {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  font-weight: 700;
  color: var(--panel-accent);
}

.badge-title {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.08;
  color: var(--panel-ink);
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.badge-place {
  margin: 0;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  color: var(--panel-muted);
}

.badge-bottom {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
}

.badge-date,
.badge-city {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  font-weight: 700;
  color: var(--panel-ink);
}

.badge-perforation {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-top: 2px dashed var(--panel-muted);
  background-color: var(--panel-deep);
}

.perforation-notch {
  position: absolute;
  right: -2px;
  top: -8px;
  width: 10px;
  height: 14px;
  background-color: var(--panel-ground);
  border-left: 2px solid var(--panel-ink);
  border-top: 2px solid var(--panel-ink);
  border-bottom: 2px solid var(--panel-ink);
}

.badge-code {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  color: var(--panel-muted);
}

.site-card {
  display: grid;
  grid-template-columns: 140px minmax(0, 1fr);
  gap: 16px;
  padding: 16px;
  background-color: var(--panel-surface);
}

.site-card-date {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-right: 12px;
  border-right: 2px solid var(--panel-deep);
}

.site-date-text {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  font-weight: 700;
  color: var(--panel-ink);
  line-height: 1.35;
}

.site-format-text {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  color: var(--panel-accent);
  font-weight: 700;
}

.site-card-main {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.site-card-title {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.1;
  color: var(--panel-ink);
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.site-card-place {
  margin: 0;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  font-weight: 700;
  color: var(--panel-muted);
}

.site-card-excerpt {
  margin: 0;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  line-height: 1.45;
  color: var(--panel-ink);
}

.site-card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 4px;
}

.status-tag {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.2;
}

.status-tag.tone-accent {
  background-color: var(--panel-accent);
  color: var(--panel-on-accent);
}

.status-tag.tone-success {
  background-color: #146c43;
  color: #fafafa;
}

.output-panel.is-dark .status-tag.tone-success {
  background-color: #5ce09e;
  color: #111113;
}

.status-tag.tone-info {
  background-color: #0e5c78;
  color: #fafafa;
}

.output-panel.is-dark .status-tag.tone-info {
  background-color: #7dd3fc;
  color: #111113;
}

.status-tag.tone-warning {
  background-color: #8a5200;
  color: #fafafa;
}

.output-panel.is-dark .status-tag.tone-warning {
  background-color: #f5c14d;
  color: #111113;
}

.status-tag.tone-error {
  background-color: #b81d38;
  color: #fafafa;
}

.output-panel.is-dark .status-tag.tone-error {
  background-color: #ff6b81;
  color: #111113;
}

.category-chip {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  background-color: var(--panel-deep);
  color: var(--panel-ink);
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
}

@media (max-width: 900px) {
  .studio-controls,
  .studio-outputs,
  .og-frame {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 600px) {
  .site-card {
    grid-template-columns: minmax(0, 1fr);
  }

  .site-card-date {
    border-right: 0;
    border-bottom: 2px solid var(--panel-deep);
    padding-right: 0;
    padding-bottom: 8px;
  }
}
</style>
