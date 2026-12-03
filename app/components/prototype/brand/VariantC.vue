<template>
  <div ref="rootEl" class="vc-root">
    <!-- Chapter 1: Hero (Auditorium #111113) -->
    <header class="vc-chapter vc-ch-auditorium vc-hero">
      <div class="vc-inner vc-hero-inner">
        <div class="hero-top-row" data-reveal>
          <div class="hero-brand">
            <BadgeEmblem
              :size="28"
              frame-color="#f9fafb"
              beacon-color="#ff6b81"
              label="Emblema Eventos Tech"
            />
            <span class="hero-wordmark">Eventos Tech</span>
          </div>

          <div class="hero-top-actions">
            <a href="#kit-digital" class="hero-top-cta">
              Abrir o kit digital
            </a>
          </div>
        </div>

        <div class="hero-main">
          <h1 class="hero-title">Eventos Tech</h1>
          <p class="hero-lead">
            Guia de marca do calendário aberto de conferências, meetups e workshops presenciais de tecnologia no Brasil.
          </p>
          <div class="hero-actions">
            <a href="#cracha-ao-vivo" class="hero-cta">
              Gerar crachá e OG
            </a>
            <a
              :href="BRAND_SITE.submitUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="hero-top-link"
            >
              Submeter evento
            </a>
          </div>
        </div>

        <nav class="folder-stack" aria-label="Capítulos do guia de marca" data-reveal>
          <a
            v-for="tab in CHAPTER_TABS"
            :key="tab.href"
            :href="tab.href"
            class="folder-tab"
            :style="{ backgroundColor: tab.bg, color: tab.ink }"
            :aria-label="tab.label"
          >
            <span class="folder-tab-long" aria-hidden="true">{{ tab.label }}</span>
            <span class="folder-tab-short" aria-hidden="true">{{ tab.short }}</span>
          </a>
        </nav>
      </div>
    </header>

    <main>
      <!-- Chapter 2: Live Thing (Badge Crimson #b81d38) -->
      <section id="cracha-ao-vivo" class="vc-chapter vc-ch-crimson">
        <div class="vc-inner">
          <h2 class="ch-title" data-reveal>Crachá e cartão OG</h2>
          <p class="ch-lead vc-on-crimson" data-reveal>
            Escolha um encontro real da agenda 2026 e alterne entre claro e escuro para inspecionar três peças ao vivo.
          </p>

          <LiveBadgeStudio :events="events" />
        </div>
      </section>

      <!-- Chapter 3: Galeria da Cena Presencial (Chalk #fafafa) -->
      <section id="cena-real" class="vc-chapter vc-ch-chalk">
        <div class="vc-inner">
          <h2 class="ch-title" data-reveal>Cena presencial real</h2>
          <p class="ch-lead vc-muted-light" data-reveal>
            Banners verificados de conferências brasileiras acoplados diretamente às suas etiquetas de identificação.
          </p>

          <div class="gallery-grid">
            <article
              v-for="(item, idx) in galleryTiles"
              :key="item.src"
              class="gallery-tile"
              data-reveal
            >
              <div class="gallery-frame">
                <img
                  :src="item.src"
                  :alt="item.alt"
                  width="600"
                  height="600"
                  class="gallery-img"
                >
              </div>
              <div
                class="gallery-strip"
                :style="{
                  backgroundColor: stripTheme(idx).bg,
                  color: stripTheme(idx).ink,
                }"
              >
                <div class="strip-row-meta tabular-nums">
                  <span>{{ item.city }}</span>
                  <span :style="{ color: stripTheme(idx).muted }">{{ item.dateLabel }}</span>
                </div>
                <p class="strip-event-name">
                  {{ item.eventName }}
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <!-- Chapter 4: Anatomia do Emblema & Aposentadoria (Cool Ash #efeff1) -->
      <section id="emblema" class="vc-chapter vc-ch-ash">
        <div class="vc-inner">
          <h2 class="ch-title" data-reveal>Emblema e legado</h2>
          <p class="ch-lead vc-muted-light" data-reveal>
            Um crachá de 16×16 pixels com fenda de cordão e picote lateral para substituir o calendário genérico.
          </p>

          <div class="lab-grid">
            <div class="lab-block lab-light" data-reveal>
              <p class="lab-title">Escala · Giz (#fafafa)</p>
              <div class="lab-body">
                <div class="lockup-horizontal">
                  <BadgeEmblem :size="40" frame-color="#111113" beacon-color="#b81d38" decorative />
                  <span class="lockup-wordmark">Eventos Tech</span>
                </div>
                <div class="scale-row">
                  <div class="scale-item">
                    <BadgeEmblem :size="16" frame-color="#111113" beacon-color="#b81d38" decorative />
                    <span class="scale-spec tabular-nums">16 px</span>
                  </div>
                  <div class="scale-item">
                    <BadgeEmblem :size="32" frame-color="#111113" beacon-color="#b81d38" decorative />
                    <span class="scale-spec tabular-nums">32 px</span>
                  </div>
                  <div class="scale-item">
                    <BadgeEmblem :size="64" frame-color="#111113" beacon-color="#b81d38" decorative />
                    <span class="scale-spec tabular-nums">64 px</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="lab-block lab-dark" data-reveal>
              <p class="lab-title">Polaridade · Auditório (#111113)</p>
              <div class="lab-body">
                <div class="lockup-horizontal">
                  <BadgeEmblem :size="40" frame-color="#f9fafb" beacon-color="#ff6b81" decorative />
                  <span class="lockup-wordmark">Eventos Tech</span>
                </div>
                <div class="scale-row">
                  <div class="scale-item">
                    <BadgeEmblem :size="16" frame-color="#f9fafb" beacon-color="#ff6b81" decorative />
                    <span class="scale-spec tabular-nums">16 px</span>
                  </div>
                  <div class="scale-item">
                    <BadgeEmblem :size="32" frame-color="#f9fafb" beacon-color="#ff6b81" decorative />
                    <span class="scale-spec tabular-nums">32 px</span>
                  </div>
                  <div class="scale-item">
                    <BadgeEmblem :size="64" frame-color="#f9fafb" beacon-color="#ff6b81" decorative />
                    <span class="scale-spec tabular-nums">64 px</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="lab-block lab-crimson" data-reveal>
              <p class="lab-title">Carmim (#b81d38)</p>
              <div class="lockup-stacked">
                <BadgeEmblem :size="56" frame-color="#fafafa" beacon-color="#111113" decorative />
                <span class="lockup-wordmark">Eventos Tech</span>
              </div>
            </div>

            <div class="lab-block lab-mono" data-reveal>
              <p class="lab-title">Monocromático P&amp;B</p>
              <div class="lockup-stacked">
                <BadgeEmblem :size="56" frame-color="#111113" beacon-color="#111113" decorative />
                <span class="lockup-wordmark">Eventos Tech</span>
              </div>
            </div>
          </div>

          <div class="anatomy-grid">
            <div
              v-for="part in EMBLEM_ANATOMY"
              :key="part.part"
              class="anatomy-tile"
              data-reveal
            >
              <p class="anatomy-name">{{ part.part }}</p>
              <p class="anatomy-coords tabular-nums">{{ part.coords }}</p>
              <p class="anatomy-note">{{ part.note }}</p>
            </div>
          </div>

          <div class="compare-grid">
            <div class="compare-tile compare-retired" data-reveal>
              <div class="compare-mark">
                <RetiredCalendarMark :size="64" frame-color="#46464f" spark-color="#46464f" />
              </div>
              <h3 class="compare-heading">Calendário aposentado</h3>
              <p class="compare-text">
                Silhueta genérica de agenda com estrela central. A 16 px confunde-se com ícones de sistema operacional e não remete a encontros presenciais.
              </p>
            </div>

            <div class="compare-tile compare-active" data-reveal>
              <div class="compare-mark">
                <BadgeEmblem :size="64" frame-color="#f9fafb" beacon-color="#ff6b81" />
              </div>
              <h3 class="compare-heading">Emblema crachá</h3>
              <p class="compare-text">
                Clipe superior, fenda de cordão, picote lateral de ingresso e farol carmim. Reconhecível como objeto físico de conferência em qualquer tamanho.
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- Chapter 5: Paleta Light + Dark & Tipografia Cartaz (Auditorium #111113) -->
      <section id="paleta" class="vc-chapter vc-ch-auditorium">
        <div class="vc-inner">
          <h2 class="ch-title" data-reveal>Paleta e escala</h2>
          <p class="ch-lead" data-reveal>
            Tokens semânticos em claro e escuro combinados à escala de cartaz com PixelOperator e Space Mono.
          </p>

          <div class="table-scroll" data-reveal>
            <table class="palette-table">
              <thead>
                <tr>
                  <th scope="col">Token</th>
                  <th scope="col">Modo claro</th>
                  <th scope="col">Modo escuro</th>
                  <th scope="col">Uso</th>
                  <th scope="col">Contraste WCAG</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in PALETTE_TOKENS" :key="row.token">
                  <td class="token-cell">{{ row.token }}</td>
                  <td class="hex-cell is-light tabular-nums">
                    <span class="cell-label">Claro</span>
                    <span class="swatch-box" :style="{ backgroundColor: row.lightHex }" aria-hidden="true" />
                    {{ row.lightHex }}
                  </td>
                  <td class="hex-cell is-dark tabular-nums">
                    <span class="cell-label">Escuro</span>
                    <span class="swatch-box" :style="{ backgroundColor: row.darkHex }" aria-hidden="true" />
                    {{ row.darkHex }}
                  </td>
                  <td class="role-cell">
                    <span class="cell-label">Uso</span>
                    {{ row.role }}
                  </td>
                  <td class="ratio-cell tabular-nums">
                    <span class="cell-label">Contraste</span>
                    {{ row.contrastNote }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="poster-list" aria-label="Espécime tipográfico em escala de cartaz">
            <div
              v-for="(row, idx) in POSTER_SCALE_ROWS"
              :key="row.label"
              class="poster-line"
              data-reveal
            >
              <span class="poster-word" :class="`poster-step-${idx}`">
                {{ row.label }}
              </span>
              <span class="poster-detail tabular-nums">
                {{ stats[row.statKey] }} {{ row.unit }} · {{ row.spec }}
              </span>
            </div>
          </div>
        </div>
      </section>

      <!-- Chapter 6: Kit Digital Completo (Chalk #fafafa) -->
      <section id="kit-digital" class="vc-chapter vc-ch-chalk">
        <div class="vc-inner">
          <h2 class="ch-title" data-reveal>Kit digital completo</h2>
          <p class="ch-lead vc-muted-light" data-reveal>
            Aba do navegador, avatar quadrado, cabeçalho de repositório e prévia interativa da listagem real.
          </p>

          <DigitalKitC :events="events" />
        </div>
      </section>

      <!-- Chapter 7: Voz, Faça/Evite & Emenda DESIGN.md (Cool Ash #efeff1) -->
      <section id="voz" class="vc-chapter vc-ch-ash">
        <div class="vc-inner">
          <h2 class="ch-title" data-reveal>Voz e emenda</h2>
          <p class="ch-lead vc-muted-light" data-reveal>
            Português brasileiro direto ao ponto, verbos de ação nos botões e registro explícito de decisões no contrato visual.
          </p>

          <div class="voice-grid">
            <article
              v-for="pair in VOICE_PAIRS"
              :key="pair.context"
              class="voice-card"
              data-reveal
            >
              <p class="voice-context">{{ pair.context }}</p>
              <div class="voice-prefer">
                <span class="voice-tag is-prefer">Prefira</span>
                <p class="voice-copy">{{ pair.prefer }}</p>
              </div>
              <div class="voice-avoid">
                <span class="voice-tag is-avoid">Evite</span>
                <p class="voice-copy">{{ pair.avoid }}</p>
              </div>
            </article>
          </div>

          <div class="amendment-box" data-reveal>
            <div class="amendment-head">
              <h3 class="amendment-title">Emenda para DESIGN.md</h3>
              <button
                type="button"
                class="copy-btn"
                @click="copyAmendment"
              >
                Copiar emenda
              </button>
            </div>
            <p class="copy-status" role="status" aria-live="polite">
              {{ copyFeedback }}
            </p>
            <pre class="amendment-pre"><code>{{ DESIGN_MD_AMENDMENT }}</code></pre>
          </div>
        </div>
      </section>
    </main>

    <!-- Chapter 8: Tiled Footer (Auditorium #111113) -->
    <footer class="vc-chapter vc-ch-auditorium vc-footer">
      <div class="vc-inner">
        <h2 class="ch-title" data-reveal>Calendário aberto</h2>

        <div class="footer-upper-row">
          <div class="footer-tile footer-statement" data-reveal>
            <p class="footer-lead">
              Agenda comunitária da cena presencial brasileira de tecnologia.
            </p>
            <p class="footer-legal">
              Dados curados em Markdown e validados em build estático.
            </p>
          </div>

          <nav class="footer-tile footer-nav" aria-label="Navegação de rodapé" data-reveal>
            <ul class="footer-link-list">
              <li v-for="tab in CHAPTER_TABS" :key="tab.href">
                <a :href="tab.href" class="footer-nav-link">{{ tab.label }}</a>
              </li>
            </ul>
          </nav>

          <div class="footer-tile footer-tz" data-reveal>
            <p class="footer-meta-label">Fuso de referência</p>
            <p class="footer-meta-value tabular-nums">Brasil · America/Sao_Paulo</p>
          </div>

          <div class="footer-tile footer-repo" data-reveal>
            <p class="footer-meta-label">Código aberto</p>
            <a
              :href="BRAND_SITE.repoUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="footer-repo-link"
            >
              {{ BRAND_SITE.repo }}
            </a>
          </div>
        </div>

        <div class="footer-lower-row">
          <div class="footer-wordmark-tile" data-reveal>
            <BadgeEmblem :size="56" frame-color="#111113" beacon-color="#b81d38" decorative />
            <span class="footer-big-wordmark">Eventos Tech</span>
          </div>

          <a
            :href="BRAND_SITE.submitUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="footer-cta-tile"
            data-reveal
          >
            <span class="footer-cta-label">Submeter evento</span>
            <svg
              class="footer-cta-arrow"
              viewBox="0 0 32 32"
              width="36"
              height="36"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M7 25L25 7M11 7H25V21"
                stroke="currentColor"
                stroke-width="3"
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
import RetiredCalendarMark from './RetiredCalendarMark.vue'
import BadgeEmblem from './variant-c/BadgeEmblem.vue'
import DigitalKitC from './variant-c/DigitalKitC.vue'
import LiveBadgeStudio from './variant-c/LiveBadgeStudio.vue'
import {
  CHAPTER_TABS,
  DESIGN_MD_AMENDMENT,
  EMBLEM_ANATOMY,
  GALLERY_STRIP_THEMES,
  PALETTE_TOKENS,
  POSTER_SCALE_ROWS,
  VOICE_PAIRS,
  type GalleryStripTheme,
} from './variant-c/brandData'
import {
  BRAND_SITE,
  type PrototypeBrandProps,
  type PrototypeGalleryItem,
} from './types'

const props = defineProps<PrototypeBrandProps>()

const rootEl = ref<HTMLElement | null>(null)
const copyFeedback = ref('')

const FALLBACK_GALLERY: PrototypeGalleryItem[] = [
  {
    src: '/prototype/brand/tdc-poa-2026.jpg',
    alt: 'Banner TDC Experience Porto Alegre 2026',
    caption: 'TDC Experience Porto Alegre 2026',
    eventName: 'TDC Experience Porto Alegre',
    city: 'Porto Alegre, RS',
    dateLabel: '3–4 dez 2026',
  },
  {
    src: '/prototype/brand/devopsdays-recife-2026.jpg',
    alt: 'Banner DevOpsDays Recife 2026',
    caption: 'DevOpsDays Recife 2026',
    eventName: 'DevOpsDays Recife',
    city: 'Recife, PE',
    dateLabel: '10–11 dez 2026',
  },
  {
    src: '/prototype/brand/devfest-santos-2026.jpg',
    alt: 'Banner DevFest Santos 2026',
    caption: 'DevFest Santos 2026',
    eventName: 'DevFest Santos',
    city: 'Santos, SP',
    dateLabel: '12 dez 2026',
  },
  {
    src: '/prototype/brand/analytics-summit-2026.png',
    alt: 'Banner Analytics Summit 2026',
    caption: 'Analytics Summit Presencial 2026',
    eventName: 'Analytics Summit Presencial',
    city: 'São Paulo, SP',
    dateLabel: '5 dez 2026',
  },
]

const galleryTiles = computed<PrototypeGalleryItem[]>(() => {
  if (props.gallery.length >= 4) {
    return props.gallery.slice(0, 4)
  }
  return FALLBACK_GALLERY
})

function stripTheme(index: number): GalleryStripTheme {
  return GALLERY_STRIP_THEMES[index % GALLERY_STRIP_THEMES.length]!
}

async function copyAmendment(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(DESIGN_MD_AMENDMENT)
      copyFeedback.value = 'Emenda copiada para a área de transferência.'
      return
    }
    copyFeedback.value = 'Selecione e copie o bloco de código abaixo.'
  }
  catch {
    copyFeedback.value = 'Não foi possível acessar a área de transferência; copie manualmente.'
  }
}

let observer: IntersectionObserver | null = null
let safetyTimer: number | null = null

function revealAll(nodes: HTMLElement[]): void {
  for (const node of nodes) {
    node.style.transitionDelay = '0ms'
    node.setAttribute('data-revealed', 'true')
  }
}

onMounted(() => {
  const root = rootEl.value
  if (!root) return

  const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'))
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (reducedMotion || typeof IntersectionObserver === 'undefined') {
    revealAll(nodes)
    return
  }

  root.classList.add('vc-anim-ready')

  const viewportBottom = window.innerHeight * 1.05
  let initialIndex = 0
  const pending: HTMLElement[] = []

  for (const node of nodes) {
    const rect = node.getBoundingClientRect()
    if (rect.top <= viewportBottom) {
      node.style.transitionDelay = `${Math.min(initialIndex * 65, 260)}ms`
      node.setAttribute('data-revealed', 'true')
      initialIndex += 1
    }
    else {
      pending.push(node)
    }
  }

  observer = new IntersectionObserver(
    (entries) => {
      let batchIndex = 0
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const target = entry.target as HTMLElement
        target.style.transitionDelay = `${Math.min(batchIndex * 75, 300)}ms`
        target.setAttribute('data-revealed', 'true')
        observer?.unobserve(target)
        batchIndex += 1
      }
    },
    { threshold: 0.06, rootMargin: '0px 0px -20px 0px' },
  )

  for (const node of pending) {
    observer.observe(node)
  }

  safetyTimer = window.setTimeout(() => {
    revealAll(nodes)
    observer?.disconnect()
  }, 1500)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  if (safetyTimer !== null) {
    window.clearTimeout(safetyTimer)
  }
})
</script>

<style scoped>
.vc-root {
  --font-pixel: "PixelOperator", ui-monospace, monospace;
  --font-sans: "Space Mono", ui-monospace, monospace;
  --font-body: "Space Mono", ui-monospace, monospace;

  font-family: "Space Mono", ui-monospace, monospace;
  color: #111113;
  background-color: #111113;
  overflow-x: clip;
}

.vc-root :deep(h1),
.vc-root :deep(h2),
.vc-root :deep(h3),
.vc-root h1,
.vc-root h2,
.vc-root h3 {
  font-family: "PixelOperator", ui-monospace, monospace;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
  text-wrap: balance;
}

.vc-anim-ready :deep([data-reveal]:not([data-revealed="true"])),
.vc-anim-ready [data-reveal]:not([data-revealed="true"]) {
  opacity: 0;
  transform: translateY(14px);
}

.vc-anim-ready :deep([data-reveal]),
.vc-anim-ready [data-reveal] {
  transition: opacity 260ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
}

.vc-anim-ready :deep([data-reveal="true"]),
.vc-anim-ready [data-reveal="true"],
.vc-anim-ready :deep([data-reveal][data-revealed="true"]),
.vc-anim-ready [data-reveal][data-revealed="true"] {
  opacity: 1;
  transform: translateY(0);
}

.vc-chapter {
  width: 100%;
  padding-block: 72px;
}

.vc-ch-auditorium {
  background-color: #111113;
  color: #f9fafb;
}

.vc-ch-crimson {
  background-color: #b81d38;
  color: #fafafa;
}

.vc-ch-chalk {
  background-color: #fafafa;
  color: #111113;
}

.vc-ch-ash {
  background-color: #efeff1;
  color: #111113;
}

.vc-inner {
  width: 100%;
  max-width: 1200px;
  margin-inline: auto;
  padding-inline: 24px;
}

/* Chapter 1: Hero */
.vc-hero {
  padding-top: 24px;
  padding-bottom: 0;
}

.vc-hero-inner {
  display: flex;
  flex-direction: column;
  gap: 36px;
}

.hero-top-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}

.hero-brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.hero-wordmark {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 22px;
  font-weight: 700;
  line-height: 1;
  color: #f9fafb;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.hero-top-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 4px;
  font-size: 15px;
  font-weight: 700;
  color: #f9fafb;
  text-decoration: underline;
  text-underline-offset: 4px;
  transition: color 150ms ease-out;
}

@media (hover: hover) {
  .hero-top-link:hover {
    color: #ff6b81;
  }
}

.hero-top-link:focus-visible {
  outline: 2px solid #ff6b81;
  outline-offset: 2px;
}

.hero-top-actions {
  display: flex;
  align-items: center;
}

.hero-top-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 10px 20px;
  background-color: #b81d38;
  color: #fafafa;
  font-size: 15px;
  font-weight: 700;
  text-decoration: none;
  transition: background-color 150ms ease-out;
}

@media (hover: hover) {
  .hero-top-cta:hover {
    background-color: #8f142a;
  }
}

.hero-top-cta:focus-visible {
  outline: 2px solid #f9fafb;
  outline-offset: 3px;
}

/* The headline is painted on the first frame; the arrival only adds motion to it. Gating its opacity
   behind the reveal observer left the title blank for the first moments of the page. */
.hero-main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 20px;
  animation: hero-main-in 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes hero-main-in {
  from {
    transform: translateY(14px);
  }

  to {
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-main {
    animation: none;
  }
}

.hero-title {
  margin: 0;
  font-size: clamp(56px, 8.6vw, 132px);
  font-weight: 700;
  line-height: 0.94;
  color: #f9fafb;
  max-width: 100%;
}

.hero-lead {
  margin: 0;
  font-size: clamp(16px, 1.35vw, 18px);
  line-height: 1.55;
  max-width: 56ch;
  color: #f9fafb;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.hero-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 12px 24px;
  background-color: #b81d38;
  color: #fafafa;
  font-size: 16px;
  font-weight: 700;
  text-decoration: none;
  transition: background-color 150ms ease-out;
}

@media (hover: hover) {
  .hero-cta:hover {
    background-color: #8f142a;
  }
}

.hero-cta:focus-visible {
  outline: 2px solid #fafafa;
  outline-offset: 3px;
}

.folder-stack {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
  align-items: end;
  padding-top: 12px;
}

.folder-tab {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 12px 14px 10px;
  font-size: 14px;
  font-weight: 700;
  text-align: center;
  text-decoration: none;
  clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 100%, 0 100%);
  transition: transform 150ms ease-out;
}

.folder-tab-short {
  display: none;
}

@media (hover: hover) {
  .folder-tab:hover {
    transform: translateY(-4px);
  }
}

.folder-tab:focus-visible {
  outline: 2px solid #f9fafb;
  outline-offset: 2px;
}

/* Shared section headings and copy */
.ch-title {
  margin: 0 0 16px;
  font-size: clamp(34px, 4.4vw, 60px);
  font-weight: 700;
  line-height: 0.98;
}

.ch-lead {
  margin: 0 0 32px;
  font-size: clamp(16px, 1.3vw, 18px);
  line-height: 1.6;
  max-width: 62ch;
}

.vc-on-crimson {
  color: #fafafa;
}

.vc-muted-light {
  color: #111113;
}

/* Chapter 3: Gallery tiles with attached label strips */
.gallery-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.gallery-tile {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.gallery-frame {
  width: 100%;
  aspect-ratio: 1 / 1;
  background-color: #e2e2e6;
  overflow: hidden;
}

.gallery-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.gallery-strip {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
  min-height: 92px;
  padding: 12px;
}

.strip-row-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px;
  font-size: 13px;
  line-height: 1.3;
}

.strip-event-name {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.3;
}

/* Chapter 4: Emblem Lab & Retirement */
.lab-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 32px 12px;
  margin-bottom: 24px;
}

/* Four specimen blocks of two widths, never four identical cards in a row. */
@media (min-width: 761px) {
  .lab-light {
    grid-column: span 7;
  }

  .lab-dark {
    grid-column: span 5;
  }

  .lab-crimson {
    grid-column: span 5;
  }

  .lab-mono {
    grid-column: span 7;
  }
}

.lab-block {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 20px;
  padding: 24px;
}

.lab-light {
  background-color: #fafafa;
  color: #111113;
}

.lab-dark {
  background-color: #111113;
  color: #f9fafb;
}

.lab-crimson {
  background-color: #b81d38;
  color: #fafafa;
}

.lab-mono {
  background-color: #ffffff;
  color: #111113;
}

.lab-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
}

/* The scale legend stands beside the lockup, so its size captions are never a small line sitting
   above the wordmark specimen. */
.lab-body {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px 24px;
}

.scale-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 24px;
}

.scale-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.scale-spec {
  font-size: 13px;
}

.lockup-horizontal {
  display: flex;
  align-items: center;
  gap: 12px;
}

.lockup-stacked {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

.lockup-wordmark {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 28px;
  font-weight: 700;
  line-height: 1;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.anatomy-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 24px;
}

.anatomy-tile {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 20px;
  background-color: #fafafa;
  color: #111113;
}

.anatomy-name {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
}

.anatomy-coords {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: #b81d38;
}

.anatomy-note {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: #46464f;
}

.compare-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.compare-tile {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 24px;
}

.compare-retired {
  background-color: #e2e2e6;
  color: #111113;
}

.compare-active {
  background-color: #111113;
  color: #f9fafb;
}

.compare-mark {
  display: flex;
  align-items: center;
  min-height: 72px;
}

.compare-heading {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
  line-height: 1.05;
}

.compare-text {
  margin: 0;
  font-size: 16px;
  line-height: 1.55;
  max-width: 54ch;
}

/* Chapter 5: Palette Table & Poster Scale List */
.table-scroll {
  width: 100%;
  overflow-x: auto;
  margin-bottom: 96px;
}

.palette-table {
  width: 100%;
  min-width: 680px;
  border-collapse: collapse;
  background-color: #1b1b1f;
  color: #f9fafb;
  font-size: 14px;
}

.palette-table th,
.palette-table td {
  padding: 12px 14px;
  text-align: left;
  border: 1px solid #26262c;
}

.palette-table th {
  background-color: #26262c;
  font-weight: 700;
  color: #f9fafb;
}

.token-cell {
  font-weight: 700;
  color: #ff6b81;
}

.hex-cell {
  white-space: nowrap;
}

.swatch-box {
  display: inline-block;
  width: 14px;
  height: 14px;
  vertical-align: middle;
  margin-right: 8px;
  border: 1px solid #46464f;
}

/* The column labels only exist once the table collapses into one block per token. */
.cell-label {
  display: none;
}

.poster-list {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding-block: 16px;
}

.poster-line {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 24px;
  padding-block: 6px;
}

.poster-word {
  font-family: "PixelOperator", ui-monospace, monospace;
  line-height: 0.94;
  color: #f9fafb;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
  transition: color 150ms ease-out;
}

@media (hover: hover) {
  .poster-line:hover .poster-word {
    color: #ff6b81;
  }
}

.poster-step-0 {
  font-size: clamp(44px, 7.2vw, 96px);
  font-weight: 700;
}

.poster-step-1 {
  font-size: clamp(36px, 5.2vw, 64px);
  font-weight: 700;
}

.poster-step-2 {
  font-size: clamp(30px, 4vw, 48px);
  font-weight: 400;
}

.poster-step-3 {
  font-size: clamp(24px, 2.8vw, 32px);
  font-weight: 400;
}

.poster-step-4 {
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 20px;
  font-weight: 700;
}

.poster-detail {
  font-size: 16px;
  color: #a6a6b2;
  white-space: nowrap;
}

/* Chapter 7: Voice & DESIGN.md Amendment */
.voice-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 28px;
}

.voice-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  background-color: #fafafa;
  color: #111113;
}

.voice-context {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: #111113;
}

.voice-prefer,
.voice-avoid {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px;
}

.voice-prefer {
  background-color: #efeff1;
}

.voice-avoid {
  background-color: #e2e2e6;
}

.voice-tag {
  align-self: flex-start;
  padding: 2px 8px;
  font-size: 13px;
  font-weight: 700;
}

.voice-tag.is-prefer {
  background-color: #146c43;
  color: #fafafa;
}

.voice-tag.is-avoid {
  background-color: #b81d38;
  color: #fafafa;
}

.voice-copy {
  margin: 0;
  font-size: 15px;
  line-height: 1.5;
  color: #111113;
}

.amendment-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 24px;
  background-color: #111113;
  color: #f9fafb;
}

.amendment-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.amendment-title {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
  color: #f9fafb;
}

.copy-btn {
  min-height: 44px;
  padding: 10px 18px;
  background-color: #b81d38;
  color: #fafafa;
  border: 0;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 150ms ease-out;
}

@media (hover: hover) {
  .copy-btn:hover {
    background-color: #8f142a;
  }
}

.copy-btn:focus-visible {
  outline: 2px solid #fafafa;
  outline-offset: 2px;
}

.copy-status {
  margin: 0;
  min-height: 20px;
  font-size: 14px;
  color: #5ce09e;
}

.amendment-pre {
  margin: 0;
  padding: 16px;
  background-color: #1b1b1f;
  color: #f9fafb;
  font-family: "Space Mono", ui-monospace, monospace;
  font-size: 14px;
  line-height: 1.55;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

/* Chapter 8: Tiled Footer */
.vc-footer {
  padding-bottom: 104px;
}

.footer-upper-row {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 8px;
}

.footer-tile {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 196px;
  padding: 20px;
  background-color: #1b1b1f;
  color: #f9fafb;
}

.footer-statement {
  grid-column: span 4;
}

.footer-nav {
  grid-column: span 3;
  background-color: #26262c;
}

.footer-tz {
  grid-column: span 2;
}

.footer-repo {
  grid-column: span 3;
  background-color: #26262c;
}

.footer-lead {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.4;
}

.footer-legal {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: #a6a6b2;
}

.footer-link-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.footer-nav-link,
.footer-repo-link {
  color: #f9fafb;
  font-size: 15px;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 4px;
  word-break: break-word;
  transition: color 150ms ease-out;
}

@media (hover: hover) {
  .footer-nav-link:hover,
  .footer-repo-link:hover {
    color: #ff6b81;
  }
}

.footer-nav-link:focus-visible,
.footer-repo-link:focus-visible {
  outline: 2px solid #ff6b81;
  outline-offset: 2px;
}

.footer-meta-label {
  margin: 0;
  font-size: 14px;
  color: #a6a6b2;
}

.footer-meta-value {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #f9fafb;
}

.footer-lower-row {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 8px;
}

.footer-wordmark-tile {
  grid-column: span 8;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 20px;
  min-height: 220px;
  padding: 24px;
  background-color: #f9fafb;
  color: #111113;
}

.footer-big-wordmark {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: clamp(44px, 6.2vw, 88px);
  font-weight: 700;
  line-height: 0.95;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.footer-cta-tile {
  grid-column: span 4;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 220px;
  padding: 24px;
  background-color: #b81d38;
  color: #fafafa;
  text-decoration: none;
  transition: background-color 150ms ease-out;
}

@media (hover: hover) {
  .footer-cta-tile:hover {
    background-color: #8f142a;
  }
}

.footer-cta-tile:focus-visible {
  outline: 2px solid #fafafa;
  outline-offset: 3px;
}

.footer-cta-label {
  font-family: "PixelOperator", ui-monospace, monospace;
  font-size: 32px;
  font-weight: 700;
  line-height: 1.05;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.footer-cta-arrow {
  align-self: flex-end;
}

@media (max-width: 960px) {
  .gallery-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .anatomy-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .footer-statement,
  .footer-nav,
  .footer-tz,
  .footer-repo {
    grid-column: span 6;
  }

  .footer-wordmark-tile,
  .footer-cta-tile {
    grid-column: span 12;
  }
}

@media (max-width: 899px) {
  .table-scroll {
    overflow-x: visible;
  }

  .palette-table {
    min-width: 0;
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
    gap: 14px;
    padding: 16px;
    border: 1px solid #26262c;
  }

  .palette-table td {
    padding: 0;
    border: 0;
  }

  .cell-label {
    display: block;
    margin-bottom: 6px;
    font-size: 13px;
    font-weight: 700;
    color: #a6a6b2;
  }

  .token-cell {
    grid-area: token;
    overflow-wrap: anywhere;
  }

  .hex-cell {
    white-space: normal;
  }

  .hex-cell.is-light {
    grid-area: light;
  }

  .hex-cell.is-dark {
    grid-area: dark;
  }

  .role-cell {
    grid-area: role;
  }

  .ratio-cell {
    grid-area: ratio;
    justify-self: end;
    text-align: right;
  }

  .swatch-box {
    display: block;
    width: 32px;
    height: 32px;
    margin: 0 0 8px;
  }
}

@media (max-width: 760px) {
  .vc-chapter {
    padding-block: 52px;
  }

  .vc-hero {
    padding-top: 16px;
    padding-bottom: 0;
  }

  .vc-inner {
    padding-inline: 16px;
  }

  .vc-hero-inner {
    gap: 24px;
  }

  .folder-stack {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .folder-tab:last-child {
    grid-column: 1 / -1;
  }

  .lab-grid,
  .compare-grid,
  .voice-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .poster-line {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }

  .poster-detail {
    white-space: normal;
  }
}

@media (max-width: 600px) {
  /* One row of five equal tabs under a single trapezoid top edge. Stacked 2/2/1 the signature device
     turned into a diagonal stair and the fifth tab fell across the chapter boundary. */
  .folder-stack {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 0;
    align-items: stretch;
    padding-top: 10px;
    clip-path: polygon(16px 0, calc(100% - 16px) 0, 100% 100%, 0 100%);
  }

  .folder-tab {
    clip-path: none;
    min-height: 52px;
    padding: 10px 4px 8px;
    font-size: 13px;
    line-height: 1.15;
    overflow-wrap: anywhere;
  }

  .folder-tab:last-child {
    grid-column: auto;
  }

  .folder-tab-long {
    display: none;
  }

  .folder-tab-short {
    display: inline;
  }
}

@media (max-width: 520px) {
  .anatomy-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .footer-statement,
  .footer-nav,
  .footer-tz,
  .footer-repo {
    grid-column: span 12;
    min-height: auto;
  }

  .footer-wordmark-tile,
  .footer-cta-tile {
    min-height: 160px;
  }
}
</style>
