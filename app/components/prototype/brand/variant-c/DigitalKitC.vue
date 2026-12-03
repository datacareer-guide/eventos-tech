<template>
  <div class="kit-grid">
    <!-- 1. Browser tab with 16px BadgeEmblem -->
    <article data-ui data-reveal class="kit-card" aria-label="Aba do navegador com favicon 16 pixels">
      <p class="kit-label">Aba do navegador (16×16 px)</p>
      <div class="browser-chrome">
        <div class="browser-tab">
          <BadgeEmblem :size="16" frame-color="#111113" beacon-color="#b81d38" decorative />
          <span class="browser-tab-title">Eventos Tech · Dezembro de 2026</span>
        </div>
        <div class="browser-bar">
          <span class="browser-url">{{ siteUrl }}</span>
        </div>
      </div>
    </article>

    <!-- 2. GitHub / social square avatar -->
    <article data-ui data-reveal class="kit-card" aria-label="Avatar quadrado para GitHub e redes">
      <p class="kit-label">Avatar quadrado (GitHub e redes)</p>
      <div class="avatar-stage">
        <div class="avatar-square">
          <BadgeEmblem :size="56" frame-color="#f9fafb" beacon-color="#ff6b81" decorative />
        </div>
        <div class="avatar-meta">
          <p class="avatar-handle">@eventos-tech</p>
          <p class="avatar-note">Fundo Auditório #111113 com farol #ff6b81</p>
        </div>
      </div>
    </article>

    <!-- 3. GitHub README banner -->
    <article data-ui data-reveal class="kit-card kit-card-wide" aria-label="Banner de README no GitHub">
      <p class="kit-label">Banner README · {{ repoSlug }}</p>
      <div class="readme-banner">
        <div class="readme-left">
          <BadgeEmblem :size="48" frame-color="#f9fafb" beacon-color="#ff6b81" decorative />
          <div class="readme-copy">
            <p class="readme-title">Eventos Tech</p>
            <p class="readme-sub">
              Calendário aberto de conferências e encontros presenciais de tecnologia no Brasil.
            </p>
          </div>
        </div>
        <div class="readme-right">
          <span class="readme-pill">PRs abertos</span>
          <span class="readme-repo">{{ repoSlug }}</span>
        </div>
      </div>
    </article>

    <!-- 4. Embedded live site preview with Claro / Escuro toggle -->
    <article data-ui data-reveal class="kit-card kit-card-wide" aria-label="Prévia embarcada do site com alternância de tema">
      <div class="preview-toolbar">
        <p class="kit-label">Prévia embarcada do site</p>
        <div class="preview-toggle-group" role="group" aria-label="Tema da prévia do site">
          <button
            type="button"
            class="preview-toggle-btn"
            :class="{ 'is-active': !previewDark }"
            :aria-pressed="!previewDark"
            @click="previewDark = false"
          >
            Claro
          </button>
          <button
            type="button"
            class="preview-toggle-btn"
            :class="{ 'is-active': previewDark }"
            :aria-pressed="previewDark"
            @click="previewDark = true"
          >
            Escuro
          </button>
        </div>
      </div>

      <div class="site-shell" :class="{ 'is-dark': previewDark }">
        <div class="site-header">
          <div class="site-brand">
            <BadgeEmblem
              :size="24"
              :frame-color="previewDark ? '#f9fafb' : '#111113'"
              :beacon-color="previewDark ? '#ff6b81' : '#b81d38'"
              decorative
            />
            <span class="site-wordmark">Eventos Tech</span>
          </div>

          <div class="site-nav" aria-label="Navegação simulada">
            <span class="site-nav-item is-current">Eventos</span>
            <span class="site-nav-item">Calendário</span>
            <span class="site-nav-cta">Submeter</span>
          </div>
        </div>

        <div class="site-month-bar">
          <span class="site-month-text">Dezembro de 2026</span>
          <span class="site-month-count tabular-nums">2 destaques reais</span>
        </div>

        <div class="site-list">
          <!-- Banner event card -->
          <div class="site-banner-card">
            <img
              v-if="bannerEvent.localBanner"
              :src="bannerEvent.localBanner"
              :alt="bannerEvent.bannerAlt ?? bannerEvent.name"
              width="480"
              height="252"
              class="site-banner-img"
            >
            <div class="site-banner-body">
              <div class="site-row-top">
                <span class="site-row-date tabular-nums">{{ bannerEvent.dateLabel }}</span>
                <span class="site-row-status">{{ bannerEvent.statusLabel }}</span>
              </div>
              <p class="site-row-title">{{ bannerEvent.name }}</p>
              <p class="site-row-place">{{ bannerEvent.placeLabel }} · {{ bannerEvent.formatLabel }}</p>
            </div>
          </div>

          <!-- Text-only event card -->
          <div class="site-text-card">
            <div class="site-row-top">
              <span class="site-row-date tabular-nums">{{ textEvent.dateLabel }}</span>
              <span class="site-row-status is-secondary">{{ textEvent.statusLabel }}</span>
            </div>
            <p class="site-row-title">{{ textEvent.name }}</p>
            <p class="site-row-place">{{ textEvent.placeLabel }} · {{ textEvent.formatLabel }}</p>
            <p class="site-row-excerpt">{{ textEvent.excerpt }}</p>
          </div>
        </div>
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import BadgeEmblem from './BadgeEmblem.vue'
import { SITE_PREVIEW_EVENT_PATH } from './brandData'
import { BRAND_SITE, type PrototypeEventItem } from '../types'

const props = defineProps<{
  events: PrototypeEventItem[]
}>()

const previewDark = ref(false)
const siteUrl = BRAND_SITE.url
const repoSlug = BRAND_SITE.repo

const FALLBACK_BANNER: PrototypeEventItem = {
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
  categories: ['Engenharia'],
  isFree: false,
  hasOpenCfp: false,
  cfpEndDate: null,
  ticketsAvailable: true,
  statusLabel: 'Ingressos à venda',
  localBanner: '/prototype/brand/tdc-poa-2026.jpg',
  bannerAlt: 'Capa TDC Experience Porto Alegre 2026',
  excerpt: 'Trilhas presenciais de desenvolvimento em Porto Alegre.',
  sourceUrl: null,
}

const FALLBACK_TEXT: PrototypeEventItem = {
  path: '/events/2026/307-temporary-security-conference-2026',
  name: '307 Temporary Security Conference 2026',
  startDate: '2026-12-12',
  endDate: '2026-12-12',
  dateLabel: '12 de dezembro de 2026',
  monthLabel: 'Dezembro de 2026',
  city: 'São Paulo',
  state: 'SP',
  placeLabel: 'São Paulo, SP',
  venue: null,
  format: 'in-person',
  formatLabel: 'Presencial',
  categories: ['Segurança'],
  isFree: true,
  hasOpenCfp: false,
  cfpEndDate: null,
  ticketsAvailable: false,
  statusLabel: 'Gratuito',
  localBanner: null,
  bannerAlt: null,
  excerpt: 'Encontro comunitário de segurança ofensiva e defensiva em São Paulo.',
  sourceUrl: null,
}

const bannerEvent = computed<PrototypeEventItem>(() => {
  const preferred = props.events.find(
    item => item.path === SITE_PREVIEW_EVENT_PATH && Boolean(item.localBanner),
  )
  return preferred ?? props.events.find(item => Boolean(item.localBanner)) ?? FALLBACK_BANNER
})

const textEvent = computed<PrototypeEventItem>(() => {
  const withoutBanner = props.events.find(item => !item.localBanner && item.path !== bannerEvent.value.path)
  if (withoutBanner) return withoutBanner
  const distinct = props.events.find(item => item.path !== bannerEvent.value.path)
  return distinct ?? FALLBACK_TEXT
})
</script>

<style scoped>
.kit-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.kit-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  background-color: #efeff1;
  color: #111113;
  border: 2px solid #111113;
}

.kit-card-wide {
  grid-column: 1 / -1;
}

.kit-label {
  margin: 0;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  font-weight: 700;
  color: #111113;
}

.browser-chrome {
  display: flex;
  flex-direction: column;
  background-color: #e2e2e6;
  padding: 10px 10px 0;
}

.browser-tab {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  max-width: 100%;
  padding: 10px 14px;
  background-color: #fafafa;
  color: #111113;
}

.browser-tab-title {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  font-weight: 700;
  color: #111113;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.browser-bar {
  padding: 10px 14px;
  background-color: #fafafa;
  border-top: 2px solid #e2e2e6;
}

.browser-url {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  color: #46464f;
  word-break: break-all;
}

.avatar-stage {
  display: flex;
  align-items: center;
  gap: 16px;
}

.avatar-square {
  display: grid;
  place-items: center;
  width: 88px;
  height: 88px;
  flex-shrink: 0;
  background-color: #111113;
}

.avatar-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.avatar-handle {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 22px;
  font-weight: 700;
  color: #111113;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.avatar-note {
  margin: 0;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  color: #46464f;
}

.readme-banner {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 20px;
  background-color: #111113;
  color: #f9fafb;
}

.readme-left {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
  flex: 1 1 320px;
}

.readme-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.readme-title {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 28px;
  font-weight: 700;
  line-height: 1;
  color: #f9fafb;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.readme-sub {
  margin: 0;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  line-height: 1.45;
  color: #a6a6b2;
}

.readme-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.readme-pill {
  padding: 4px 10px;
  background-color: #ff6b81;
  color: #111113;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  font-weight: 700;
}

.readme-repo {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  color: #f9fafb;
}

.preview-toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.preview-toggle-group {
  display: inline-flex;
  gap: 8px;
}

.preview-toggle-btn {
  min-height: 44px;
  padding: 8px 16px;
  background-color: #fafafa;
  color: #111113;
  border: 2px solid #111113;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 150ms ease-out, color 150ms ease-out;
}

.preview-toggle-btn.is-active {
  background-color: #b81d38;
  color: #fafafa;
  border-color: #b81d38;
}

.preview-toggle-btn:focus-visible {
  outline: 2px solid #b81d38;
  outline-offset: 2px;
}

.site-shell {
  --shell-ground: #fafafa;
  --shell-surface: #efeff1;
  --shell-deep: #e2e2e6;
  --shell-ink: #111113;
  --shell-muted: #46464f;
  --shell-accent: #b81d38;
  --shell-on-accent: #fafafa;

  display: flex;
  flex-direction: column;
  background-color: var(--shell-ground);
  color: var(--shell-ink);
  border: 2px solid #111113;
  transition: background-color 180ms ease-out, color 180ms ease-out;
}

.site-shell.is-dark {
  --shell-ground: #111113;
  --shell-surface: #1b1b1f;
  --shell-deep: #26262c;
  --shell-ink: #f9fafb;
  --shell-muted: #a6a6b2;
  --shell-accent: #ff6b81;
  --shell-on-accent: #111113;
}

.site-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  background-color: var(--shell-ground);
  border-bottom: 2px solid var(--shell-deep);
}

.site-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.site-wordmark {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 22px;
  font-weight: 700;
  line-height: 1;
  color: var(--shell-ink);
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.site-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
}

.site-nav-item {
  color: var(--shell-muted);
}

.site-nav-item.is-current {
  color: var(--shell-ink);
  font-weight: 700;
}

.site-nav-cta {
  padding: 6px 12px;
  background-color: var(--shell-accent);
  color: var(--shell-on-accent);
  font-weight: 700;
}

.site-month-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background-color: var(--shell-surface);
}

.site-month-text {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 22px;
  font-weight: 700;
  color: var(--shell-ink);
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.site-month-count {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  color: var(--shell-muted);
}

.site-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding: 16px;
}

.site-banner-card,
.site-text-card {
  display: flex;
  flex-direction: column;
  background-color: var(--shell-surface);
  overflow: hidden;
}

.site-banner-img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1200 / 630;
  object-fit: cover;
}

.site-banner-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
}

.site-text-card {
  justify-content: space-between;
  gap: 8px;
  padding: 14px;
}

.site-row-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.site-row-date {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  font-weight: 700;
  color: var(--shell-muted);
}

.site-row-status {
  padding: 3px 8px;
  background-color: var(--shell-accent);
  color: var(--shell-on-accent);
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  font-weight: 700;
}

.site-row-status.is-secondary {
  background-color: #146c43;
  color: #fafafa;
}

.site-shell.is-dark .site-row-status.is-secondary {
  background-color: #5ce09e;
  color: #111113;
}

.site-row-title {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.08;
  color: var(--shell-ink);
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.site-row-place {
  margin: 0;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  color: var(--shell-ink);
}

.site-row-excerpt {
  margin: 0;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 13px;
  line-height: 1.45;
  color: var(--shell-muted);
}

@media (max-width: 760px) {
  .kit-grid,
  .site-list {
    grid-template-columns: minmax(0, 1fr);
  }

  .readme-right {
    align-items: flex-start;
  }
}
</style>
