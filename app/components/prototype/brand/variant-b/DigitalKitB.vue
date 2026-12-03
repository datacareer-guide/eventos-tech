<template>
  <div class="kit-root">
    <div class="kit-toolbar">
      <p class="kit-toolbar-note">
        Ativos do sistema aplicados em navegador, GitHub, cartão social e listagem ao vivo.
      </p>
      <div class="kit-theme-toggle" role="group" aria-label="Polaridade do kit digital">
        <button
          type="button"
          class="kit-toggle-btn"
          :aria-pressed="kitDark === false"
          @click="kitDark = false"
        >
          Kit claro
        </button>
        <button
          type="button"
          class="kit-toggle-btn"
          :aria-pressed="kitDark === true"
          @click="kitDark = true"
        >
          Kit escuro
        </button>
      </div>
    </div>

    <div class="kit-grid" :class="{ 'is-dark': kitDark }">
      <!-- 1. Browser tab with 16px LatticeMark -->
      <div data-ui class="kit-widget kit-browser" data-reveal>
        <p class="kit-widget-label">
          Aba de navegador · Favicon 16×16
        </p>
        <div class="browser-strip">
          <div class="browser-tab">
            <LatticeMark
              :size="16"
              :node-color="kitDark ? '#f3f4f6' : '#111317'"
              :rail-color="kitDark ? '#a1a7b3' : '#464c57'"
              :active-color="kitDark ? '#f2b93b' : '#8a5200'"
            />
            <span class="browser-tab-title">Eventos Tech · Agenda aberta</span>
          </div>
          <div class="browser-tab is-inactive">
            <span class="browser-tab-title">GitHub · Pull Requests</span>
          </div>
        </div>
        <div class="browser-url">
          <span class="browser-url-scheme">https://</span>
          <span class="browser-url-host">{{ BRAND_SITE.domain }}/calendario</span>
        </div>
      </div>

      <!-- 2. Square GitHub Avatar -->
      <div data-ui class="kit-widget kit-avatar" data-reveal>
        <p class="kit-widget-label">
          Avatar quadrado · GitHub e RSS
        </p>
        <div class="avatar-row">
          <div class="avatar-box is-dark-bg">
            <LatticeMark
              :size="40"
              node-color="#f3f4f6"
              rail-color="#a1a7b3"
              active-color="#f2b93b"
            />
          </div>
          <div class="avatar-box is-light-bg">
            <LatticeMark
              :size="40"
              node-color="#111317"
              rail-color="#464c57"
              active-color="#8a5200"
            />
          </div>
          <div class="avatar-meta">
            <p class="avatar-org">{{ BRAND_SITE.repo }}</p>
            <p class="avatar-spec">PNG 512×512 · 25% de margem interna</p>
          </div>
        </div>
      </div>

      <!-- 3. OG 1200x630 Preview Card -->
      <div data-ui class="kit-widget kit-og" data-reveal>
        <p class="kit-widget-label">
          Open Graph · 1200×630
        </p>
        <div class="og-canvas">
          <div class="og-top">
            <div class="og-brand">
              <LatticeMark
                :size="44"
                node-color="#f3f4f6"
                rail-color="#a1a7b3"
                active-color="#f2b93b"
              />
              <span class="og-wordmark">{{ BRAND_SITE.name }}</span>
            </div>
            <span class="og-domain">{{ BRAND_SITE.domain }}</span>
          </div>

          <p class="og-headline">
            Agenda comunitária de eventos de tecnologia no Brasil
          </p>

          <div class="og-metrics">
            <span class="og-metric-pill">
              <strong class="tabular-nums">{{ stats.upcoming }}</strong> próximos
            </span>
            <span class="og-metric-pill">
              <strong class="tabular-nums">{{ stats.cities }}</strong> cidades
            </span>
            <span class="og-metric-pill is-accent">
              <strong class="tabular-nums">{{ stats.openCfp }}</strong> CFPs abertos
            </span>
          </div>
        </div>
      </div>

      <!-- 4. GitHub README Banner -->
      <div data-ui class="kit-widget kit-readme" data-reveal>
        <p class="kit-widget-label">
          Cabeçalho de repositório · README.md
        </p>
        <div class="readme-banner">
          <div class="readme-head">
            <LatticeMark
              :size="32"
              :node-color="kitDark ? '#f3f4f6' : '#111317'"
              :rail-color="kitDark ? '#a1a7b3' : '#464c57'"
              :active-color="kitDark ? '#f2b93b' : '#8a5200'"
            />
            <div class="readme-titles">
              <p class="readme-repo">{{ BRAND_SITE.repo }}</p>
              <p class="readme-sub">Arquivos Markdown por evento · validação em Pull Request</p>
            </div>
          </div>

          <div class="readme-badges">
            <span class="readme-chip">Markdown + YAML</span>
            <span class="readme-chip">RSS &amp; .ics</span>
            <span class="readme-chip">Licença MIT</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 5. Embedded Live Site Header + Sticky Month Bar + Banner & Text-Only Cards -->
    <div data-ui class="kit-site-slice" :class="{ 'is-dark': kitDark }" data-reveal>
      <div class="slice-header">
        <div class="slice-brand">
          <LatticeMark
            :size="24"
            :node-color="kitDark ? '#f3f4f6' : '#111317'"
            :rail-color="kitDark ? '#a1a7b3' : '#464c57'"
            :active-color="kitDark ? '#f2b93b' : '#8a5200'"
          />
          <span class="slice-wordmark">{{ BRAND_SITE.name }}</span>
        </div>
        <div class="slice-nav">
          <span class="slice-nav-item is-active">Agenda</span>
          <span class="slice-nav-item">Arquivo</span>
          <span class="slice-nav-cta">Submeter evento</span>
        </div>
      </div>

      <div class="slice-month-bar">
        <span class="slice-month-title">{{ monthTitle }}</span>
        <span class="slice-month-count tabular-nums">{{ stats.upcoming }} eventos ativos</span>
      </div>

      <div class="slice-cards">
        <article v-if="bannerEvent" class="slice-card">
          <div class="slice-card-media">
            <img
              :src="bannerEvent.localBanner!"
              :alt="bannerEvent.bannerAlt ?? bannerEvent.name"
              width="640"
              height="320"
              class="slice-card-img"
            >
          </div>
          <div class="slice-card-body">
            <div class="slice-card-top">
              <span class="slice-card-date tabular-nums">{{ bannerEvent.dateLabel }}</span>
              <span class="slice-card-status">{{ bannerEvent.statusLabel }}</span>
            </div>
            <p class="slice-card-title">{{ bannerEvent.name }}</p>
            <p class="slice-card-place">{{ bannerEvent.placeLabel }} · {{ bannerEvent.formatLabel }}</p>
          </div>
        </article>

        <article v-if="textOnlyEvent" class="slice-card is-text-only">
          <div class="slice-card-body">
            <div class="slice-card-top">
              <span class="slice-card-date tabular-nums">{{ textOnlyEvent.dateLabel }}</span>
              <span class="slice-card-status is-open">{{ textOnlyEvent.statusLabel }}</span>
            </div>
            <p class="slice-card-title">{{ textOnlyEvent.name }}</p>
            <p class="slice-card-excerpt">{{ textOnlyEvent.excerpt }}</p>
            <p class="slice-card-place">{{ textOnlyEvent.placeLabel }} · {{ textOnlyEvent.formatLabel }}</p>
          </div>
        </article>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  BRAND_SITE,
  type PrototypeEventItem,
  type PrototypeStats,
} from '../types'
import LatticeMark from './LatticeMark.vue'

const props = defineProps<{
  events: PrototypeEventItem[]
  stats: PrototypeStats
}>()

const kitDark = ref(false)

const bannerEvent = computed(() =>
  props.events.find(item => Boolean(item.localBanner)) ?? props.events[0] ?? null,
)

const textOnlyEvent = computed(() =>
  props.events.find(item => !item.localBanner) ?? props.events[1] ?? props.events[0] ?? null,
)

const monthTitle = computed(() =>
  bannerEvent.value?.monthLabel || 'Dezembro de 2026',
)
</script>

<style scoped>
.kit-root {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.kit-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.kit-toolbar-note {
  margin: 0;
  font-size: 16px;
  line-height: 1.5;
  color: #464c57;
  max-width: 54ch;
}

.kit-theme-toggle {
  display: inline-flex;
  gap: 6px;
}

.kit-toggle-btn {
  min-height: 44px;
  padding: 8px 16px;
  border: 1px solid #464c57;
  border-radius: 4px;
  background-color: #ffffff;
  color: #111317;
  font-family: "JetBrains Mono", ui-monospace, monospace;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 150ms ease-out, color 150ms ease-out, border-color 150ms ease-out;
}

.kit-toggle-btn[aria-pressed='true'] {
  background-color: #8a5200;
  border-color: #6b3f00;
  color: #ffffff;
}

.kit-grid {
  --k-bg: #ffffff;
  --k-surface: #f2f3f5;
  --k-surface-deep: #e4e7ec;
  --k-ink: #111317;
  --k-muted: #464c57;
  --k-accent: #8a5200;
  --k-border: #d0d5dd;

  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.kit-grid.is-dark,
.kit-site-slice.is-dark {
  --k-bg: #0f1114;
  --k-surface: #181b20;
  --k-surface-deep: #23272f;
  --k-ink: #f3f4f6;
  --k-muted: #a1a7b3;
  --k-accent: #f2b93b;
  --k-border: #2f3540;
}

.kit-widget {
  background-color: var(--k-bg);
  color: var(--k-ink);
  border: 1px solid var(--k-border);
  border-radius: 6px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  transition: background-color 180ms ease-out, color 180ms ease-out, border-color 180ms ease-out;
}

.kit-widget-label {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--k-muted);
}

.browser-strip {
  display: flex;
  gap: 6px;
  background-color: var(--k-surface-deep);
  padding: 6px 6px 0;
  border-radius: 4px 4px 0 0;
}

.browser-tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background-color: var(--k-bg);
  border-radius: 4px 4px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--k-ink);
  min-width: 0;
}

.browser-tab.is-inactive {
  background-color: transparent;
  color: var(--k-muted);
  font-weight: 400;
}

.browser-tab-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.browser-url {
  padding: 9px 12px;
  background-color: var(--k-surface);
  border: 1px solid var(--k-border);
  border-radius: 4px;
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.browser-url-scheme {
  color: var(--k-muted);
}

.browser-url-host {
  color: var(--k-ink);
  font-weight: 600;
}

.avatar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}

.avatar-box {
  width: 72px;
  height: 72px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--k-border);
}

.avatar-box.is-dark-bg {
  background-color: #0f1114;
}

.avatar-box.is-light-bg {
  background-color: #ffffff;
}

.avatar-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.avatar-org {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--k-ink);
}

.avatar-spec {
  margin: 0;
  font-size: 13px;
  color: var(--k-muted);
}

.og-canvas {
  aspect-ratio: 1200 / 630;
  background-color: #0f1114;
  color: #f3f4f6;
  border-radius: 4px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
}

.og-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.og-brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.og-wordmark {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: 28px;
  line-height: 1;
  color: #f3f4f6;
  -webkit-font-smoothing: none;
}

.og-domain {
  font-size: 13px;
  color: #a1a7b3;
}

.og-headline {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: clamp(20px, 2vw, 26px);
  line-height: 1.1;
  color: #f3f4f6;
  max-width: 28ch;
  -webkit-font-smoothing: none;
}

.og-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.og-metric-pill {
  padding: 4px 10px;
  border-radius: 2px;
  background-color: #181b20;
  color: #f3f4f6;
  font-size: 13px;
}

.og-metric-pill.is-accent {
  background-color: #f2b93b;
  color: #0f1114;
}

.readme-banner {
  background-color: var(--k-surface);
  border: 1px solid var(--k-border);
  border-radius: 4px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 18px;
  flex: 1;
}

.readme-head {
  display: flex;
  align-items: center;
  gap: 14px;
}

.readme-titles {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.readme-repo {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: 22px;
  line-height: 1.1;
  color: var(--k-ink);
  -webkit-font-smoothing: none;
}

.readme-sub {
  margin: 0;
  font-size: 13px;
  color: var(--k-muted);
}

.readme-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.readme-chip {
  padding: 4px 10px;
  border-radius: 2px;
  background-color: var(--k-surface-deep);
  color: var(--k-ink);
  font-size: 13px;
  font-weight: 600;
}

.kit-site-slice {
  --k-bg: #ffffff;
  --k-surface: #f2f3f5;
  --k-surface-deep: #e4e7ec;
  --k-ink: #111317;
  --k-muted: #464c57;
  --k-accent: #8a5200;
  --k-on-accent: #ffffff;
  --k-border: #d0d5dd;

  background-color: var(--k-bg);
  color: var(--k-ink);
  border: 1px solid var(--k-border);
  border-radius: 6px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  transition: background-color 180ms ease-out, color 180ms ease-out, border-color 180ms ease-out;
}

.kit-site-slice.is-dark {
  --k-on-accent: #0f1114;
}

.slice-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--k-border);
}

.slice-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.slice-wordmark {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: 22px;
  line-height: 1;
  color: var(--k-ink);
  -webkit-font-smoothing: none;
}

.slice-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  font-size: 14px;
}

.slice-nav-item {
  color: var(--k-muted);
  font-weight: 500;
}

.slice-nav-item.is-active {
  color: var(--k-ink);
  font-weight: 700;
}

.slice-nav-cta {
  padding: 6px 12px;
  border-radius: 4px;
  background-color: var(--k-accent);
  color: var(--k-on-accent);
  font-weight: 600;
  font-size: 13px;
}

.slice-month-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  background-color: var(--k-surface-deep);
  border-radius: 4px;
}

.slice-month-title {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: 22px;
  line-height: 1.1;
  color: var(--k-ink);
  -webkit-font-smoothing: none;
}

.slice-month-count {
  font-size: 13px;
  color: var(--k-muted);
}

.slice-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.slice-card {
  background-color: var(--k-surface);
  border: 1px solid var(--k-border);
  border-radius: 4px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.slice-card-media {
  aspect-ratio: 2 / 1;
  background-color: var(--k-surface-deep);
  overflow: hidden;
}

.slice-card-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.slice-card-body {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}

.slice-card-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.slice-card-date {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 17px;
  color: var(--k-ink);
  -webkit-font-smoothing: none;
}

.slice-card-status {
  padding: 2px 8px;
  border-radius: 2px;
  background-color: var(--k-surface-deep);
  color: var(--k-ink);
  font-size: 13px;
  font-weight: 600;
}

.slice-card-status.is-open {
  background-color: var(--k-accent);
  color: var(--k-on-accent);
}

.slice-card-title {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: 22px;
  line-height: 1.12;
  color: var(--k-ink);
  -webkit-font-smoothing: none;
}

.slice-card-excerpt {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--k-muted);
}

.slice-card-place {
  margin: 0;
  margin-top: auto;
  font-size: 13px;
  color: var(--k-muted);
}

/* The Open Graph card and the repository header are the two wide artefacts of the kit: they get the
   full measure, so the four fragments are no longer four identical cards in a row. */
@media (min-width: 901px) {
  .kit-og,
  .kit-readme {
    grid-column: span 2;
  }
}

@media (max-width: 900px) {
  .kit-grid,
  .slice-cards {
    grid-template-columns: minmax(0, 1fr);
  }

  /* Stacked on a phone, the outer card frame only repeats the frame each fragment already has, and four
     identical frames read as a list of icon-topped cards. */
  .kit-widget {
    padding: 0;
    border: 0;
    background-color: transparent;
  }
}
</style>
