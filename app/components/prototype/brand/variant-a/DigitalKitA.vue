<template>
  <div class="kit-stack">
    <div class="kit-top-grid">
      <!-- 1. Browser tab widget -->
      <article data-ui class="kit-card kit-tab-card" aria-label="Aba de navegador com favicon 16 por 16">
        <p class="kit-label">Aba do navegador · favicon 16×16</p>
        <div
          class="browser-chrome"
          :style="{
            backgroundColor: polarity.surfaceHex,
            color: polarity.primaryHex,
          }"
        >
          <div
            class="browser-tab"
            :style="{
              backgroundColor: polarity.bgHex,
              color: polarity.primaryHex,
            }"
          >
            <AlmanacStamp
              :size="16"
              :primary-color="polarity.primaryHex"
              :accent-color="polarity.accentHex"
              aria-label="Favicon 16 por 16 do Eventos Tech"
            />
            <span class="browser-tab-title">Eventos Tech · Agenda</span>
          </div>
          <div
            class="browser-url"
            :style="{
              backgroundColor: polarity.bgHex,
              color: polarity.mutedHex,
            }"
          >
            <span>{{ siteDomain }}</span>
          </div>
        </div>
      </article>

      <!-- 2. GitHub / Social square avatar -->
      <article data-ui class="kit-card kit-avatar-card" aria-label="Avatar quadrado para GitHub e redes">
        <p class="kit-label">Avatar quadrado · GitHub e redes</p>
        <div class="avatar-row">
          <div
            class="avatar-square"
            :style="{
              backgroundColor: polarity.bgHex,
            }"
          >
            <AlmanacStamp
              :size="64"
              :primary-color="polarity.primaryHex"
              :accent-color="polarity.accentHex"
              aria-label="Avatar quadrado 64 por 64 do Eventos Tech"
            />
          </div>
          <div class="avatar-meta">
            <p class="avatar-handle">@datacareer-guide</p>
            <p class="avatar-spec">Selo ET 16×16 escalado a 64×64 sem serrilhado.</p>
          </div>
        </div>
      </article>
    </div>

    <div class="kit-media-grid">
      <!-- 3. OG Social Card (1200 / 630) -->
      <article data-ui class="kit-card" aria-label="Cartão Open Graph 1200 por 630">
        <p class="kit-label">Cartão OG · proporção 1200×630</p>
        <div
          class="og-card"
          :style="{
            backgroundColor: polarity.bgHex,
            color: polarity.primaryHex,
          }"
        >
          <div class="og-top">
            <span class="og-domain" :style="{ color: polarity.mutedHex }">{{ siteDomain }}</span>
            <span
              class="og-pill"
              :style="{
                backgroundColor: polarity.accentHex,
                color: polarity.isDark ? '#0d1210' : '#f6f7f6',
              }"
            >
              Agenda aberta BR
            </span>
          </div>

          <div class="og-center">
            <p class="og-wordmark">
              <span>{{ siteName }}</span>
              <span
                class="wordmark-block"
                :style="{ backgroundColor: polarity.accentHex }"
                aria-hidden="true"
              />
            </p>
            <p class="og-lead" :style="{ color: polarity.mutedHex }">
              Conferências, encontros e chamadas de palestras no Brasil.
            </p>
          </div>

          <div class="og-stats" :style="{ backgroundColor: polarity.surfaceHex }">
            <div class="og-stat">
              <span class="og-stat-num">{{ stats.upcoming }}</span>
              <span class="og-stat-txt" :style="{ color: polarity.mutedHex }">próximos</span>
            </div>
            <div class="og-stat">
              <span class="og-stat-num">{{ stats.cities }}</span>
              <span class="og-stat-txt" :style="{ color: polarity.mutedHex }">cidades</span>
            </div>
            <div class="og-stat">
              <span class="og-stat-num">{{ stats.openCfp }}</span>
              <span class="og-stat-txt" :style="{ color: polarity.mutedHex }">CFPs abertos</span>
            </div>
          </div>
        </div>
      </article>

      <!-- 4. GitHub README Banner -->
      <article data-ui class="kit-card" aria-label="Faixa de cabeçalho para README do GitHub">
        <p class="kit-label">Faixa de README · {{ siteRepo }}</p>
        <div
          class="readme-banner"
          :style="{
            backgroundColor: polarity.bgHex,
            color: polarity.primaryHex,
          }"
        >
          <div class="readme-brand">
            <div class="readme-stamp-box" :style="{ backgroundColor: polarity.surfaceHex }">
              <AlmanacStamp
                :size="32"
                :primary-color="polarity.primaryHex"
                :accent-color="polarity.accentHex"
                aria-label="Selo ET no banner do repositório"
              />
            </div>
            <div class="readme-copy">
              <p class="readme-title">
                <span>{{ siteName }}</span>
                <span
                  class="wordmark-block"
                  :style="{ backgroundColor: polarity.accentHex }"
                  aria-hidden="true"
                />
              </p>
              <p class="readme-desc" :style="{ color: polarity.mutedHex }">
                Almanaque comunitário de tecnologia em Markdown e pull request.
              </p>
            </div>
          </div>

          <div class="readme-meta" :style="{ backgroundColor: polarity.surfaceHex }">
            <span class="readme-repo">{{ siteRepo }}</span>
            <span class="readme-count">{{ stats.totalEvents }} eventos no acervo</span>
          </div>
        </div>
      </article>
    </div>

    <!-- 5. Embedded live site preview with Claro / Escuro toggle -->
    <article data-ui class="kit-preview-shell" aria-label="Prévia viva do site Eventos Tech">
      <div class="preview-toolbar">
        <div class="preview-toolbar-copy">
          <p class="preview-toolbar-title">Prévia do site ao vivo · polaridade {{ polarity.label }}</p>
          <p class="preview-toolbar-note">
            Cabeçalho apenas com wordmark tipográfico, barra de mês aderente e dois cartões reais.
          </p>
        </div>
        <div class="preview-toggle-group" role="group" aria-label="Alternar tema da prévia do site">
          <button
            type="button"
            class="preview-toggle-btn"
            :class="{ 'is-active': previewTheme === 'light' }"
            :aria-pressed="previewTheme === 'light'"
            @click="previewTheme = 'light'"
          >
            Claro
          </button>
          <button
            type="button"
            class="preview-toggle-btn"
            :class="{ 'is-active': previewTheme === 'dark' }"
            :aria-pressed="previewTheme === 'dark'"
            @click="previewTheme = 'dark'"
          >
            Escuro
          </button>
        </div>
      </div>

      <div
        class="site-preview"
        :class="previewTheme === 'dark' ? 'is-dark' : 'is-light'"
      >
        <!-- Site header: pure wordmark, NO icon -->
        <header
          class="site-header"
          :class="{ 'is-pine-header': polarity.id === 'pinheiro' }"
        >
          <span class="site-wordmark">
            <span>{{ siteName }}</span>
            <span class="wordmark-block site-wordmark-block" aria-hidden="true" />
          </span>

          <div class="site-nav">
            <span class="site-nav-item">Calendário</span>
            <span class="site-nav-item">Sobre</span>
            <span class="site-nav-cta">Enviar evento</span>
          </div>
        </header>

        <!-- Sticky month bar -->
        <div class="site-month-bar">
          <span class="site-month-title">Dezembro de 2026</span>
          <span class="site-month-count">{{ stats.upcoming }} próximos no Brasil</span>
        </div>

        <!-- Two real event cards: 1 banner card + 1 text-only card -->
        <div class="site-cards-grid">
          <div v-if="bannerEvent" class="site-event-card is-banner-card">
            <img
              v-if="bannerEvent.localBanner"
              :src="bannerEvent.localBanner"
              :alt="bannerEvent.bannerAlt ?? bannerEvent.name"
              width="1400"
              height="733"
              class="site-card-img"
            >
            <div class="site-card-body">
              <div class="site-card-top">
                <time class="site-card-date">{{ bannerEvent.dateLabel }}</time>
                <span class="site-card-status">{{ bannerEvent.statusLabel }}</span>
              </div>
              <p class="site-card-name">{{ bannerEvent.name }}</p>
              <p class="site-card-place">
                {{ bannerEvent.placeLabel }} · {{ bannerEvent.formatLabel }}
              </p>
            </div>
          </div>

          <div v-if="textEvent" class="site-event-card is-text-card">
            <div class="site-card-body">
              <div class="site-card-top">
                <time class="site-card-date">{{ textEvent.dateLabel }}</time>
                <span class="site-card-status">{{ textEvent.statusLabel }}</span>
              </div>
              <p class="site-card-name">{{ textEvent.name }}</p>
              <p class="site-card-place">
                {{ textEvent.placeLabel }} · {{ textEvent.formatLabel }}
              </p>
              <p class="site-card-excerpt">{{ textEvent.excerpt }}</p>
            </div>
          </div>
        </div>
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import type { PrototypeEventItem, PrototypeStats } from '../types'
import AlmanacStamp from './AlmanacStamp.vue'
import type { PolaritySpec } from './brandData'

const props = defineProps<{
  events: PrototypeEventItem[]
  stats: PrototypeStats
  polarity: PolaritySpec
  siteName: string
  siteDomain: string
  siteRepo: string
}>()

const previewTheme = ref<'light' | 'dark'>(props.polarity.id === 'noite' ? 'dark' : 'light')

watch(
  () => props.polarity.id,
  (nextId) => {
    if (nextId === 'noite') {
      previewTheme.value = 'dark'
    }
    else if (nextId === 'dia' || nextId === 'pb') {
      previewTheme.value = 'light'
    }
  },
)

const bannerEvent = computed<PrototypeEventItem | undefined>(() =>
  props.events.find(item => Boolean(item.localBanner)) ?? props.events[0],
)

const textEvent = computed<PrototypeEventItem | undefined>(() => {
  const withoutBanner = props.events.find(item => !item.localBanner)
  if (withoutBanner) return withoutBanner
  const fallback = props.events.find(item => item.path !== bannerEvent.value?.path)
  return fallback ?? props.events[0]
})
</script>

<style scoped>
.kit-stack {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.kit-top-grid,
.kit-media-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.kit-card {
  background-color: #f6f7f6;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.kit-label {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: #424d47;
}

/* Browser tab */
.browser-chrome {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.browser-tab {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  max-width: 100%;
}

.browser-tab-title {
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.browser-url {
  padding: 8px 12px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

/* Avatar */
.avatar-row {
  display: flex;
  align-items: center;
  gap: 16px;
}

.avatar-square {
  width: 88px;
  height: 88px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.avatar-handle {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #111613;
}

.avatar-spec {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: #424d47;
}

/* OG Card */
.og-card {
  aspect-ratio: 1200 / 630;
  padding: 22px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
}

.og-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.og-domain {
  font-size: 13px;
  font-weight: 500;
}

.og-pill {
  padding: 4px 10px;
  font-size: 13px;
  font-weight: 600;
}

.og-center {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.og-wordmark {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: clamp(32px, 3vw, 44px);
  font-weight: 700;
  line-height: 0.95;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
}

.og-lead {
  margin: 0;
  font-size: 14px;
  line-height: 1.45;
  max-width: 44ch;
}

.og-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding: 12px 14px;
}

.og-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.og-stat-num {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 24px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  -webkit-font-smoothing: none;
}

.og-stat-txt {
  font-size: 13px;
}

/* README Banner */
.readme-banner {
  padding: 22px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 20px;
  min-height: 240px;
}

.readme-brand {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.readme-stamp-box {
  width: 56px;
  height: 56px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.readme-copy {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.readme-title {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 32px;
  font-weight: 700;
  line-height: 1;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
}

.readme-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
}

.readme-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 14px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.readme-repo {
  font-weight: 600;
}

.wordmark-block {
  display: inline-block;
  width: 0.22em;
  height: 0.22em;
  flex-shrink: 0;
}

/* Embedded Site Preview */
.kit-preview-shell {
  background-color: #f6f7f6;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.preview-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.preview-toolbar-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.preview-toolbar-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #111613;
}

.preview-toolbar-note {
  margin: 0;
  font-size: 13px;
  color: #424d47;
}

.preview-toggle-group {
  display: inline-flex;
  gap: 6px;
  background-color: #dce1dc;
  padding: 4px;
}

.preview-toggle-btn {
  font-family: inherit;
  min-width: 72px;
  min-height: 44px;
  padding: 0 14px;
  border: 0;
  background-color: transparent;
  color: #111613;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 160ms ease, color 160ms ease;
}

.preview-toggle-btn.is-active {
  background-color: #0f6b4a;
  color: #f6f7f6;
}

.site-preview {
  --sp-ground: #f6f7f6;
  --sp-surface: #eaece9;
  --sp-surface-deep: #dce1dc;
  --sp-ink: #111613;
  --sp-muted: #424d47;
  --sp-accent: #0f6b4a;
  --sp-on-accent: #f6f7f6;

  background-color: var(--sp-ground);
  color: var(--sp-ink);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.site-preview.is-dark {
  --sp-ground: #0d1210;
  --sp-surface: #161f1b;
  --sp-surface-deep: #202d27;
  --sp-ink: #f1f5f2;
  --sp-muted: #a3b3aa;
  --sp-accent: #4ade9e;
  --sp-on-accent: #0d1210;
}

.site-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 12px 16px;
  background-color: var(--sp-surface);
}

.site-header.is-pine-header {
  background-color: #0f6b4a;
  color: #f6f7f6;
}

.site-header.is-pine-header .site-wordmark-block {
  background-color: #a7f3d0;
}

.site-header.is-pine-header .site-nav-item {
  color: #f6f7f6;
}

.site-header.is-pine-header .site-nav-cta {
  background-color: #f6f7f6;
  color: #0a4f36;
}

.site-wordmark {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 28px;
  font-weight: 700;
  line-height: 1;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
}

.site-wordmark-block {
  background-color: var(--sp-accent);
}

.site-nav {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.site-nav-item {
  font-size: 14px;
  font-weight: 500;
  color: var(--sp-muted);
}

.site-nav-cta {
  display: inline-flex;
  align-items: center;
  padding: 8px 14px;
  background-color: var(--sp-accent);
  color: var(--sp-on-accent);
  font-size: 13px;
  font-weight: 600;
}

.site-month-bar {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 16px;
  background-color: var(--sp-surface-deep);
}

.site-month-title {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.1;
  -webkit-font-smoothing: none;
}

.site-month-count {
  font-size: 13px;
  color: var(--sp-muted);
  font-variant-numeric: tabular-nums;
}

.site-cards-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.site-event-card {
  background-color: var(--sp-surface);
  display: flex;
  flex-direction: column;
}

.site-card-img {
  width: 100%;
  height: 170px;
  object-fit: cover;
  display: block;
}

.site-card-body {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.site-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.site-card-date {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 20px;
  font-weight: 700;
  line-height: 1;
  color: var(--sp-accent);
  font-variant-numeric: tabular-nums;
  -webkit-font-smoothing: none;
}

.site-card-status {
  padding: 4px 10px;
  background-color: var(--sp-surface-deep);
  color: var(--sp-ink);
  font-size: 13px;
  font-weight: 600;
}

.site-card-name {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.05;
  -webkit-font-smoothing: none;
}

.site-card-place {
  margin: 0;
  font-size: 14px;
  color: var(--sp-muted);
}

.site-card-excerpt {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--sp-ink);
}

@media (max-width: 900px) {
  .kit-top-grid,
  .kit-media-grid,
  .site-cards-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 520px) {
  .kit-card,
  .kit-preview-shell {
    padding: 14px;
  }

  .og-card {
    aspect-ratio: auto;
    min-height: 220px;
  }

  .og-stats {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
