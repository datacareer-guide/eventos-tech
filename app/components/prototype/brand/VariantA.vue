<template>
  <div ref="rootEl" class="va-root">
    <!-- 1. Hero: two-by-two-board -->
    <header id="topo" class="va-hero-wrap">
      <div class="va-hero-topbar">
        <div class="va-hero-stamp-tile" aria-hidden="true">
          <AlmanacStamp
            :size="32"
            primary-color="#f1f5f2"
            accent-color="#4ade9e"
            aria-label="Selo ET 32 por 32"
          />
        </div>

        <nav class="va-hero-nav-tile" aria-label="Seções do guia de marca">
          <a href="#marca" class="va-nav-link">Marca</a>
          <a href="#cores" class="va-nav-link">Cores</a>
          <a href="#kit-digital" class="va-nav-link">Kit digital</a>
          <a href="#emenda-design" class="va-nav-link">DESIGN.md</a>
        </nav>

        <div class="va-hero-actions">
          <a href="#kit-digital" class="va-hero-cta">
            Abrir o kit digital
          </a>
          <a href="#marca" class="va-hero-cta-quiet">
            Explorar almanaque
          </a>
        </div>
      </div>

      <div class="va-hero-board">
        <div class="va-hero-title-tile">
          <h1 class="va-h1">
            {{ BRAND_SITE.name }}<span class="va-wordmark-dot" aria-hidden="true" />
          </h1>
          <p class="va-hero-sub">
            Guia de marca do almanaque aberto da comunidade tech brasileira, revisado em pull request.
          </p>
        </div>

        <figure v-if="heroPhotoTop" class="va-hero-photo-tile" data-reveal>
          <img
            :src="heroPhotoTop.src"
            :alt="heroPhotoTop.alt"
            :width="imageDimensions(heroPhotoTop.src).width"
            :height="imageDimensions(heroPhotoTop.src).height"
            class="va-hero-img"
          >
        </figure>

        <figure v-if="heroPhotoBottom" class="va-hero-photo-tile va-hero-photo-secondary" data-reveal>
          <img
            :src="heroPhotoBottom.src"
            :alt="heroPhotoBottom.alt"
            :width="imageDimensions(heroPhotoBottom.src).width"
            :height="imageDimensions(heroPhotoBottom.src).height"
            class="va-hero-img"
          >
        </figure>

        <div class="va-hero-split-tile">
          <div class="va-statement-dark" data-reveal>
            <p class="va-statement-text">
              Cabeçalho em wordmark tipográfico puro e selo 16×16 restrito ao favicon.
            </p>
          </div>
          <div class="va-statement-pine" data-reveal>
            <p class="va-statement-text">
              {{ stats.upcoming }} eventos próximos em {{ stats.cities }} cidades e {{ stats.openCfp }} CFPs abertos.
            </p>
          </div>
        </div>
      </div>
    </header>

    <main>
      <!-- 2. Live Thing: Mesa de Polaridades do Almanaque (42% Editorial Axis) -->
      <section id="marca" class="va-section va-ground">
        <div class="va-axis-grid">
          <div class="va-axis-left" data-reveal>
            <h2 class="va-h2">Mesa de polaridades</h2>
            <p class="va-body">
              Teste o sistema em quatro fundos reais. Cada seleção recalcula o contraste WCAG em tempo real e atualiza o kit digital e a prévia do site abaixo.
            </p>

            <div class="va-control-block">
              <p class="va-control-label">Polaridade de fundo</p>
              <div class="va-btn-grid" role="group" aria-label="Selecionar polaridade de fundo">
                <button
                  v-for="item in POLARITIES"
                  :key="item.id"
                  type="button"
                  class="va-pill-btn"
                  :class="{ 'is-active': selectedPolarityId === item.id }"
                  :aria-pressed="selectedPolarityId === item.id"
                  @click="selectedPolarityId = item.id"
                >
                  <span
                    class="va-swatch-dot"
                    :style="{ backgroundColor: item.bgHex }"
                    aria-hidden="true"
                  />
                  <span>{{ item.label }} {{ item.hexBadge }}</span>
                </button>
              </div>
            </div>

            <div class="va-control-block">
              <p class="va-control-label">Escala de aplicação</p>
              <div class="va-btn-grid" role="group" aria-label="Selecionar escala da marca">
                <button
                  v-for="scale in STAMP_SCALES"
                  :key="scale.id"
                  type="button"
                  class="va-pill-btn"
                  :class="{ 'is-active': selectedScaleId === scale.id }"
                  :aria-pressed="selectedScaleId === scale.id"
                  @click="selectedScaleId = scale.id"
                >
                  {{ scale.label }}
                </button>
              </div>
            </div>

            <div class="va-wcag-readout">
              <div class="va-wcag-metric">
                <span class="va-wcag-label">Contraste tinta / fundo</span>
                <span class="va-wcag-value">
                  {{ primaryContrastText }} · {{ primaryGrade }}
                </span>
              </div>
              <div class="va-wcag-metric">
                <span class="va-wcag-label">Contraste acento / fundo</span>
                <span class="va-wcag-value">
                  {{ accentContrastText }} · {{ accentGrade }}
                </span>
              </div>
              <p class="va-wcag-spec">
                {{ activeScale.contextNote }}
              </p>
            </div>
          </div>

          <div class="va-axis-right" data-reveal>
            <div
              class="va-mesa-stage"
              :style="{
                backgroundColor: activePolarity.bgHex,
                color: activePolarity.primaryHex,
              }"
            >
              <div class="va-mesa-meta">
                <span>{{ activePolarity.label }} · {{ activePolarity.bgHex }}</span>
                <span :style="{ color: activePolarity.mutedHex }">{{ activeScale.label }}</span>
              </div>

              <div class="va-mesa-center">
                <div v-if="activeScale.isWordmark" class="va-mesa-wordmark">
                  <span>{{ BRAND_SITE.name }}</span>
                  <span
                    class="va-wordmark-dot"
                    :style="{ backgroundColor: activePolarity.accentHex }"
                    aria-hidden="true"
                  />
                </div>
                <div v-else class="va-mesa-stamp-wrap">
                  <AlmanacStamp
                    :size="activeScale.pixelSize"
                    :primary-color="activePolarity.primaryHex"
                    :accent-color="activePolarity.accentHex"
                    :aria-label="`Selo ET em ${activeScale.pixelSize} pixels na polaridade ${activePolarity.label}`"
                  />
                  <span class="va-mesa-dims" :style="{ color: activePolarity.mutedHex }">
                    {{ activeScale.pixelSize }} × {{ activeScale.pixelSize }} px
                  </span>
                </div>
              </div>

              <p class="va-mesa-usage" :style="{ color: activePolarity.mutedHex }">
                {{ activePolarity.usageNote }}
              </p>
            </div>

            <div class="va-mesa-chips">
              <div class="va-chip-card">
                <span class="va-chip-swatch" :style="{ backgroundColor: activePolarity.bgHex }" aria-hidden="true" />
                <span class="va-chip-key">Fundo</span>
                <span class="va-chip-hex">{{ activePolarity.bgHex }}</span>
              </div>
              <div class="va-chip-card">
                <span class="va-chip-swatch" :style="{ backgroundColor: activePolarity.primaryHex }" aria-hidden="true" />
                <span class="va-chip-key">Tinta</span>
                <span class="va-chip-hex">{{ activePolarity.primaryHex }}</span>
              </div>
              <div class="va-chip-card">
                <span class="va-chip-swatch" :style="{ backgroundColor: activePolarity.accentHex }" aria-hidden="true" />
                <span class="va-chip-key">Acento</span>
                <span class="va-chip-hex">{{ activePolarity.accentHex }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. Aposentadoria do Calendário Antigo -->
      <section class="va-section va-surface">
        <div class="va-axis-grid">
          <div class="va-axis-left" data-reveal>
            <h2 class="va-h2">Aposentadoria do calendário</h2>
            <p class="va-body">
              O pictograma genérico de calendário competia com a força do título em PixelOperator. Na direção Almanaque, o cabeçalho usa apenas o wordmark tipográfico, e o selo 16×16 fica reservado para favicon e avatar.
            </p>
          </div>

          <div class="va-axis-right va-retire-grid">
            <article class="va-retire-card va-retire-old" data-reveal>
              <div class="va-retire-pairs">
                <div class="va-retire-swatch va-swatch-light">
                  <RetiredCalendarMark
                    :size="48"
                    frame-color="#111613"
                    spark-color="#0f5c78"
                  />
                  <span class="va-retire-mode">Claro</span>
                </div>
                <div class="va-retire-swatch va-swatch-dark">
                  <RetiredCalendarMark
                    :size="48"
                    frame-color="#f1f5f2"
                    spark-color="#7dd3fc"
                  />
                  <span class="va-retire-mode va-mode-dark">Escuro</span>
                </div>
              </div>
              <p class="va-retire-tag">Aposentado · public/img/logo-mark.svg</p>
              <p class="va-retire-desc">
                Ícone genérico de folhinha repetido ao lado do título em cada página.
              </p>
            </article>

            <article class="va-retire-card va-retire-new" data-reveal>
              <div class="va-retire-lockup">
                <span class="va-retire-wordmark">
                  {{ BRAND_SITE.name }}<span class="va-wordmark-dot" aria-hidden="true" />
                </span>
              </div>
              <p class="va-retire-tag">Novo sistema · Wordmark + Selo ET</p>
              <div class="va-retire-pairs">
                <div class="va-retire-swatch va-swatch-light">
                  <AlmanacStamp
                    :size="48"
                    primary-color="#111613"
                    accent-color="#0f6b4a"
                    aria-label="Selo ET novo em fundo claro"
                  />
                  <span class="va-retire-mode">Favicon claro</span>
                </div>
                <div class="va-retire-swatch va-swatch-dark">
                  <AlmanacStamp
                    :size="48"
                    primary-color="#f1f5f2"
                    accent-color="#4ade9e"
                    aria-label="Selo ET novo em fundo escuro"
                  />
                  <span class="va-retire-mode va-mode-dark">Favicon escuro</span>
                </div>
              </div>
              <p class="va-retire-desc">
                Cabeçalho limpo com autoridade tipográfica; selo ET apenas em 16×16 e avatares.
              </p>
            </article>
          </div>
        </div>
      </section>

      <!-- 4. Faixa da Cena Brasileira (showcase-band-of-unequal-panels) -->
      <section class="va-section-band va-ground">
        <div class="va-band-head" data-reveal>
          <div class="va-band-axis">
            <h2 class="va-h2">Cena brasileira real</h2>
            <p class="va-body">
              Fotografias reais da comunidade brasileira convivem em faixa contínua com o Pinheiro Floresta e a tipografia monoespaçada.
            </p>
          </div>
        </div>

        <div class="va-unequal-band">
          <figure
            v-for="(photo, index) in showcasePhotos"
            :key="photo.src"
            class="va-band-panel"
            :class="`va-panel-${index}`"
            data-reveal
          >
            <img
              :src="photo.src"
              :alt="photo.alt"
              :width="imageDimensions(photo.src).width"
              :height="imageDimensions(photo.src).height"
              class="va-band-img"
            >
            <figcaption v-if="index === 0" class="va-band-overlay">
              <span class="va-band-overlay-title">{{ photo.eventName }}</span>
              <span class="va-band-overlay-place">{{ photo.city }} · {{ photo.dateLabel }}</span>
            </figcaption>
          </figure>
        </div>

        <p class="va-band-caption" data-reveal>
          {{ showcaseCaption }}
        </p>
      </section>

      <!-- 5. Paleta Light + Dark Pareada -->
      <section id="cores" class="va-section va-surface">
        <div class="va-axis-grid">
          <div class="va-axis-left" data-reveal>
            <h2 class="va-h2">Paleta Floresta pareada</h2>
            <p class="va-body">
              Todo token semântico nasce em par claro e escuro com contraste verificado em WCAG AA ou AAA. Superfícies separam conteúdo sem bordas decorativas.
            </p>
          </div>

          <div class="va-axis-right" data-reveal>
            <div class="va-table-scroll">
              <table class="va-palette-table">
                <thead>
                  <tr>
                    <th scope="col">Token</th>
                    <th scope="col">Claro</th>
                    <th scope="col">Escuro</th>
                    <th scope="col">Contraste</th>
                    <th scope="col">Uso</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in PALETTE_ROWS" :key="row.token">
                    <td class="va-td-token">
                      <code>{{ row.token }}</code>
                    </td>
                    <td class="va-td-light">
                      <span class="va-cell-label">Claro</span>
                      <span class="va-td-swatch">
                        <span
                          class="va-swatch-box"
                          :style="{ backgroundColor: row.lightHex }"
                          aria-hidden="true"
                        />
                        <span>{{ row.lightHex }}</span>
                      </span>
                    </td>
                    <td class="va-td-dark">
                      <span class="va-cell-label">Escuro</span>
                      <span class="va-td-swatch">
                        <span
                          class="va-swatch-box"
                          :style="{ backgroundColor: row.darkHex }"
                          aria-hidden="true"
                        />
                        <span>{{ row.darkHex }}</span>
                      </span>
                    </td>
                    <td class="va-td-ratio">
                      <span class="va-cell-label">Contraste</span>
                      {{ formatContrast(row.lightHex, row.lightBg) }} / {{ formatContrast(row.darkHex, row.darkBg) }}
                    </td>
                    <td class="va-td-role">
                      <span class="va-cell-label">Uso</span>
                      {{ row.role }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <!-- 6. Tipografia (PixelOperator + IBM Plex Mono exclusivo) -->
      <section class="va-section va-ground">
        <div class="va-axis-grid">
          <div class="va-axis-left" data-reveal>
            <h2 class="va-h2">Escala tipográfica</h2>
            <p class="va-body">
              Apenas duas famílias em toda a interface: PixelOperator para voz editorial a partir de 16px e IBM Plex Mono para leitura contínua, controles e tabelas.
            </p>
          </div>

          <div class="va-axis-right va-type-stack">
            <div
              v-for="(spec, index) in TYPE_SPECIMENS"
              :key="spec.level"
              class="va-type-row"
              :class="index % 2 === 0 ? 'va-type-even' : 'va-type-odd'"
              data-reveal
            >
              <p
                class="va-type-sample"
                :class="{ 'va-is-pixel': spec.isPixel }"
                :style="{ fontSize: `${spec.fontSizePx}px` }"
              >
                {{ spec.sample }}
              </p>
              <div class="va-type-meta">
                <span class="va-type-level">{{ spec.level }}</span>
                <span class="va-type-spec">{{ spec.family }} · {{ spec.sizeLabel }}</span>
              </div>
            </div>

            <!-- Tabular numeral proof with real stats & events -->
            <div class="va-tabular-proof" data-reveal>
              <div class="va-tabular-stats">
                <div class="va-stat-tile">
                  <span class="va-stat-num">{{ stats.totalEvents }}</span>
                  <span class="va-stat-label">Eventos totais</span>
                </div>
                <div class="va-stat-tile">
                  <span class="va-stat-num">{{ stats.upcoming }}</span>
                  <span class="va-stat-label">Próximos com data</span>
                </div>
                <div class="va-stat-tile">
                  <span class="va-stat-num">{{ stats.cities }}</span>
                  <span class="va-stat-label">Cidades ativas</span>
                </div>
                <div class="va-stat-tile">
                  <span class="va-stat-num">{{ stats.openCfp }}</span>
                  <span class="va-stat-label">CFPs abertos</span>
                </div>
              </div>
              <p class="va-tabular-title">Alinhamento tabular com dados reais do repositório</p>

              <div class="va-tabular-events">
                <div v-for="item in tabularSampleEvents" :key="item.path" class="va-tabular-event-row">
                  <time class="va-tabular-date">{{ item.dateLabel }}</time>
                  <span class="va-tabular-name">{{ item.name }}</span>
                  <span class="va-tabular-city">{{ item.placeLabel }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 7. Kit Digital & Preview Real do Site -->
      <section id="kit-digital" class="va-section va-surface">
        <div class="va-axis-grid">
          <div class="va-axis-left" data-reveal>
            <h2 class="va-h2">Kit digital</h2>
            <p class="va-body">
              Aplicações diretas do selo 16×16 e do wordmark em aba de navegador, avatar quadrado, cartão Open Graph, banner de repositório e prévia viva da página inicial.
            </p>
          </div>

          <div class="va-axis-right" data-reveal>
            <DigitalKitA
              :events="events"
              :stats="stats"
              :polarity="activePolarity"
              :site-name="BRAND_SITE.name"
              :site-domain="BRAND_SITE.domain"
              :site-repo="BRAND_SITE.repo"
            />
          </div>
        </div>
      </section>

      <!-- 8. Voz & Regras (features-comparison-set-as-text) -->
      <section class="va-section va-ground">
        <div class="va-voice-header" data-reveal>
          <h2 class="va-h2">Voz e regras</h2>
          <p class="va-body">
            Texto direto em português brasileiro, orientado à ação e sem pontuação exagerada. A coluna recomendada ocupa o bloco sólido em Pinheiro Floresta.
          </p>
        </div>

        <div class="va-voice-table" role="region" aria-label="Comparação de voz editorial Faça versus Evite">
          <div class="va-voice-head-row">
            <div class="va-voice-col-head">Contexto</div>
            <div class="va-voice-col-head is-featured-head">Faça · Almanaque</div>
            <div class="va-voice-col-head">Evite</div>
          </div>

          <div
            v-for="(rule, index) in VOICE_RULES"
            :key="rule.context"
            class="va-voice-row"
            :class="index % 2 === 0 ? 'is-row-even' : 'is-row-odd'"
            data-reveal
          >
            <div class="va-voice-cell va-voice-context">{{ rule.context }}</div>
            <div class="va-voice-cell va-voice-do">
              <span class="va-mobile-col-label">Faça</span>
              <span>{{ rule.doExample }}</span>
            </div>
            <div class="va-voice-cell va-voice-avoid">
              <span class="va-mobile-col-label">Evite</span>
              <span>{{ rule.avoidExample }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 9. Emenda para DESIGN.md -->
      <section id="emenda-design" class="va-section va-surface">
        <div class="va-axis-grid">
          <div class="va-axis-left" data-reveal>
            <h2 class="va-h2">Emenda ao DESIGN.md</h2>
            <p class="va-body">
              Bloco pronto para incorporar a direção Almanaque ao contrato de design do repositório.
            </p>
            <div class="va-copy-actions">
              <button type="button" class="va-copy-btn" @click="copyDesignPatch">
                {{ copied ? 'Emenda copiada' : 'Copiar emenda' }}
              </button>
              <span class="va-copy-status" role="status" aria-live="polite">
                {{ copyStatusMessage }}
              </span>
            </div>
          </div>

          <div class="va-axis-right" data-reveal>
            <pre class="va-code-block"><code>{{ DESIGN_MD_PATCH }}</code></pre>
          </div>
        </div>
      </section>
    </main>

    <!-- Footer: footer-contact-set-large -->
    <footer class="va-footer" data-reveal>
      <div class="va-footer-top">
        <div class="va-footer-notes">
          <p class="va-footer-wordmark">
            {{ BRAND_SITE.name }}<span class="va-wordmark-dot va-footer-dot" aria-hidden="true" />
          </p>
          <p class="va-footer-note">
            Curadoria em arquivo Markdown e pull request · {{ BRAND_SITE.repo }}.
          </p>
        </div>

        <a href="#topo" class="va-footer-top-link">
          Voltar ao topo
        </a>
      </div>

      <div class="va-footer-bottom">
        <p class="va-footer-display-wrap">
          <a
            :href="BRAND_SITE.url"
            target="_blank"
            rel="noopener noreferrer"
            class="va-footer-display-link"
          >
            {{ BRAND_SITE.domain }}
          </a>
        </p>

        <div class="va-footer-meta">
          <div class="va-footer-links">
            <a
              :href="BRAND_SITE.repoUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="va-footer-meta-link"
            >
              Repositório GitHub
            </a>
            <a
              :href="BRAND_SITE.submitUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="va-footer-meta-link"
            >
              Enviar evento
            </a>
          </div>
          <span class="va-footer-credit">Variante A · Almanaque · Seed 202601</span>
          <span class="va-footer-place">Brasil · 2026</span>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { BRAND_SITE, type PrototypeBrandProps } from './types'
import RetiredCalendarMark from './RetiredCalendarMark.vue'
import AlmanacStamp from './variant-a/AlmanacStamp.vue'
import DigitalKitA from './variant-a/DigitalKitA.vue'
import {
  DESIGN_MD_PATCH,
  PALETTE_ROWS,
  POLARITIES,
  STAMP_SCALES,
  TYPE_SPECIMENS,
  VOICE_RULES,
  contrastRatio,
  formatContrast,
  wcagGrade,
  type PolarityId,
  type StampScaleId,
} from './variant-a/brandData'

const props = defineProps<PrototypeBrandProps>()

const rootEl = ref<HTMLElement | null>(null)
const selectedPolarityId = ref<PolarityId>('dia')
const selectedScaleId = ref<StampScaleId>('32')
const copied = ref(false)
const copyStatusMessage = ref('')

const IMAGE_DIMENSIONS: Record<string, { width: number, height: number }> = {
  '/prototype/brand/tdc-poa-2026.jpg': { width: 1200, height: 630 },
  '/prototype/brand/devopsdays-recife-2026.jpg': { width: 2048, height: 700 },
  '/prototype/brand/devfest-santos-2026.jpg': { width: 1399, height: 733 },
  '/prototype/brand/analytics-summit-2026.png': { width: 1400, height: 733 },
  '/prototype/brand/cora-meetup-2026.png': { width: 1400, height: 733 },
  '/prototype/brand/pyladies-sp-2026.jpg': { width: 1200, height: 1200 },
}

function imageDimensions(src: string): { width: number, height: number } {
  return IMAGE_DIMENSIONS[src] ?? { width: 1200, height: 630 }
}

const activePolarity = computed(() =>
  POLARITIES.find(item => item.id === selectedPolarityId.value) ?? POLARITIES[0]!,
)

const activeScale = computed(() =>
  STAMP_SCALES.find(item => item.id === selectedScaleId.value) ?? STAMP_SCALES[1]!,
)

const primaryContrastRatio = computed(() =>
  contrastRatio(activePolarity.value.primaryHex, activePolarity.value.bgHex),
)

const accentContrastRatio = computed(() =>
  contrastRatio(activePolarity.value.accentHex, activePolarity.value.bgHex),
)

const primaryContrastText = computed(() => `${primaryContrastRatio.value.toFixed(2)}:1`)
const accentContrastText = computed(() => `${accentContrastRatio.value.toFixed(2)}:1`)
const primaryGrade = computed(() => wcagGrade(primaryContrastRatio.value))
const accentGrade = computed(() => wcagGrade(accentContrastRatio.value))

const heroPhotoTop = computed(() => props.gallery[0] ?? null)
const heroPhotoBottom = computed(() => props.gallery[1] ?? props.gallery[0] ?? null)
const showcasePhotos = computed(() => props.gallery.slice(0, 4))

const showcaseCaption = computed(() => {
  const names = showcasePhotos.value.map(item => item.eventName).join(' · ')
  return names ? `Registros locais verificados: ${names}.` : 'Registros locais da comunidade brasileira.'
})

const tabularSampleEvents = computed(() => props.events.slice(0, 3))

let copyTimer: ReturnType<typeof setTimeout> | null = null

async function copyDesignPatch(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(DESIGN_MD_PATCH)
      copied.value = true
      copyStatusMessage.value = 'Texto copiado para a área de transferência.'
    }
    catch {
      copied.value = false
      copyStatusMessage.value = 'Seleção manual necessária neste navegador.'
    }
  }
  else {
    copyStatusMessage.value = 'Seleção manual necessária neste navegador.'
  }

  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    copied.value = false
  }, 2400)
}

let revealObserver: IntersectionObserver | null = null
let safetyTimer: ReturnType<typeof setTimeout> | null = null

function revealElement(el: HTMLElement, delayMs: number): void {
  el.style.transitionDelay = `${delayMs}ms`
  el.setAttribute('data-reveal', 'visible')
}

onMounted(() => {
  const container = rootEl.value
  if (!container) return

  const nodes = Array.from(container.querySelectorAll<HTMLElement>('[data-reveal]'))
  if (!nodes.length) return

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reducedMotion || typeof IntersectionObserver === 'undefined') {
    for (const node of nodes) {
      revealElement(node, 0)
    }
    return
  }

  container.classList.add('is-reveal-armed')

  const viewportCutoff = window.innerHeight * 1.05
  let initialBatchIndex = 0
  const deferredNodes: HTMLElement[] = []

  for (const node of nodes) {
    const rect = node.getBoundingClientRect()
    if (rect.top <= viewportCutoff) {
      revealElement(node, initialBatchIndex * 70)
      initialBatchIndex += 1
    }
    else {
      deferredNodes.push(node)
    }
  }

  if (deferredNodes.length) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        let batchIndex = 0
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target instanceof HTMLElement) {
            revealElement(entry.target, batchIndex * 70)
            batchIndex += 1
            revealObserver?.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' },
    )

    for (const node of deferredNodes) {
      revealObserver.observe(node)
    }
  }

  safetyTimer = setTimeout(() => {
    for (const node of nodes) {
      if (node.getAttribute('data-reveal') !== 'visible') {
        revealElement(node, 0)
        revealObserver?.unobserve(node)
      }
    }
  }, 1100)
})

onBeforeUnmount(() => {
  revealObserver?.disconnect()
  if (safetyTimer) clearTimeout(safetyTimer)
  if (copyTimer) clearTimeout(copyTimer)
})
</script>

<style scoped>
.va-root {
  --va-ground: #f6f7f6;
  --va-surface: #eaece9;
  --va-surface-deep: #dce1dc;
  --va-ink: #111613;
  --va-ink-muted: #424d47;
  --va-accent: #0f6b4a;
  --va-accent-strong: #0a4f36;
  --va-on-accent: #f6f7f6;
  --va-dark-ground: #0d1210;
  --va-dark-ink: #f1f5f2;
  --va-dark-accent: #4ade9e;

  background-color: var(--va-ground);
  color: var(--va-ink);
  font-family: "IBM Plex Mono", ui-monospace, monospace;
  overflow-x: clip;
  line-height: 1.5;
}

.va-root :is(button, input, select, textarea, code, pre) {
  font-family: "IBM Plex Mono", ui-monospace, monospace;
}

.va-h1,
.va-h2,
.va-wordmark-font,
.va-is-pixel {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  -webkit-font-smoothing: none;
  -moz-osx-font-smoothing: unset;
  font-variant-ligatures: none;
}

.va-wordmark-dot {
  display: inline-block;
  width: 0.18em;
  height: 0.18em;
  margin-inline-start: 0.12em;
  background-color: var(--va-accent);
  vertical-align: baseline;
}

/* Reveal motion */
.va-root.is-reveal-armed [data-reveal] {
  opacity: 0;
  transform: translateY(14px);
  transition:
    opacity 420ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

.va-root.is-reveal-armed [data-reveal="visible"] {
  opacity: 1;
  transform: translateY(0);
}

/* 1. Hero: two-by-two-board */
.va-hero-wrap {
  background-color: var(--va-surface-deep);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.va-hero-topbar {
  display: grid;
  grid-template-columns: 60px minmax(0, 1fr) auto;
  gap: 8px;
  min-height: 60px;
}

.va-hero-stamp-tile {
  background-color: var(--va-ink);
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60px;
}

.va-hero-nav-tile {
  background-color: var(--va-ground);
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 0 24px;
  flex-wrap: wrap;
}

.va-nav-link {
  color: var(--va-ink);
  text-decoration: none;
  font-size: 15px;
  font-weight: 500;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  transition: color 150ms ease;
}

@media (hover: hover) {
  .va-nav-link:hover {
    color: var(--va-accent);
  }
}

.va-hero-cta {
  background-color: var(--va-accent);
  color: var(--va-on-accent);
  text-decoration: none;
  font-size: 15px;
  font-weight: 600;
  min-height: 44px;
  padding: 0 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  transition: background-color 150ms ease;
}

.va-hero-actions {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: 2px;
}

.va-hero-cta-quiet {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 26px;
  font-size: 13px;
  font-weight: 500;
  color: var(--va-ink-muted);
  text-decoration: underline;
  text-underline-offset: 3px;
  transition: color 150ms ease;
}

@media (hover: hover) {
  .va-hero-cta-quiet:hover {
    color: var(--va-ink);
  }
}

.va-hero-cta-quiet:focus-visible {
  outline: 2px solid var(--va-accent);
  outline-offset: 2px;
}

.va-hero-board {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: minmax(260px, 34svh) minmax(240px, 32svh);
  gap: 8px;
}

.va-hero-title-tile {
  background-color: var(--va-ground);
  padding: 24px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 12px;
}

.va-h1 {
  margin: 0;
  font-size: clamp(52px, 7.6vw, 114px);
  line-height: 0.92;
  letter-spacing: -0.02em;
  color: var(--va-ink);
}

.va-hero-sub {
  margin: 0;
  font-size: 18px;
  line-height: 1.45;
  color: var(--va-ink);
  max-width: 48ch;
}

.va-hero-photo-tile {
  margin: 0;
  background-color: var(--va-ink);
  overflow: hidden;
  position: relative;
}

.va-hero-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  filter: grayscale(1) contrast(1.06);
}

.va-hero-split-tile {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.va-statement-dark {
  background-color: var(--va-ink);
  color: var(--va-dark-ink);
  padding: 24px;
  display: flex;
  align-items: flex-start;
}

.va-statement-pine {
  background-color: var(--va-accent);
  color: var(--va-on-accent);
  padding: 24px;
  display: flex;
  align-items: flex-start;
}

.va-statement-text {
  margin: 0;
  font-size: 18px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}

/* Shared Editorial Sections */
.va-section {
  padding: 88px 24px;
}

.va-section-band {
  padding: 88px 0;
}

.va-ground {
  background-color: var(--va-ground);
}

.va-surface {
  background-color: var(--va-surface);
}

.va-axis-grid {
  display: grid;
  grid-template-columns: minmax(0, 42fr) minmax(0, 58fr);
  gap: 36px;
  align-items: start;
}

.va-axis-left {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.va-axis-right {
  min-width: 0;
}

.va-h2 {
  margin: 0;
  font-size: clamp(28px, 3.3vw, 48px);
  line-height: 1.02;
  color: var(--va-ink);
}

.va-body {
  margin: 0;
  font-size: 16px;
  line-height: 1.6;
  color: var(--va-ink);
  max-width: 62ch;
}

/* 2. Live Mesa */
.va-control-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.va-control-label {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--va-ink-muted);
}

.va-btn-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.va-pill-btn {
  min-height: 44px;
  padding: 8px 14px;
  border: 0;
  background-color: var(--va-surface);
  color: var(--va-ink);
  font-size: 14px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease;
}

@media (hover: hover) {
  .va-pill-btn:hover {
    background-color: var(--va-surface-deep);
  }
}

.va-pill-btn.is-active {
  background-color: var(--va-accent);
  color: var(--va-on-accent);
  font-weight: 600;
}

.va-swatch-dot {
  width: 14px;
  height: 14px;
  display: inline-block;
  flex-shrink: 0;
}

.va-wcag-readout {
  background-color: var(--va-surface);
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.va-wcag-metric {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.va-wcag-label {
  font-size: 14px;
  color: var(--va-ink-muted);
}

.va-wcag-value {
  font-size: 16px;
  font-weight: 700;
  color: var(--va-ink);
  font-variant-numeric: tabular-nums;
}

.va-wcag-spec {
  margin: 4px 0 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--va-ink-muted);
}

.va-mesa-stage {
  min-height: 360px;
  padding: 28px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 24px;
  transition: background-color 180ms ease, color 180ms ease;
}

.va-mesa-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.va-mesa-center {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 140px;
}

.va-mesa-wordmark {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: clamp(38px, 4.4vw, 68px);
  font-weight: 700;
  line-height: 0.95;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.va-mesa-stamp-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.va-mesa-dims {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}

.va-mesa-usage {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  max-width: 54ch;
}

.va-mesa-chips {
  margin-top: 8px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.va-chip-card {
  background-color: var(--va-surface);
  padding: 12px 14px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.va-chip-swatch {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.va-chip-key {
  font-size: 13px;
  color: var(--va-ink-muted);
}

.va-chip-hex {
  margin-inline-start: auto;
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

/* 3. Retirement Comparison */
.va-retire-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.va-retire-card {
  background-color: var(--va-ground);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.va-retire-tag {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--va-ink-muted);
}

.va-retire-pairs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.va-retire-swatch {
  padding: 18px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.va-swatch-light {
  background-color: var(--va-surface);
}

.va-swatch-dark {
  background-color: var(--va-dark-ground);
}

.va-retire-mode {
  font-size: 13px;
  color: var(--va-ink-muted);
}

.va-mode-dark {
  color: #a3b3aa;
}

.va-retire-lockup {
  background-color: var(--va-surface);
  padding: 16px 18px;
}

.va-retire-wordmark {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 32px;
  font-weight: 700;
  line-height: 1;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
  color: var(--va-ink);
}

.va-retire-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--va-ink-muted);
}

/* 4. Showcase Band */
.va-band-head {
  padding: 0 24px 36px;
  display: grid;
  grid-template-columns: minmax(0, 42fr) minmax(0, 58fr);
  gap: 36px;
}

.va-band-axis {
  grid-column: 1 / -1;
  max-width: 62ch;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.va-unequal-band {
  width: 100%;
  height: 58svh;
  min-height: 360px;
  max-height: 560px;
  display: flex;
  gap: 0;
}

.va-band-panel {
  margin: 0;
  position: relative;
  overflow: hidden;
  min-width: 0;
  transition: flex-grow 500ms cubic-bezier(0.22, 1, 0.36, 1);
}

.va-panel-0 {
  flex: 5 1 0%;
}

.va-panel-1 {
  flex: 2 1 0%;
}

.va-panel-2 {
  flex: 3 1 0%;
}

.va-panel-3 {
  flex: 2 1 0%;
}

@media (hover: hover) {
  .va-band-panel:hover {
    flex-grow: 6;
  }
}

.va-band-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.va-band-overlay {
  position: absolute;
  top: 20px;
  left: 20px;
  max-width: calc(100% - 40px);
  background-color: var(--va-ink);
  color: var(--va-ground);
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.va-band-overlay-title {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.05;
  -webkit-font-smoothing: none;
}

.va-band-overlay-place {
  font-size: 13px;
  color: #a3b3aa;
}

.va-band-caption {
  margin: 18px 24px 0;
  font-size: 15px;
  color: var(--va-ink-muted);
  max-width: 72ch;
}

/* 5. Palette Table */
.va-table-scroll {
  width: 100%;
  overflow-x: auto;
  background-color: var(--va-ground);
}

.va-palette-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  text-align: left;
}

.va-palette-table th,
.va-palette-table td {
  padding: 14px 16px;
  border-bottom: 1px solid #d5dcd6;
  vertical-align: middle;
}

.va-palette-table th {
  background-color: var(--va-surface-deep);
  font-size: 13px;
  font-weight: 700;
  color: var(--va-ink);
  white-space: nowrap;
}

.va-td-token code {
  font-weight: 600;
  color: var(--va-ink);
  white-space: nowrap;
}

/* The column labels only exist once the table collapses into one block per token. */
.va-cell-label {
  display: none;
}

.va-td-swatch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.va-swatch-box {
  width: 18px;
  height: 18px;
  display: inline-block;
  flex-shrink: 0;
}

.va-td-ratio {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  font-weight: 600;
}

/* 6. Typography Specimen */
.va-type-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.va-type-row {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.va-type-even {
  background-color: var(--va-surface);
}

.va-type-odd {
  background-color: var(--va-surface-deep);
}

.va-type-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.va-type-level {
  font-size: 14px;
  font-weight: 700;
  color: var(--va-accent);
}

.va-type-spec {
  font-size: 13px;
  color: var(--va-ink-muted);
  font-variant-numeric: tabular-nums;
}

.va-type-sample {
  margin: 0;
  color: var(--va-ink);
  line-height: 1.25;
  max-width: 58ch;
  overflow-wrap: anywhere;
}

.va-tabular-proof {
  margin-top: 8px;
  background-color: var(--va-surface);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.va-tabular-title {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--va-ink);
}

.va-tabular-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.va-stat-tile {
  background-color: var(--va-ground);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.va-stat-num {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 32px;
  font-weight: 700;
  line-height: 1;
  color: var(--va-accent);
  font-variant-numeric: tabular-nums;
  -webkit-font-smoothing: none;
}

.va-stat-label {
  font-size: 13px;
  color: var(--va-ink-muted);
}

.va-tabular-events {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.va-tabular-event-row {
  background-color: var(--va-ground);
  padding: 12px 16px;
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr) auto;
  gap: 14px;
  align-items: baseline;
}

.va-tabular-date {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 20px;
  font-weight: 700;
  color: var(--va-accent);
  font-variant-numeric: tabular-nums;
  -webkit-font-smoothing: none;
}

.va-tabular-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--va-ink);
}

.va-tabular-city {
  font-size: 13px;
  color: var(--va-ink-muted);
}

/* 8. Voice & Rules (features-comparison-set-as-text) */
.va-voice-header {
  max-width: 62ch;
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 40px;
}

.va-voice-table {
  display: flex;
  flex-direction: column;
}

.va-voice-head-row,
.va-voice-row {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 4fr) minmax(0, 4fr);
}

.va-voice-col-head {
  padding: 16px 20px;
  font-size: 16px;
  font-weight: 700;
  color: var(--va-ink);
}

.va-voice-col-head.is-featured-head {
  background-color: var(--va-accent);
  color: var(--va-on-accent);
  padding-top: 28px;
  margin-top: -12px;
}

.va-voice-row.is-row-even {
  background-color: var(--va-surface);
}

.va-voice-row.is-row-odd {
  background-color: var(--va-ground);
}

.va-voice-cell {
  padding: 18px 20px;
  font-size: 16px;
  line-height: 1.45;
  display: flex;
  align-items: center;
}

.va-voice-context {
  font-weight: 600;
  color: var(--va-ink);
}

.va-voice-do {
  background-color: var(--va-accent);
  color: var(--va-on-accent);
  font-weight: 600;
}

.va-voice-avoid {
  color: var(--va-ink-muted);
}

.va-mobile-col-label {
  display: none;
}

/* 9. DESIGN.md Patch */
.va-copy-actions {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.va-copy-btn {
  min-height: 44px;
  padding: 0 20px;
  border: 0;
  background-color: var(--va-accent);
  color: var(--va-on-accent);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 150ms ease;
}

@media (hover: hover) {
  .va-copy-btn:hover {
    background-color: var(--va-accent-strong);
  }
}

.va-copy-status {
  font-size: 13px;
  color: var(--va-ink-muted);
}

.va-code-block {
  margin: 0;
  padding: 24px;
  background-color: var(--va-dark-ground);
  color: var(--va-dark-ink);
  font-size: 14px;
  line-height: 1.6;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

/* Footer: footer-contact-set-large */
.va-footer {
  background-color: var(--va-accent);
  color: var(--va-on-accent);
  min-height: 76svh;
  padding: 48px 24px 104px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 56px;
}

.va-footer-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}

.va-footer-notes {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.va-footer-wordmark {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 24px;
  font-weight: 700;
  line-height: 1;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.va-footer-dot {
  background-color: #a7f3d0;
}

.va-footer-note {
  margin: 0;
  font-size: 15px;
  color: #e6f2ec;
}

.va-footer-top-link {
  color: var(--va-on-accent);
  font-size: 15px;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 4px;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
}

.va-footer-bottom {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.va-footer-display-wrap {
  margin: 0;
}

.va-footer-display-link {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: clamp(24px, 6.8vw, 102px);
  font-weight: 700;
  line-height: 0.96;
  color: var(--va-on-accent);
  text-decoration: none;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
  overflow-wrap: anywhere;
}

@media (hover: hover) {
  .va-footer-display-link:hover {
    text-decoration: underline;
    text-underline-offset: 8px;
  }
}

.va-footer-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 14px;
  color: #e6f2ec;
}

.va-footer-links {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}

.va-footer-meta-link {
  color: var(--va-on-accent);
  text-decoration: underline;
  text-underline-offset: 4px;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
}

.va-footer-credit,
.va-footer-place {
  font-variant-numeric: tabular-nums;
}

/* Responsive Breakpoints: 1024px / 768px / 390px */
@media (max-width: 1024px) {
  .va-axis-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
  }

  .va-tabular-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 899px) {
  .va-table-scroll {
    overflow-x: visible;
  }

  .va-palette-table thead {
    display: none;
  }

  .va-palette-table,
  .va-palette-table tbody,
  .va-palette-table tr,
  .va-palette-table td {
    display: block;
    width: 100%;
  }

  .va-palette-table tr {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-areas:
      "token ratio"
      "light dark"
      "role role";
    gap: 12px;
    padding: 16px;
    border-bottom: 1px solid #d5dcd6;
  }

  .va-palette-table td {
    padding: 0;
    border-bottom: 0;
  }

  .va-cell-label {
    display: block;
    margin-bottom: 6px;
    font-size: 13px;
    font-weight: 700;
    color: var(--va-ink-muted);
  }

  .va-td-token {
    grid-area: token;
  }

  .va-td-token code {
    white-space: normal;
    overflow-wrap: anywhere;
  }

  .va-td-light {
    grid-area: light;
  }

  .va-td-dark {
    grid-area: dark;
  }

  .va-td-ratio {
    grid-area: ratio;
    justify-self: end;
    text-align: right;
  }

  .va-td-role {
    grid-area: role;
  }

  .va-td-swatch {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .va-swatch-box {
    width: 32px;
    height: 32px;
  }
}

@media (max-width: 768px) {
  .va-hero-wrap {
    padding: 16px;
    gap: 6px;
  }

  .va-hero-topbar {
    grid-template-columns: 52px minmax(0, 1fr);
    grid-template-rows: auto auto;
    gap: 6px;
  }

  .va-hero-stamp-tile {
    min-height: 52px;
  }

  .va-hero-actions {
    grid-column: 2;
    grid-row: 1;
  }

  .va-hero-cta {
    width: 100%;
    min-height: 52px;
  }

  .va-hero-nav-tile {
    grid-column: 1 / -1;
    grid-row: 2;
    padding: 4px 14px;
    gap: 14px;
  }

  .va-hero-board {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto;
    gap: 6px;
  }

  .va-hero-title-tile {
    padding: 20px;
    min-height: 190px;
  }

  .va-hero-photo-tile {
    aspect-ratio: 4 / 3;
  }

  .va-hero-split-tile {
    gap: 6px;
  }

  .va-statement-dark,
  .va-statement-pine {
    padding: 16px;
  }

  .va-statement-text {
    font-size: 15px;
  }

  .va-section {
    padding: 56px 16px;
  }

  .va-section-band {
    padding: 56px 0;
  }

  .va-band-head {
    padding: 0 16px 24px;
    grid-template-columns: minmax(0, 1fr);
  }

  .va-unequal-band {
    display: grid;
    grid-template-columns: 36fr 28fr 36fr;
    grid-template-rows: 1fr 1fr;
    height: 76svh;
    min-height: 360px;
    max-height: 540px;
  }

  .va-panel-0 {
    grid-column: 1 / 3;
    grid-row: 1;
  }

  .va-panel-1 {
    grid-column: 3 / 4;
    grid-row: 1;
  }

  .va-panel-2 {
    grid-column: 1 / 2;
    grid-row: 2;
  }

  .va-panel-3 {
    grid-column: 2 / 4;
    grid-row: 2;
  }

  .va-band-caption {
    margin: 14px 16px 0;
  }

  .va-retire-grid,
  .va-mesa-chips {
    grid-template-columns: minmax(0, 1fr);
  }

  .va-tabular-event-row {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }

  .va-voice-head-row {
    display: none;
  }

  .va-voice-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .va-voice-cell {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }

  .va-mobile-col-label {
    display: inline-block;
    font-size: 13px;
    font-weight: 700;
  }

  .va-footer {
    padding: 40px 16px 104px;
    min-height: 68svh;
  }

  .va-footer-meta {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
