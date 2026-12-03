<template>
  <div ref="rootEl" class="variant-b">
    <header class="vb-topbar">
      <div class="vb-shell vb-topbar-inner">
        <a href="#topo" class="vb-brand-link" aria-label="Eventos Tech, início da variante B">
          <LatticeMark
            :size="24"
            node-color="#111317"
            rail-color="#464c57"
            active-color="#8a5200"
          />
          <span class="vb-wordmark">{{ BRAND_SITE.name }}</span>
        </a>

        <nav class="vb-nav" aria-label="Seções do guia de marca">
          <a href="#intro" class="vb-nav-link">Identidade</a>
          <a href="#bancada" class="vb-nav-link">Bancada</a>
          <a href="#anatomia" class="vb-nav-link">Anatomia</a>
          <a href="#kit" class="vb-nav-link">Kit digital</a>
        </nav>

        <a href="#bancada" class="vb-primary-btn">
          Abrir bancada
        </a>
      </div>
    </header>

    <main id="topo">
      <!-- 1. Hero: Product Performs + Immediate Live Fragment -->
      <section class="vb-hero">
        <div class="vb-shell vb-hero-grid">
          <div class="vb-hero-copy">
            <h1 class="vb-hero-h1">
              Catálogo aberto de eventos tech
            </h1>
            <p class="vb-hero-lead">
              Identidade visual para agenda mantida em Markdown e Pull Requests, com símbolo em grade de três nós e contraste Signal Brass.
            </p>
            <div class="vb-hero-actions">
              <a href="#bancada" class="vb-primary-btn">
                Abrir bancada
              </a>
              <a href="#anatomia" class="vb-secondary-link">
                Inspecionar grade 16×16 →
              </a>
            </div>
          </div>

          <div class="vb-hero-stage" data-reveal>
            <div data-ui class="hero-fragment">
              <div class="hf-head">
                <div class="hf-brand">
                  <LatticeMark
                    :size="20"
                    node-color="#111317"
                    rail-color="#464c57"
                    active-color="#8a5200"
                  />
                  <span class="hf-title">{{ BRAND_SITE.name }}</span>
                </div>
                <span class="hf-meta tabular-nums">{{ stats.upcoming }} próximos · Dez 2026</span>
              </div>

              <div class="hf-rows" role="listbox" aria-label="Eventos reais de 2026">
                <button
                  v-for="ev in heroEvents"
                  :key="ev.path"
                  type="button"
                  role="option"
                  :aria-selected="heroSelectedPath === ev.path"
                  class="hf-row"
                  :class="{ 'is-active': heroSelectedPath === ev.path }"
                  @click="heroSelectedPath = ev.path"
                >
                  <span class="hf-row-date tabular-nums">{{ ev.dateLabel }}</span>
                  <span class="hf-row-name">{{ ev.name }}</span>
                  <span class="hf-row-place">{{ ev.placeLabel }}</span>
                  <span class="hf-row-status">{{ ev.statusLabel }}</span>
                </button>
              </div>

              <div v-if="heroSelected" class="hf-inspector">
                <div class="hf-inspector-top">
                  <span class="hf-file">content{{ heroSelected.path }}.md</span>
                  <span class="hf-format">{{ heroSelected.formatLabel }}</span>
                </div>
                <p class="hf-excerpt">
                  {{ heroSelected.excerpt }}
                </p>
                <div class="hf-inspector-foot">
                  <span class="hf-cats">{{ heroSelected.categories.join(' · ') || 'Comunidade' }}</span>
                  <a
                    v-if="heroSelected.sourceUrl"
                    :href="heroSelected.sourceUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="hf-source-link"
                  >
                    Fonte oficial →
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. Intro 4 Columns -->
      <section id="intro" class="vb-section vb-surface">
        <div class="vb-shell">
          <h2 class="vb-h2">
            Identidade do catálogo
          </h2>
          <p class="vb-intro-lead" data-reveal>
            Eventos Tech funciona como infraestrutura pública de comunidade. Cada encontro publicado nasce em um arquivo de texto estruturado, atravessa validação automatizada de fuso e URL e chega à página sem ruído gráfico.
          </p>

          <div class="vb-four-cols">
            <p
              v-for="col in VARIANT_B_INTRO_COLUMNS"
              :key="col.lead"
              class="vb-intro-col"
              data-reveal
            >
              <strong class="vb-run-in">{{ col.lead }}</strong>
              {{ ' ' + col.body }}
            </p>
          </div>
        </div>
      </section>

      <!-- 3. Live Thing: CatalogWorkbench -->
      <section id="bancada" class="vb-section">
        <div class="vb-shell">
          <div class="vb-section-head">
            <h2 class="vb-h2">
              Bancada de marca e frontmatter
            </h2>
            <p class="vb-section-sub">
              Alterne tema, modo da agenda, escala do símbolo e selecione eventos reais de 2026 para ver o cartão e o arquivo YAML responderem ao vivo.
            </p>
          </div>

          <CatalogWorkbench :events="events" />
        </div>
      </section>

      <!-- 4. Anatomy & Retirement of Calendar Mark -->
      <section id="anatomia" class="vb-section vb-surface">
        <div class="vb-shell">
          <div class="vb-section-head">
            <h2 class="vb-h2">
              Anatomia da grade 16×16
            </h2>
            <p class="vb-section-sub">
              Passe o foco ou o cursor nas notas laterais para isolar cada bloco e trilho da matriz original.
            </p>
          </div>

          <div class="anatomy-layout">
            <div class="anatomy-notes-col is-left">
              <div
                v-for="note in leftNotes"
                :key="note.id"
                class="anatomy-note"
                :class="{ 'is-active': activePart === note.id }"
                tabindex="0"
                @mouseenter="activePart = note.id"
                @mouseleave="activePart = null"
                @focus="activePart = note.id"
                @blur="activePart = null"
              >
                <h3 class="anatomy-note-title">{{ note.title }}</h3>
                <p class="anatomy-note-body">{{ note.detail }}</p>
                <span class="anatomy-note-coords tabular-nums">{{ note.coords }}</span>
              </div>
            </div>

            <div data-ui class="anatomy-plate" :class="plateBgClass" data-reveal>
              <div class="plate-grid-wrap">
                <div class="plate-pixel-stage">
                  <svg
                    class="plate-grid-overlay"
                    viewBox="0 0 16 16"
                    width="192"
                    height="192"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 1H16M0 2H16M0 3H16M0 4H16M0 5H16M0 6H16M0 7H16M0 8H16M0 9H16M0 10H16M0 11H16M0 12H16M0 13H16M0 14H16M0 15H16M1 0V16M2 0V16M3 0V16M4 0V16M5 0V16M6 0V16M7 0V16M8 0V16M9 0V16M10 0V16M11 0V16M12 0V16M13 0V16M14 0V16M15 0V16"
                      stroke="currentColor"
                      stroke-opacity="0.14"
                      stroke-width="0.08"
                    />
                  </svg>
                  <LatticeMark
                    :size="192"
                    :node-color="plateColors.node"
                    :rail-color="plateColors.rail"
                    :active-color="plateColors.active"
                    :highlight-part="activePart"
                  />
                </div>
                <div class="plate-scale-strip">
                  <div class="plate-scale-item">
                    <LatticeMark
                      :size="16"
                      :node-color="plateColors.node"
                      :rail-color="plateColors.rail"
                      :active-color="plateColors.active"
                    />
                    <span class="tabular-nums">16 px</span>
                  </div>
                  <div class="plate-scale-item">
                    <LatticeMark
                      :size="32"
                      :node-color="plateColors.node"
                      :rail-color="plateColors.rail"
                      :active-color="plateColors.active"
                    />
                    <span class="tabular-nums">32 px</span>
                  </div>
                  <div class="plate-scale-item">
                    <LatticeMark
                      :size="64"
                      :node-color="plateColors.node"
                      :rail-color="plateColors.rail"
                      :active-color="plateColors.active"
                    />
                    <span class="tabular-nums">64 px</span>
                  </div>
                </div>
              </div>

              <div class="plate-polarity" role="group" aria-label="Polaridade da placa de anatomia">
                <button
                  v-for="mode in polarityModes"
                  :key="mode.id"
                  type="button"
                  class="plate-pol-btn"
                  :aria-pressed="polarity === mode.id"
                  @click="polarity = mode.id"
                >
                  {{ mode.label }}
                </button>
              </div>
            </div>

            <div class="anatomy-notes-col is-right">
              <div
                v-for="note in rightNotes"
                :key="note.id"
                class="anatomy-note"
                :class="{ 'is-active': activePart === note.id }"
                tabindex="0"
                @mouseenter="activePart = note.id"
                @mouseleave="activePart = null"
                @focus="activePart = note.id"
                @blur="activePart = null"
              >
                <h3 class="anatomy-note-title">{{ note.title }}</h3>
                <p class="anatomy-note-body">{{ note.detail }}</p>
                <span class="anatomy-note-coords tabular-nums">{{ note.coords }}</span>
              </div>
            </div>
          </div>

          <div class="retirement-grid">
            <div class="retirement-tile is-retired" data-reveal>
              <div class="retirement-mark-row">
                <RetiredCalendarMark
                  :size="48"
                  frame-color="#464c57"
                  spark-color="#464c57"
                />
                <div class="retirement-heading-wrap">
                  <h3 class="retirement-title">Marca aposentada</h3>
                  <span class="retirement-sub">Calendário genérico 16×16</span>
                </div>
              </div>
              <p class="retirement-copy">
                As alças superiores e a estrela interna somem abaixo de 24 px e repetem o mesmo clichê visual de dezenas de diretórios de eventos.
              </p>
            </div>

            <div class="retirement-tile is-adopted" data-reveal>
              <div class="retirement-mark-row">
                <LatticeMark
                  :size="48"
                  node-color="#111317"
                  rail-color="#464c57"
                  active-color="#8a5200"
                />
                <div class="retirement-heading-wrap">
                  <h3 class="retirement-title">Nova marca</h3>
                  <span class="retirement-sub">Grade de três nós 16×16</span>
                </div>
              </div>
              <p class="retirement-copy">
                Três blocos de 5×3 px e um trilho de 2 px sobrevivem em 16 px sem colapsar e comunicam diretamente a curadoria por Pull Requests.
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- 5. Real Event Banners Contrast Check -->
      <section class="vb-section">
        <div class="vb-shell">
          <div class="vb-section-head vb-head-row">
            <div>
              <h2 class="vb-h2">
                Banners em prova de contraste
              </h2>
              <p class="vb-section-sub">
                Zinco neutro e âmbar sinal enquadram artes ruidosas de organizadores sem disputar atenção.
              </p>
            </div>
            <div class="banner-polarity" role="group" aria-label="Fundo dos cartões de banner">
              <button
                type="button"
                class="vb-chip-btn"
                :aria-pressed="!bannersDark"
                @click="bannersDark = false"
              >
                Moldura clara
              </button>
              <button
                type="button"
                class="vb-chip-btn"
                :aria-pressed="bannersDark"
                @click="bannersDark = true"
              >
                Moldura escura
              </button>
            </div>
          </div>

          <div class="gallery-grid" :class="{ 'is-dark': bannersDark }">
            <figure
              v-for="item in featuredBanners"
              :key="item.src"
              class="gallery-tile"
              data-reveal
            >
              <div class="gallery-media">
                <img
                  :src="item.src"
                  :alt="item.alt"
                  width="800"
                  height="400"
                  class="gallery-img"
                >
              </div>
              <figcaption class="gallery-caption">
                <span class="gallery-event">{{ item.eventName }}</span>
                <span class="gallery-meta tabular-nums">{{ item.city }} · {{ item.dateLabel }}</span>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      <!-- 6. Palette & Type Scale -->
      <section id="sistema" class="vb-section vb-surface">
        <div class="vb-shell">
          <div class="vb-section-head">
            <h2 class="vb-h2">
              Paleta e escala tipográfica
            </h2>
            <p class="vb-section-sub">
              Tokens pareados entre claro e escuro com contraste calculado acima de AA e tipografia 100% monoespaçada.
            </p>
          </div>

          <div class="table-wrap" data-reveal>
            <table class="palette-table">
              <thead>
                <tr>
                  <th scope="col">Token</th>
                  <th scope="col">Claro</th>
                  <th scope="col">Escuro</th>
                  <th scope="col">Papel semântico</th>
                  <th scope="col">Contraste WCAG</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in VARIANT_B_PALETTE_ROWS" :key="row.token">
                  <td class="td-token"><code>{{ row.token }}</code></td>
                  <td class="td-swatch td-light">
                    <span class="cell-label">Claro</span>
                    <span class="swatch-box" :style="{ backgroundColor: row.light }" />
                    <code class="tabular-nums">{{ row.light }}</code>
                  </td>
                  <td class="td-swatch td-dark">
                    <span class="cell-label">Escuro</span>
                    <span class="swatch-box" :style="{ backgroundColor: row.dark }" />
                    <code class="tabular-nums">{{ row.dark }}</code>
                  </td>
                  <td class="td-role">
                    <span class="cell-label">Papel semântico</span>
                    {{ row.role }}
                  </td>
                  <td class="td-ratio tabular-nums">
                    <span class="cell-label">Contraste</span>
                    {{ row.contrast }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="type-scale" data-reveal>
            <div
              v-for="step in VARIANT_B_TYPE_SCALE"
              :key="step.label"
              class="type-step"
            >
              <p
                class="type-sample"
                :class="step.family === 'pixel' ? 'is-pixel' : 'is-mono'"
                :style="{ fontSize: step.fontSize, fontWeight: step.weight }"
              >
                {{ step.sample }}
              </p>
              <p class="type-meta">
                {{ typeSpecLine(step) }}
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- 7. Stats Bars Standing on the Edge -->
      <section class="vb-stats-band">
        <div class="vb-shell vb-stats-top">
          <div class="vb-stats-headline">
            <h2 class="vb-h2 vb-h2-dark">
              Série histórica do arquivo
            </h2>
            <p class="vb-stat-figure tabular-nums">
              {{ stats.totalEvents }}
            </p>
            <p class="vb-stat-claim">
              eventos catalogados entre 2022 e 2027
            </p>
          </div>

          <div class="vb-stats-readout" aria-live="polite">
            <span class="readout-year tabular-nums">{{ activeArchiveYear.year }}</span>
            <span class="readout-count tabular-nums">{{ activeArchiveYear.count }} registros</span>
            <span class="readout-note">{{ activeArchiveYear.note }}</span>
          </div>
        </div>

        <div data-ui class="edge-chart" data-reveal>
          <button
            v-for="bar in VARIANT_B_ARCHIVE_SERIES"
            :key="bar.year"
            type="button"
            class="edge-bar-btn"
            :class="{
              'is-focus-year': bar.isFocus,
              'is-selected': activeYearKey === bar.year,
            }"
            :aria-label="`${bar.year}: ${bar.count} eventos. ${bar.note}`"
            @mouseenter="activeYearKey = bar.year"
            @focus="activeYearKey = bar.year"
            @click="activeYearKey = bar.year"
          >
            <span
              class="edge-bar-val tabular-nums"
              :class="{ 'is-always': bar.showTopLabel || activeYearKey === bar.year }"
            >
              {{ bar.count }}
            </span>
            <span
              class="edge-bar-fill"
              :style="{ '--bar-pct': `${Math.round((bar.count / maxArchiveCount) * 100)}%` }"
            >
              <span class="edge-bar-year tabular-nums">{{ bar.year }}</span>
            </span>
          </button>
        </div>
      </section>

      <!-- 8. Complete Digital Kit -->
      <section id="kit" class="vb-section vb-surface">
        <div class="vb-shell">
          <div class="vb-section-head">
            <h2 class="vb-h2">
              Kit digital completo
            </h2>
            <p class="vb-section-sub">
              Fragmentos reais em tamanho de uso para aba de navegador, avatar GitHub, Open Graph 1200×630, README e agenda ao vivo.
            </p>
          </div>

          <DigitalKitB :events="events" :stats="stats" />
        </div>
      </section>

      <!-- 9. Voice Diff & DESIGN.md Amendment -->
      <section class="vb-section">
        <div class="vb-shell">
          <div class="vb-section-head">
            <h2 class="vb-h2">
              Voz editorial em diff Git
            </h2>
            <p class="vb-section-sub">
              Português direto, orientado à ação e sem pontuação enfática ou jargão promocional.
            </p>
          </div>

          <div class="diff-grid" data-reveal>
            <div
              v-for="item in VARIANT_B_COPY_DIFFS"
              :key="item.context"
              class="diff-row"
            >
              <p class="diff-context">{{ item.context }}</p>
              <div class="diff-pair">
                <p class="diff-line is-avoid">
                  <span class="diff-sigil" aria-hidden="true">-</span>
                  <span>{{ item.avoid }}</span>
                </p>
                <p class="diff-line is-prefer">
                  <span class="diff-sigil" aria-hidden="true">+</span>
                  <span>{{ item.prefer }}</span>
                </p>
              </div>
            </div>
          </div>

          <div class="amendment-block" data-reveal>
            <div class="amendment-head">
              <div>
                <h3 class="amendment-title">Emenda para DESIGN.md</h3>
                <p class="amendment-sub">Bloco pronto para substituir os tokens da Seção 1 caso a Variante B seja escolhida.</p>
              </div>
              <button
                type="button"
                class="vb-primary-btn"
                @click="copyAmendment"
              >
                {{ copiedAmendment ? 'Emenda copiada' : 'Copiar emenda' }}
              </button>
            </div>
            <pre class="amendment-pre"><code>{{ VARIANT_B_DESIGN_AMENDMENT }}</code></pre>
          </div>
        </div>
      </section>
    </main>

    <!-- Footer Row of Tiles -->
    <footer class="vb-footer">
      <div class="vb-shell vb-footer-tiles" data-reveal>
        <div class="ft-upper">
          <div class="ft-tile ft-statement">
            <p class="ft-statement-text">
              Catálogo aberto mantido pela comunidade de tecnologia no Brasil.
            </p>
            <p class="ft-legal">
              Protótipo Variante B · Catálogo · Dados reais do repositório
            </p>
          </div>

          <div class="ft-tile ft-nav">
            <p class="ft-tile-label">Mapa da página</p>
            <ul class="ft-list">
              <li><a href="#intro" class="ft-link">Identidade do catálogo</a></li>
              <li><a href="#bancada" class="ft-link">Bancada de marca</a></li>
              <li><a href="#anatomia" class="ft-link">Anatomia 16×16</a></li>
              <li><a href="#sistema" class="ft-link">Paleta e tipografia</a></li>
              <li><a href="#kit" class="ft-link">Kit digital completo</a></li>
            </ul>
          </div>

          <div class="ft-tile ft-repo">
            <p class="ft-tile-label">Repositório</p>
            <p class="ft-mono-val">{{ BRAND_SITE.repo }}</p>
            <p class="ft-mono-sub">Licença MIT · Markdown + YAML</p>
          </div>

          <div class="ft-tile ft-contact">
            <p class="ft-tile-label">Canais abertos</p>
            <a :href="BRAND_SITE.repoUrl" target="_blank" rel="noopener noreferrer" class="ft-channel-link">
              github.com/datacareer-guide
            </a>
            <p class="ft-mono-sub">{{ BRAND_SITE.domain }}</p>
          </div>
        </div>

        <div class="ft-lower">
          <div class="ft-tile ft-wordmark-tile">
            <div class="ft-wordmark-lockup">
              <LatticeMark
                :size="64"
                node-color="#f3f4f6"
                rail-color="#a1a7b3"
                active-color="#f2b93b"
              />
              <span class="ft-big-wordmark">{{ BRAND_SITE.name }}</span>
            </div>
          </div>

          <a
            :href="BRAND_SITE.submitUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="ft-tile ft-action-tile"
          >
            <span class="ft-action-label">Submeter evento no GitHub</span>
            <svg
              class="ft-action-arrow"
              viewBox="0 0 40 40"
              width="40"
              height="40"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M6 20H32M22 10L32 20L22 30"
                stroke="currentColor"
                stroke-width="4"
                stroke-linecap="square"
              />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import {
  BRAND_SITE,
  type PrototypeBrandProps,
} from './types'
import RetiredCalendarMark from './RetiredCalendarMark.vue'
import LatticeMark, { type LatticePart } from './variant-b/LatticeMark.vue'
import CatalogWorkbench from './variant-b/CatalogWorkbench.vue'
import DigitalKitB from './variant-b/DigitalKitB.vue'
import {
  VARIANT_B_ANATOMY_NOTES,
  VARIANT_B_ARCHIVE_SERIES,
  VARIANT_B_COPY_DIFFS,
  VARIANT_B_DESIGN_AMENDMENT,
  VARIANT_B_INTRO_COLUMNS,
  VARIANT_B_PALETTE_ROWS,
  VARIANT_B_TYPE_SCALE,
} from './variant-b/brandData'

type PolarityId = 'light' | 'dark' | 'amber' | 'mono'

const props = defineProps<PrototypeBrandProps>()

const rootEl = ref<HTMLElement | null>(null)

const heroEvents = computed(() => {
  const from2026 = props.events.filter(item => item.path.includes('/2026/'))
  return (from2026.length ? from2026 : props.events).slice(0, 2)
})

const heroSelectedPath = ref<string>(heroEvents.value[0]?.path ?? '')

watch(
  heroEvents,
  (list) => {
    if (list.length && !list.some(item => item.path === heroSelectedPath.value)) {
      heroSelectedPath.value = list[0]!.path
    }
  },
  { immediate: true },
)

const heroSelected = computed(() =>
  heroEvents.value.find(item => item.path === heroSelectedPath.value) ?? heroEvents.value[0] ?? null,
)

const activePart = ref<LatticePart | null>(null)
const polarity = ref<PolarityId>('light')

const polarityModes: readonly { id: PolarityId, label: string }[] = [
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Escuro' },
  { id: 'amber', label: 'Âmbar' },
  { id: 'mono', label: 'P&B' },
]

const plateBgClass = computed(() => `is-${polarity.value}`)

const plateColors = computed(() => {
  if (polarity.value === 'dark') {
    return { node: '#f3f4f6', rail: '#a1a7b3', active: '#f2b93b' }
  }
  if (polarity.value === 'amber') {
    return { node: '#0f1114', rail: '#23272f', active: '#ffffff' }
  }
  if (polarity.value === 'mono') {
    return { node: '#111317', rail: '#464c57', active: '#111317' }
  }
  return { node: '#111317', rail: '#464c57', active: '#8a5200' }
})

const leftNotes = computed(() => VARIANT_B_ANATOMY_NOTES.filter(note => note.side === 'left'))
const rightNotes = computed(() => VARIANT_B_ANATOMY_NOTES.filter(note => note.side === 'right'))

const bannersDark = ref(false)
const featuredBanners = computed(() => props.gallery.slice(0, 4))

// One line under each specimen: the kicker that used to sit above it, folded into the caption.
function typeSpecLine(step: (typeof VARIANT_B_TYPE_SCALE)[number]): string {
  return `${step.label} · ${step.sizeLabel} — ${step.meta}`
}

const activeYearKey = ref<string>('2026')
const maxArchiveCount = computed(() =>
  Math.max(...VARIANT_B_ARCHIVE_SERIES.map(item => item.count)),
)
const activeArchiveYear = computed(() =>
  VARIANT_B_ARCHIVE_SERIES.find(item => item.year === activeYearKey.value) ?? VARIANT_B_ARCHIVE_SERIES[4]!,
)

const copiedAmendment = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | null = null

async function copyAmendment(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(VARIANT_B_DESIGN_AMENDMENT)
    }
    catch {
      // Clipboard API may be blocked in non-HTTPS contexts; keep state feedback clean.
    }
  }
  copiedAmendment.value = true
  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    copiedAmendment.value = false
  }, 2400)
}

let revealObserver: IntersectionObserver | null = null
let revealSafetyTimer: ReturnType<typeof setTimeout> | null = null

onMounted(() => {
  const container = rootEl.value
  if (!container) return

  const targets = Array.from(container.querySelectorAll<HTMLElement>('[data-reveal]'))
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (reducedMotion || typeof IntersectionObserver === 'undefined') {
    targets.forEach(el => el.classList.add('is-revealed'))
    return
  }

  let initialBatch = 0
  for (const el of targets) {
    el.classList.add('reveal-pending')
    const rect = el.getBoundingClientRect()
    if (rect.top < window.innerHeight * 1.05) {
      el.style.transitionDelay = `${Math.min(initialBatch, 3) * 65}ms`
      el.classList.add('is-revealed')
      initialBatch += 1
    }
  }

  revealObserver = new IntersectionObserver(
    (entries) => {
      let batchIndex = 0
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const target = entry.target as HTMLElement
        if (!target.classList.contains('is-revealed')) {
          target.style.transitionDelay = `${Math.min(batchIndex, 4) * 70}ms`
          target.classList.add('is-revealed')
          batchIndex += 1
        }
        revealObserver?.unobserve(target)
      }
    },
    {
      threshold: 0.06,
      rootMargin: '0px 0px -20px 0px',
    },
  )

  for (const el of targets) {
    if (!el.classList.contains('is-revealed')) {
      revealObserver.observe(el)
    }
  }

  revealSafetyTimer = setTimeout(() => {
    for (const el of targets) {
      el.classList.add('is-revealed')
    }
    revealObserver?.disconnect()
  }, 1500)
})

onBeforeUnmount(() => {
  revealObserver?.disconnect()
  if (revealSafetyTimer) clearTimeout(revealSafetyTimer)
  if (copyTimer) clearTimeout(copyTimer)
})
</script>

<style scoped>
.variant-b {
  --vb-ground: #ffffff;
  --vb-surface: #f2f3f5;
  --vb-surface-deep: #e4e7ec;
  --vb-ink: #111317;
  --vb-ink-muted: #464c57;
  --vb-accent: #8a5200;
  --vb-accent-strong: #6b3f00;
  --vb-on-accent: #ffffff;
  --vb-dark-ground: #0f1114;
  --vb-dark-surface: #181b20;
  --vb-dark-surface-deep: #23272f;
  --vb-dark-ink: #f3f4f6;
  --vb-dark-muted: #a1a7b3;
  --vb-dark-accent: #f2b93b;
  --vb-success: #166534;
  --vb-error: #9f1239;

  background-color: var(--vb-ground);
  color: var(--vb-ink);
  font-family: "JetBrains Mono", ui-monospace, monospace;
  font-size: 16px;
  line-height: 1.55;
  overflow-x: clip;
}

.variant-b :is(h1, h2, h3, h4) {
  font-family: "PixelOperator", ui-monospace, monospace;
  -webkit-font-smoothing: none;
  -moz-osx-font-smoothing: unset;
  font-variant-ligatures: none;
  margin: 0;
  text-wrap: balance;
}

.variant-b :focus-visible {
  outline: 2px solid var(--vb-accent);
  outline-offset: 2px;
}

.vb-shell {
  max-width: 1360px;
  margin-inline: auto;
  padding-inline: clamp(20px, 4vw, 48px);
}

/* Reveal animation (transform + opacity only, safety-released) */
.reveal-pending {
  opacity: 0;
  transform: translateY(14px);
  transition: opacity 320ms cubic-bezier(0.22, 1, 0.36, 1), transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
}

.reveal-pending.is-revealed {
  opacity: 1;
  transform: translateY(0);
}

/* Topbar */
.vb-topbar {
  background-color: var(--vb-ground);
  padding-block: 16px;
}

.vb-topbar-inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.vb-brand-link {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: var(--vb-ink);
  min-height: 44px;
}

.vb-wordmark {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: 24px;
  line-height: 1;
  color: var(--vb-ink);
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.vb-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px;
}

.vb-nav-link {
  font-size: 14px;
  font-weight: 500;
  color: var(--vb-ink-muted);
  text-decoration: none;
  padding-block: 10px;
  transition: color 150ms ease-out;
}

@media (hover: hover) {
  .vb-nav-link:hover {
    color: var(--vb-ink);
  }
}

.vb-primary-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 10px 18px;
  border-radius: 4px;
  border: 0;
  background-color: var(--vb-accent);
  color: var(--vb-on-accent);
  font-family: "JetBrains Mono", ui-monospace, monospace;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 150ms ease-out;
}

@media (hover: hover) {
  .vb-primary-btn:hover {
    background-color: var(--vb-accent-strong);
  }
}

/* 1. Hero */
.vb-hero {
  padding-block: clamp(28px, 4.5vw, 56px) clamp(48px, 6vw, 84px);
}

.vb-hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1.15fr);
  gap: clamp(28px, 4vw, 56px);
  align-items: center;
}

.vb-hero-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 20px;
  min-width: 0;
}

.vb-hero-h1 {
  font-weight: 700;
  font-size: clamp(54px, 5.2vw, 76px);
  line-height: 0.96;
  color: var(--vb-ink);
}

.vb-hero-lead {
  margin: 0;
  font-size: 17px;
  line-height: 1.55;
  color: var(--vb-ink-muted);
  max-width: 48ch;
}

.vb-hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.vb-secondary-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-size: 15px;
  font-weight: 600;
  color: var(--vb-accent);
  text-decoration: none;
  transition: color 150ms ease-out;
}

@media (hover: hover) {
  .vb-secondary-link:hover {
    color: var(--vb-accent-strong);
  }
}

.vb-hero-stage {
  min-width: 0;
}

.hero-fragment {
  background-color: var(--vb-surface);
  border: 1px solid #d0d5dd;
  border-radius: 6px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.hf-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid #d0d5dd;
}

.hf-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.hf-title {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: 20px;
  line-height: 1;
  color: var(--vb-ink);
  -webkit-font-smoothing: none;
}

.hf-meta {
  font-size: 13px;
  color: var(--vb-ink-muted);
}

.hf-rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hf-row {
  display: grid;
  grid-template-columns: 98px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid #d0d5dd;
  border-radius: 4px;
  background-color: #ffffff;
  color: var(--vb-ink);
  font-family: "JetBrains Mono", ui-monospace, monospace;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  transition: background-color 150ms ease-out, border-color 150ms ease-out;
}

.hf-row.is-active {
  border-color: var(--vb-accent);
  background-color: var(--vb-surface-deep);
}

@media (hover: hover) {
  .hf-row:hover:not(.is-active) {
    background-color: var(--vb-surface-deep);
  }
}

.hf-row-date {
  font-size: 13px;
  color: var(--vb-ink-muted);
}

.hf-row-name {
  font-weight: 600;
  color: var(--vb-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hf-row-place {
  font-size: 13px;
  color: var(--vb-ink-muted);
  white-space: nowrap;
}

.hf-row-status {
  padding: 2px 8px;
  border-radius: 2px;
  background-color: var(--vb-surface-deep);
  color: var(--vb-ink);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.hf-row.is-active .hf-row-status {
  background-color: var(--vb-accent);
  color: var(--vb-on-accent);
}

.hf-inspector {
  background-color: #ffffff;
  border: 1px solid #d0d5dd;
  border-radius: 4px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hf-inspector-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
}

.hf-file {
  font-weight: 600;
  color: var(--vb-ink);
  word-break: break-word;
}

.hf-format {
  color: var(--vb-accent);
  font-weight: 600;
}

.hf-excerpt {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--vb-ink-muted);
}

.hf-inspector-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
}

.hf-cats {
  color: var(--vb-ink-muted);
}

.hf-source-link {
  color: var(--vb-accent);
  font-weight: 600;
  text-decoration: none;
}

/* Shared Section Rhythm */
.vb-section {
  padding-block: clamp(56px, 7vw, 96px);
}

.vb-surface {
  background-color: var(--vb-surface);
}

.vb-section-head {
  margin-bottom: 32px;
}

.vb-head-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}

.vb-h2 {
  font-weight: 700;
  font-size: clamp(28px, 3vw, 40px);
  line-height: 1.05;
  color: var(--vb-ink);
}

.vb-section-sub {
  margin: 12px 0 0;
  font-size: 16px;
  line-height: 1.55;
  color: var(--vb-ink-muted);
  max-width: 60ch;
}

/* 2. Intro 4 columns */
.vb-intro-lead {
  margin: 24px 0 56px;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 400;
  font-size: clamp(24px, 2.3vw, 32px);
  line-height: 1.2;
  color: var(--vb-ink);
  max-width: 56ch;
  -webkit-font-smoothing: none;
}

.vb-four-cols {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 28px 24px;
  align-items: start;
}

.vb-intro-col {
  margin: 0;
  font-size: 16px;
  line-height: 1.55;
  color: var(--vb-ink-muted);
}

.vb-run-in {
  color: var(--vb-ink);
  font-weight: 700;
}

/* 4. Anatomy with margin notes */
.anatomy-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 28px;
  align-items: center;
}

.anatomy-notes-col {
  display: flex;
  flex-direction: column;
  gap: 28px;
  min-width: 0;
}

.anatomy-notes-col.is-left {
  text-align: right;
}

.anatomy-note {
  padding: 12px 14px;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 150ms ease-out;
}

.anatomy-note.is-active {
  background-color: var(--vb-surface-deep);
}

.anatomy-note-title {
  font-weight: 700;
  font-size: 22px;
  line-height: 1.1;
  color: var(--vb-ink);
  margin-bottom: 6px;
}

.anatomy-note-body {
  margin: 0;
  font-size: 15px;
  line-height: 1.48;
  color: var(--vb-ink-muted);
}

.anatomy-note-coords {
  display: inline-block;
  margin-top: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--vb-accent);
}

.anatomy-plate {
  border: 1px solid #d0d5dd;
  border-radius: 6px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  transition: background-color 180ms ease-out, color 180ms ease-out, border-color 180ms ease-out;
}

.anatomy-plate.is-light {
  background-color: #ffffff;
  color: #111317;
}

.anatomy-plate.is-dark {
  background-color: #0f1114;
  color: #f3f4f6;
  border-color: #2f3540;
}

.anatomy-plate.is-amber {
  background-color: #f2b93b;
  color: #0f1114;
  border-color: #8a5200;
}

.anatomy-plate.is-mono {
  background-color: #e4e7ec;
  color: #111317;
}

.plate-grid-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}

.plate-pixel-stage {
  position: relative;
  padding: 16px;
}

.plate-grid-overlay {
  position: absolute;
  inset: 16px;
  pointer-events: none;
}

.plate-scale-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: center;
  gap: 24px;
}

.plate-scale-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
}

.plate-polarity {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.plate-pol-btn {
  min-height: 44px;
  padding: 6px 8px;
  border: 1px solid #464c57;
  border-radius: 4px;
  background-color: #ffffff;
  color: #111317;
  font-family: "JetBrains Mono", ui-monospace, monospace;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 150ms ease-out, color 150ms ease-out;
}

.plate-pol-btn[aria-pressed='true'] {
  background-color: #111317;
  color: #ffffff;
}

.retirement-grid {
  margin-top: 48px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.retirement-tile {
  border-radius: 6px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.retirement-tile.is-retired {
  background-color: var(--vb-surface-deep);
}

.retirement-tile.is-adopted {
  background-color: #ffffff;
}

.retirement-mark-row {
  display: flex;
  align-items: center;
  gap: 16px;
}

.retirement-heading-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.retirement-title {
  font-weight: 700;
  font-size: 24px;
  line-height: 1.05;
  color: var(--vb-ink);
}

.retirement-sub {
  font-size: 14px;
  color: var(--vb-ink-muted);
}

.retirement-copy {
  margin: 0;
  font-size: 16px;
  line-height: 1.55;
  color: var(--vb-ink-muted);
  max-width: 52ch;
}

/* 5. Real Event Banners */
.banner-polarity {
  display: inline-flex;
  gap: 6px;
}

.vb-chip-btn {
  min-height: 44px;
  padding: 8px 14px;
  border: 1px solid #464c57;
  border-radius: 4px;
  background-color: #ffffff;
  color: var(--vb-ink);
  font-family: "JetBrains Mono", ui-monospace, monospace;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 150ms ease-out, color 150ms ease-out;
}

.vb-chip-btn[aria-pressed='true'] {
  background-color: var(--vb-accent);
  border-color: var(--vb-accent-strong);
  color: var(--vb-on-accent);
}

.gallery-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.gallery-tile {
  margin: 0;
  background-color: var(--vb-surface);
  border-radius: 6px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: background-color 180ms ease-out;
}

.gallery-grid.is-dark .gallery-tile {
  background-color: var(--vb-dark-surface);
}

.gallery-media {
  aspect-ratio: 2 / 1;
  width: 100%;
  overflow: hidden;
  border-radius: 4px;
  background-color: var(--vb-surface-deep);
}

.gallery-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.gallery-caption {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.gallery-event {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: 22px;
  line-height: 1.1;
  color: var(--vb-ink);
  -webkit-font-smoothing: none;
}

.gallery-meta {
  font-size: 14px;
  color: var(--vb-ink-muted);
}

.gallery-grid.is-dark .gallery-event {
  color: var(--vb-dark-ink);
}

.gallery-grid.is-dark .gallery-meta {
  color: var(--vb-dark-muted);
}

/* 6. Palette Table & Type Scale */
.table-wrap {
  overflow-x: auto;
  background-color: #ffffff;
  border-radius: 6px;
  margin-bottom: 88px;
}

.palette-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 14px;
}

.palette-table th,
.palette-table td {
  padding: 12px 14px;
  border-bottom: 1px solid #d0d5dd;
  vertical-align: middle;
}

.palette-table th {
  background-color: var(--vb-surface-deep);
  color: var(--vb-ink);
  font-weight: 700;
}

.td-token code {
  font-weight: 600;
  color: var(--vb-ink);
}

/* The column labels only exist once the table collapses into one block per token. */
.cell-label {
  display: none;
}

.td-swatch {
  white-space: nowrap;
}

.swatch-box {
  display: inline-block;
  width: 16px;
  height: 16px;
  vertical-align: text-bottom;
  margin-right: 8px;
  border-radius: 2px;
  border: 1px solid #98a2b3;
}

.type-scale {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.type-step {
  background-color: #ffffff;
  border-radius: 6px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.type-sample {
  margin: 0;
  color: var(--vb-ink);
  font-variant-numeric: tabular-nums;
}

.type-sample.is-pixel {
  font-family: "PixelOperator", ui-monospace, monospace;
  line-height: 1.08;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.type-sample.is-mono {
  font-family: "JetBrains Mono", ui-monospace, monospace;
  line-height: 1.5;
  max-width: 64ch;
}

.type-meta {
  margin: 0;
  font-size: 14px;
  color: var(--vb-ink-muted);
}

/* 7. Stats Bars Standing on the Edge */
.vb-stats-band {
  background-color: var(--vb-dark-ground);
  color: var(--vb-dark-ink);
  min-height: 78svh;
  padding-top: clamp(56px, 7vw, 88px);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 40px;
}

.vb-stats-top {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 28px;
}

.vb-h2-dark {
  color: var(--vb-dark-ink);
}

.vb-stat-figure {
  margin: 12px 0 4px;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: clamp(72px, 9.5vw, 144px);
  line-height: 0.9;
  color: var(--vb-dark-ink);
  -webkit-font-smoothing: none;
}

.vb-stat-claim {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 400;
  font-size: clamp(22px, 2.2vw, 30px);
  line-height: 1.15;
  color: var(--vb-dark-muted);
  -webkit-font-smoothing: none;
}

.vb-stats-readout {
  background-color: var(--vb-dark-surface);
  border-radius: 6px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 280px;
  max-width: 380px;
}

.readout-year {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: 28px;
  line-height: 1;
  color: var(--vb-dark-accent);
  -webkit-font-smoothing: none;
}

.readout-count {
  font-size: 16px;
  font-weight: 600;
  color: var(--vb-dark-ink);
}

.readout-note {
  font-size: 14px;
  color: var(--vb-dark-muted);
}

.edge-chart {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
  align-items: end;
  width: 100%;
  height: min(50vh, 420px);
}

.edge-bar-btn {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: stretch;
  height: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  color: var(--vb-dark-ink);
  font-family: "JetBrains Mono", ui-monospace, monospace;
}

.edge-bar-val {
  text-align: center;
  padding-bottom: 8px;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: clamp(20px, 2vw, 28px);
  line-height: 1;
  color: var(--vb-dark-ink);
  opacity: 0;
  transition: opacity 150ms ease-out;
  -webkit-font-smoothing: none;
}

.edge-bar-val.is-always {
  opacity: 1;
}

@media (hover: hover) {
  .edge-bar-btn:hover .edge-bar-val {
    opacity: 1;
  }
}

.edge-bar-btn:focus-visible .edge-bar-val {
  opacity: 1;
}

.edge-bar-fill {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  height: max(44px, var(--bar-pct));
  background-color: var(--vb-dark-surface-deep);
  padding: 10px 8px;
  transition: background-color 150ms ease-out;
}

.edge-bar-btn.is-focus-year .edge-bar-fill {
  background-color: var(--vb-dark-accent);
  color: #0f1114;
}

.edge-bar-btn.is-selected:not(.is-focus-year) .edge-bar-fill {
  background-color: #343b46;
}

.edge-bar-year {
  font-size: 14px;
  font-weight: 700;
  line-height: 1;
}

/* 9. Voice Diff & DESIGN.md Amendment */
.diff-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 40px;
}

.diff-row {
  background-color: var(--vb-surface);
  border-radius: 6px;
  padding: 18px 20px;
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: 16px;
  align-items: center;
}

.diff-context {
  margin: 0;
  font-weight: 700;
  font-size: 15px;
  color: var(--vb-ink);
}

.diff-pair {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.diff-line {
  margin: 0;
  padding: 8px 12px;
  border-radius: 4px;
  display: flex;
  gap: 10px;
  font-size: 15px;
  line-height: 1.45;
}

.diff-line.is-avoid {
  background-color: #fff1f2;
  color: var(--vb-error);
}

.diff-line.is-prefer {
  background-color: #f0fdf4;
  color: var(--vb-success);
}

.diff-sigil {
  font-weight: 700;
  flex-shrink: 0;
}

.amendment-block {
  background-color: var(--vb-surface);
  border-radius: 6px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.amendment-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.amendment-title {
  font-weight: 700;
  font-size: 24px;
  line-height: 1.08;
  color: var(--vb-ink);
}

.amendment-sub {
  margin: 4px 0 0;
  font-size: 14px;
  color: var(--vb-ink-muted);
}

.amendment-pre {
  margin: 0;
  padding: 18px;
  background-color: #ffffff;
  border-radius: 4px;
  font-family: "JetBrains Mono", ui-monospace, monospace;
  font-size: 13px;
  line-height: 1.5;
  color: var(--vb-ink);
  overflow-x: auto;
  max-width: 100%;
}

/* Footer Row of Tiles */
.vb-footer {
  padding-top: 24px;
  padding-bottom: 104px;
}

.vb-footer-tiles {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ft-upper {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 8px;
}

.ft-tile {
  background-color: var(--vb-surface);
  border-radius: 6px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 16px;
  min-width: 0;
}

.ft-statement {
  grid-column: span 4;
  min-height: 200px;
}

.ft-statement-text {
  margin: 0;
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 400;
  font-size: 24px;
  line-height: 1.15;
  color: var(--vb-ink);
  -webkit-font-smoothing: none;
}

.ft-legal {
  margin: 0;
  font-size: 13px;
  color: var(--vb-ink-muted);
}

.ft-nav {
  grid-column: span 3;
}

.ft-repo {
  grid-column: span 2;
}

.ft-contact {
  grid-column: span 3;
}

.ft-tile-label {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  color: var(--vb-ink-muted);
}

.ft-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ft-link {
  font-size: 15px;
  font-weight: 500;
  color: var(--vb-ink);
  text-decoration: none;
}

@media (hover: hover) {
  .ft-link:hover {
    color: var(--vb-accent);
  }
}

.ft-mono-val {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--vb-ink);
  word-break: break-word;
}

.ft-mono-sub {
  margin: 0;
  font-size: 13px;
  color: var(--vb-ink-muted);
}

.ft-channel-link {
  font-size: 15px;
  font-weight: 600;
  color: var(--vb-accent);
  text-decoration: none;
  word-break: break-word;
}

.ft-lower {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 8px;
}

.ft-wordmark-tile {
  grid-column: span 8;
  min-height: 220px;
  background-color: var(--vb-dark-ground);
  color: var(--vb-dark-ink);
  align-items: center;
  justify-content: center;
}

.ft-wordmark-lockup {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 20px;
}

.ft-big-wordmark {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: clamp(40px, 6.2vw, 92px);
  line-height: 1;
  color: var(--vb-dark-ink);
  -webkit-font-smoothing: none;
}

.ft-action-tile {
  grid-column: span 4;
  min-height: 220px;
  background-color: var(--vb-accent);
  color: var(--vb-on-accent);
  text-decoration: none;
  transition: background-color 150ms ease-out;
}

@media (hover: hover) {
  .ft-action-tile:hover {
    background-color: var(--vb-accent-strong);
  }
}

.ft-action-label {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-weight: 700;
  font-size: 30px;
  line-height: 1.05;
  color: var(--vb-on-accent);
  -webkit-font-smoothing: none;
}

.ft-action-arrow {
  align-self: flex-end;
  color: var(--vb-on-accent);
}

/* Responsive Breakpoints */
@media (max-width: 899px) {
  .table-wrap {
    overflow-x: visible;
  }

  .palette-table thead {
    display: none;
  }

  .palette-table,
  .palette-table tbody,
  .palette-table tr,
  .palette-table td {
    display: block;
    width: 100%;
  }

  .palette-table tr {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-areas:
      "token ratio"
      "light dark"
      "role role";
    gap: 12px;
    padding: 16px 0;
    border-bottom: 1px solid #d0d5dd;
  }

  .palette-table td {
    padding: 0;
    border-bottom: 0;
  }

  .cell-label {
    display: block;
    margin-bottom: 6px;
    font-size: 13px;
    font-weight: 700;
    color: var(--vb-ink-muted);
  }

  .td-token {
    grid-area: token;
  }

  .td-token code {
    white-space: normal;
    overflow-wrap: anywhere;
  }

  .td-light {
    grid-area: light;
  }

  .td-dark {
    grid-area: dark;
  }

  .td-role {
    grid-area: role;
  }

  .td-ratio {
    grid-area: ratio;
    justify-self: end;
    text-align: right;
  }

  .palette-table .td-swatch {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    white-space: normal;
  }

  .swatch-box {
    width: 32px;
    height: 32px;
    margin-right: 0;
  }
}

@media (max-width: 1024px) {
  .vb-hero-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .vb-hero-h1 {
    font-size: clamp(36px, 6.2vw, 56px);
  }

  .vb-four-cols {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .anatomy-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .anatomy-notes-col.is-left {
    text-align: left;
  }

  .anatomy-notes-col {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }

  .ft-statement,
  .ft-nav,
  .ft-repo,
  .ft-contact,
  .ft-wordmark-tile,
  .ft-action-tile {
    grid-column: span 6;
  }
}

/* One column stacks the hero copy directly under the header. The gap a section needs keeps the header
   action from reading as a kicker sitting on the headline. */
@media (min-width: 641px) and (max-width: 1024px) {
  .vb-hero {
    padding-block: 72px clamp(48px, 6vw, 84px);
  }
}

@media (max-width: 640px) {
  /* The phone gets the same four section links as the desktop bar, as a compact two-row menu under
     the wordmark: hiding them left the footer as the only way into the guide. */
  .vb-nav {
    order: 3;
    flex: 1 1 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 16px;
  }

  .vb-brand-link {
    order: 1;
  }

  .vb-topbar .vb-primary-btn {
    order: 2;
  }

  .vb-nav-link {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding-block: 0;
  }

  .vb-hero-h1 {
    font-size: clamp(32px, 8.6vw, 42px);
  }

  .hf-row {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 6px 10px;
  }

  .hf-row-date {
    grid-column: 1;
    grid-row: 1;
  }

  .hf-row-status {
    grid-column: 2;
    grid-row: 1;
  }

  .hf-row-name {
    grid-column: 1 / -1;
    grid-row: 2;
  }

  .hf-row-place {
    display: none;
  }

  .vb-four-cols,
  .anatomy-notes-col,
  .retirement-grid,
  .gallery-grid,
  .diff-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .plate-polarity {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .edge-chart {
    grid-template-columns: minmax(0, 1fr);
    height: auto;
    gap: 8px;
    padding-inline: 20px;
    padding-bottom: 24px;
  }

  .edge-bar-btn {
    flex-direction: row-reverse;
    align-items: center;
    justify-content: flex-end;
    gap: 12px;
    height: 44px;
  }

  .edge-bar-fill {
    height: 36px;
    width: max(68px, var(--bar-pct));
    align-items: center;
    justify-content: flex-start;
  }

  .edge-bar-val {
    padding-bottom: 0;
    opacity: 1;
    font-size: 20px;
  }

  .ft-statement,
  .ft-nav,
  .ft-repo,
  .ft-contact,
  .ft-wordmark-tile,
  .ft-action-tile {
    grid-column: span 12;
  }

  .ft-wordmark-tile,
  .ft-action-tile {
    min-height: 160px;
  }

  /* The action label is a label, not a second headline: at 30px it merged with the wordmark above it
     into one six-word block that wrapped to three lines on a phone. */
  .ft-action-label {
    font-size: 22px;
  }
}
</style>
