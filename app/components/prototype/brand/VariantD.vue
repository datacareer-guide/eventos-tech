<template>
  <div ref="rootEl" class="vd-root">
    <!-- 1. Hero: a large dark field the navigation opens inside -->
    <header id="topo" class="vd-hero">
      <div class="vd-hero-inner">
        <div class="vd-hero-bar">
          <a href="#topo" class="vd-hero-brand">
            <AlmanacStamp
              :size="24"
              primary-color="#f9fafb"
              accent-color="#ff6b81"
              aria-label="Selo ET do Eventos Tech"
            />
            <span class="vd-hero-brand-name">Eventos Tech</span>
          </a>

          <a
            :href="BRAND_SITE.submitUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="vd-hero-link"
          >
            Submeter evento
          </a>
        </div>

        <div class="vd-hero-main">
          <div class="vd-hero-copy">
            <h1 class="vd-h1">Eventos Tech</h1>
            <p class="vd-hero-lead">
              Guia de marca do crachá que identifica a agenda aberta de conferências, meetups e workshops de tecnologia no Brasil.
            </p>
            <div class="vd-hero-actions">
              <a href="#kit-digital" class="vd-hero-action">Abrir o kit digital</a>
              <a href="#cracha" class="vd-hero-link">Ver o crachá</a>
            </div>
          </div>

          <!-- A segunda massa do quadro: o selo em 300 px, apoiado na mesma linha de base da coluna do
               título (o pé da fileira de ações). O wordmark continua sendo a única coisa na escala do
               quadro; o selo é a peça que fecha a metade direita. -->
          <figure class="vd-hero-seal">
            <AlmanacStamp
              :size="300"
              primary-color="#f9fafb"
              accent-color="#ff6b81"
              aria-label="Selo ET em 300 pixels, apoiado na linha de base do título"
            />
            <figcaption class="vd-hero-seal-note">
              Selo ET · 16×16 · farol carmim
            </figcaption>
          </figure>
        </div>

        <nav class="vd-hero-index" aria-label="Capítulos do guia de marca">
          <a
            v-for="chapter in CHAPTERS"
            :key="chapter.href"
            :href="chapter.href"
            class="vd-index-link"
          >
            {{ chapter.label }}
          </a>
        </nav>
      </div>
    </header>

    <main>
      <!-- 2. A marca: anatomia do selo, wordmark, mesa de polaridades -->
      <section id="marca" class="vd-section vd-ground">
        <div class="vd-wrap">
          <div class="vd-head" data-reveal>
            <h2 class="vd-h2">A marca</h2>
            <p class="vd-lede">
              Duas peças e um só registro: o selo ET numa grade de 16 por 16 pixels, o wordmark em PixelOperator 700. Sem fotografia e sem pictograma ao lado do nome.
            </p>
          </div>

          <div class="vd-mark-grid">
            <div class="vd-mark-stage" data-reveal>
              <figure class="vd-mark-plate">
                <!-- A grade que o texto promete, desenhada: 16 colunas e 16 linhas de uma casa cada, um
                     degrau de tom entre casas vizinhas. Nada de fio de 1 px e nada de gradiente. -->
                <span class="vd-mark-specimen">
                  <svg
                    class="vd-mark-cells"
                    viewBox="0 0 16 16"
                    width="240"
                    height="240"
                    shape-rendering="crispEdges"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <defs>
                      <pattern id="vdMarkCells" width="2" height="2" patternUnits="userSpaceOnUse">
                        <rect width="1" height="1" fill="#e2e2e6" />
                        <rect x="1" y="1" width="1" height="1" fill="#e2e2e6" />
                      </pattern>
                    </defs>
                    <rect width="16" height="16" fill="url(#vdMarkCells)" />
                  </svg>
                  <AlmanacStamp
                    :size="240"
                    :primary-color="FAROL.light.ink"
                    :accent-color="FAROL.light.accent"
                    aria-label="Selo ET na grade inteira de 16 por 16 pixels"
                  />
                </span>
                <figcaption class="vd-mark-caption">
                  Grade de 16 × 16 desenhada atrás do selo: uma casa por célula, um degrau de tom entre casas vizinhas. Só neste espécime de 240 px — em 16 px a grade viraria ruído.
                </figcaption>
              </figure>
              <ul class="vd-mark-parts">
                <li v-for="part in D_BADGE_PARTS" :key="part.part" class="vd-mark-part">
                  <span class="vd-mark-part-name">{{ part.part }}</span>
                  <span class="vd-mark-part-coords">{{ part.coords }}</span>
                  <span class="vd-mark-part-note">{{ part.note }}</span>
                </li>
              </ul>
            </div>

            <div class="vd-wordmark-panel" data-reveal>
              <div class="vd-wordmark-field">
                <span class="vd-wordmark">Eventos Tech<span class="vd-wordmark-block" aria-hidden="true" /></span>
              </div>
              <p class="vd-wordmark-rule">
                O wordmark é tipografia pura: PixelOperator 700 e um bloco quadrado em acento no fim. O selo nunca entra ao lado do nome, só no favicon, no avatar e no crachá.
              </p>
              <p class="vd-wordmark-meta">
                Marca em 2 arquivos · wordmark.svg · almanac-stamp.svg
              </p>
            </div>
          </div>

          <div class="vd-mesa">
            <div class="vd-mesa-controls" data-reveal>
              <p class="vd-field-label">Polaridade de fundo</p>
              <div class="vd-choice-row" role="group" aria-label="Selecionar polaridade de fundo">
                <button
                  v-for="polarity in D_POLARITIES"
                  :key="polarity.id"
                  type="button"
                  class="vd-choice"
                  :class="{ 'is-active': selectedPolarityId === polarity.id }"
                  :aria-pressed="selectedPolarityId === polarity.id"
                  @click="selectedPolarityId = polarity.id"
                >
                  <span
                    class="vd-choice-swatch"
                    :style="{ backgroundColor: polarity.bgHex }"
                    aria-hidden="true"
                  />
                  {{ polarity.label }}
                </button>
              </div>

              <p class="vd-field-label">Escala de aplicação</p>
              <div class="vd-choice-row" role="group" aria-label="Selecionar escala de aplicação">
                <button
                  v-for="scale in D_SCALES"
                  :key="scale.id"
                  type="button"
                  class="vd-choice"
                  :class="{ 'is-active': selectedScaleId === scale.id }"
                  :aria-pressed="selectedScaleId === scale.id"
                  @click="selectedScaleId = scale.id"
                >
                  {{ scale.label }}
                </button>
              </div>

              <div class="vd-readout">
                <p class="vd-readout-line">
                  <span class="vd-readout-label">Tinta sobre o fundo</span>
                  <span class="vd-readout-value">{{ inkReadout }}</span>
                </p>
                <p class="vd-readout-line">
                  <span class="vd-readout-label">Acento sobre o fundo</span>
                  <span class="vd-readout-value">{{ accentReadout }}</span>
                </p>
              </div>
            </div>

            <div class="vd-mesa-plate" data-reveal>
              <div
                class="vd-mesa-stage"
                :style="{
                  backgroundColor: activePolarity.bgHex,
                  color: activePolarity.primaryHex,
                }"
              >
              <div class="vd-mesa-center">
                <span
                  v-if="activeScale.isWordmark"
                  class="vd-mesa-wordmark"
                >Eventos Tech<span
                  class="vd-wordmark-block"
                  :style="{ backgroundColor: activePolarity.accentHex }"
                  aria-hidden="true"
                /></span>
                <AlmanacStamp
                  v-else
                  :size="activeScale.pixelSize"
                  :primary-color="activePolarity.primaryHex"
                  :accent-color="activePolarity.accentHex"
                  :aria-label="`Selo ET em ${activeScale.pixelSize} pixels sobre ${activePolarity.label}`"
                />
              </div>

              <div class="vd-mesa-foot">
                <p class="vd-mesa-meta" :style="{ color: activePolarity.mutedHex }">
                  {{ activePolarity.label }} · {{ activePolarity.bgHex }} · {{ activeScale.label }}
                </p>
                <p class="vd-mesa-note" :style="{ color: activePolarity.mutedHex }">
                  {{ activePolarity.usageNote }}
                </p>
                <p class="vd-mesa-note" :style="{ color: activePolarity.mutedHex }">
                  {{ activeScale.contextNote }}
                </p>
              </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. Paleta farol: abre no próprio par de tokens; o texto vem embaixo, não ao lado do título -->
      <section id="paleta" class="vd-section vd-surface">
        <div class="vd-wrap">
          <div class="vd-open" data-reveal>
            <h2 class="vd-h2">Paleta farol em dois campos</h2>

            <p class="vd-open-note vd-pair">
              <span>Dez tokens em par claro e escuro.</span>
              <span>Cada amostra imprime o contraste real da própria combinação, recalculado aqui em vez de copiado de uma tabela.</span>
            </p>
          </div>

          <div class="vd-palette">
            <div class="vd-pal-row vd-pal-heads">
              <p class="vd-pal-colhead">
                <span>Claro</span>
                <span class="vd-pal-colhex">{{ FAROL.light.ground }}</span>
              </p>
              <p class="vd-pal-colhead">
                <span>Escuro</span>
                <span class="vd-pal-colhex">{{ FAROL.dark.ground }}</span>
              </p>
            </div>
            <div
              v-for="row in D_TOKEN_ROWS"
              :key="row.token"
              class="vd-pal-row"
              data-reveal
            >
              <div class="vd-pal-cell vd-pal-light">
                <span class="vd-pal-slot">
                  <span
                    class="vd-pal-chip"
                    :style="{ backgroundColor: row.light.hex, color: row.light.ink }"
                  >
                    <span class="vd-pal-ratio">{{ row.light.ratio }}</span>
                    <span class="vd-pal-grade">{{ row.light.grade }}</span>
                  </span>
                </span>
                <span class="vd-pal-meta">
                  <code class="vd-pal-token">{{ row.token }}</code>
                  <span class="vd-pal-hex">{{ row.light.hex }}</span>
                  <span class="vd-pal-role">{{ row.role }}</span>
                  <span class="vd-pal-pairing">{{ row.light.pairing }}</span>
                </span>
              </div>

              <div class="vd-pal-cell vd-pal-dark">
                <span class="vd-pal-slot">
                  <span
                    class="vd-pal-chip"
                    :style="{ backgroundColor: row.dark.hex, color: row.dark.ink }"
                  >
                    <span class="vd-pal-ratio">{{ row.dark.ratio }}</span>
                    <span class="vd-pal-grade">{{ row.dark.grade }}</span>
                  </span>
                </span>
                <span class="vd-pal-meta">
                  <code class="vd-pal-token">{{ row.token }}</code>
                  <span class="vd-pal-hex">{{ row.dark.hex }}</span>
                  <span class="vd-pal-role">{{ row.role }}</span>
                  <span class="vd-pal-pairing">{{ row.dark.pairing }}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. Tipografia: abre no espécime de 52 px em tamanho real, o texto vem embaixo -->
      <section id="tipografia" class="vd-section vd-dark">
        <div class="vd-wrap">
          <div class="vd-open vd-open-end" data-reveal>
            <h2 class="vd-h2">Tipografia</h2>

            <div class="vd-specimen">
              <div class="vd-specimen-row">
                <p
                  class="vd-specimen-line vd-scale-pixel"
                  :style="{ fontSize: `${displaySpec.fontSizePx}px` }"
                >
                  {{ displaySpec.sample }}
                </p>
                <p class="vd-specimen-meta">
                  {{ displaySpec.level }} · {{ displaySpec.family }} · {{ displaySpec.sizeLabel }}
                </p>
              </div>
            </div>

            <p class="vd-open-note vd-pair">
              <span>Duas famílias, nenhuma terceira.</span>
              <span>PixelOperator carrega display, títulos e datas; IBM Plex Mono conduz texto corrido, controles e tabelas.</span>
            </p>
          </div>

          <div class="vd-type-grid">
            <div class="vd-faces">
              <div class="vd-face vd-face-pixel">
                <p class="vd-face-sample">Eventos Tech</p>
                <p class="vd-face-name">PixelOperator 700</p>
                <p class="vd-face-note">
                  Display, títulos e datas. Sem suavização e sem ligaduras, nunca abaixo de 16 px.
                </p>
              </div>
              <div class="vd-face vd-face-mono">
                <p class="vd-face-sample-mono">
                  Agenda aberta revisada em pull request
                </p>
                <p class="vd-face-name">IBM Plex Mono</p>
                <p class="vd-face-note">
                  Texto, controles e tabelas. Figuras tabulares em toda data e contador.
                </p>
              </div>
            </div>

            <div class="vd-scale">
              <div
                v-for="spec in scaleSpecs"
                :key="spec.level"
                class="vd-scale-row"
                data-reveal
              >
                <p
                  class="vd-scale-sample"
                  :class="{ 'vd-scale-pixel': spec.isPixel }"
                  :style="{ fontSize: `${spec.fontSizePx}px` }"
                >
                  {{ spec.sample }}
                </p>
                <p class="vd-scale-meta">
                  {{ spec.level }} · {{ spec.family }} · {{ spec.sizeLabel }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 5. Crachá: abre na peça, com o texto embaixo dela -->
      <section id="cracha" class="vd-section vd-surface">
        <div class="vd-wrap">
          <div class="vd-open" data-reveal>
            <h2 class="vd-h2">O crachá</h2>

            <div class="vd-badge-open">
              <article
                data-ui
                class="vd-badge-hero"
                aria-label="Crachá de conferência em tamanho de uso"
              >
                <div class="vd-badge-slotbar" aria-hidden="true">
                  <span class="vd-badge-slot" />
                </div>
                <div class="vd-badge-body">
                  <div class="vd-badge-top">
                    <AlmanacStamp
                      :size="64"
                      primary-color="#111113"
                      accent-color="#b81d38"
                      aria-label="Selo ET impresso no crachá"
                    />
                    <span class="vd-badge-format">{{ badgeEvent.formatLabel }}</span>
                  </div>
                  <p class="vd-badge-name">{{ badgeEvent.name }}</p>
                  <p class="vd-badge-place">{{ badgeEvent.venue ?? badgeEvent.placeLabel }}</p>
                  <p class="vd-badge-date">{{ badgeEvent.dateLabel }}</p>
                </div>
                <div class="vd-badge-stub">
                  <span v-if="badgeTag" class="vd-badge-cfp">{{ badgeTag }}</span>
                  <span class="vd-badge-code">{{ badgeEvent.monthLabel }}</span>
                </div>
              </article>

              <div class="vd-badge-notes">
                <div class="vd-badge-note-block">
                  <p class="vd-badge-note-title">No cordão</p>
                  <p class="vd-badge-note">
                    A fenda no topo prende o cordão de credenciamento e mantém o crachá legível de longe.
                  </p>
                </div>
                <div class="vd-badge-note-block">
                  <p class="vd-badge-note-title">No picote</p>
                  <p class="vd-badge-note">
                    O talão à direita guarda o mês e o código do evento, o que sobra depois que a recepção destaca a entrada.
                  </p>
                </div>
                <div class="vd-badge-note-block">
                  <p class="vd-badge-note-title">Na parede</p>
                  <p class="vd-badge-note">
                    Em 256 px o mesmo selo vira placa de palco, sem redesenho e sem versão nova do arquivo.
                  </p>
                </div>
              </div>
            </div>

            <p class="vd-open-note vd-pair">
              <span>O mesmo objeto em três tamanhos.</span>
              <span>16 px no favicon, 256 px na recepção do evento e o crachá na mão de quem chega.</span>
            </p>
          </div>

          <h3 class="vd-h3">Três encontros da agenda</h3>

          <p class="vd-rule-line vd-pair">
            <span>O card é o mesmo do site: banner quando o evento tem um, card de texto quando não tem — nada de moldura vazia no lugar da foto.</span>
            <span>A etiqueta só existe quando há ação: o CFP aberto, com o prazo dele.</span>
          </p>

          <div class="vd-event-cards">
            <article
              v-for="(card, index) in archiveCards"
              :key="card.item.path"
              class="vd-event-card"
              data-reveal
              :class="[`vd-card-${index}`, { 'is-text': !card.banner }]"
              :aria-label="`Card de ${card.item.name}`"
            >
              <img
                v-if="card.banner"
                :src="card.banner.src"
                :alt="card.banner.alt"
                width="640"
                height="320"
                loading="lazy"
                decoding="async"
                class="vd-card-media"
                :class="{ 'is-letterboxed': isLetterboxed(card.item.path) }"
                :data-card-path="card.item.path"
                @load="readImageRatio(card.item.path, $event)"
                @error="bannerFailed.add(card.item.path)"
              >
              <div class="vd-card-main">
                <div class="vd-card-top">
                  <AlmanacStamp
                    :size="24"
                    primary-color="#111113"
                    accent-color="#b81d38"
                    aria-label="Selo ET do card"
                  />
                </div>
                <p class="vd-card-name">{{ card.item.name }}</p>
                <div class="vd-card-meta">
                  <time
                    :datetime="card.item.startDate ?? undefined"
                    class="vd-card-line vd-card-date"
                  >
                    <CalendarDaysIcon class="vd-card-icon" aria-hidden="true" />
                    {{ card.item.dateLabel }}
                  </time>
                </div>
                <p class="vd-card-line">
                  <MapPinIcon class="vd-card-icon" aria-hidden="true" />
                  <span>{{ card.item.placeLabel }}</span>
                </p>
                <p v-if="cardTag(card.item)" class="vd-card-tag-row">
                  <span class="vd-card-cfp">{{ cardTag(card.item) }}</span>
                </p>
                <ul v-if="card.item.categories.length" class="vd-card-tags">
                  <li v-for="tag in card.item.categories" :key="tag" class="vd-card-tag">{{ tag }}</li>
                </ul>
                <p class="vd-card-excerpt">{{ card.item.excerpt }}</p>
              </div>
            </article>
          </div>

          <p v-if="bannerCredits" class="vd-card-credit">
            <span class="vd-card-credit-label">Banners no card</span>
            <span>{{ bannerCredits }}.</span>
          </p>
        </div>
      </section>

      <!-- 6. Kit digital: OG no formato do crachá, avatar, favicon, README -->
      <section id="kit-digital" class="vd-section vd-ground">
        <div class="vd-wrap">
          <div class="vd-head" data-reveal>
            <h2 class="vd-h2">Kit digital</h2>
            <p class="vd-lede">
              O selo em aba de navegador, avatar, banner de projeto e nos dois cartões que abrem quando
              a home ou um evento futuro é compartilhado.
            </p>
          </div>

          <div class="vd-kit">
            <article
              data-ui
              class="vd-kit-og"
              data-reveal
              aria-label="Cartão de compartilhamento 1200 por 630 com um evento real"
            >
              <p class="vd-kit-label">Compartilhamento · 1200×630</p>
              <div class="vd-og-stage">
                <div
                  class="vd-og"
                  :style="ogTone.style"
                  :data-polarity="activePolarity.isDark ? 'dark' : 'light'"
                >
                  <!-- O campo é da marca: wordmark em cima, domínio embaixo. O crachá é um objeto pousado nele. -->
                  <p class="vd-og-wordmark">Eventos Tech<span class="vd-wordmark-block" aria-hidden="true" /></p>

                  <div class="vd-og-badge">
                    <div class="vd-og-slotbar" aria-hidden="true">
                      <span class="vd-og-slot" />
                    </div>

                    <div class="vd-og-frame">
                      <div class="vd-og-body">
                        <div class="vd-og-top">
                          <AlmanacStamp
                            class="vd-og-stamp"
                            :size="180"
                            :primary-color="ogTone.ink"
                            :accent-color="ogTone.accent"
                            aria-label="Selo ET impresso no cartão"
                          />
                          <span class="vd-og-format">{{ ogEvent.formatLabel }}</span>
                        </div>

                        <div class="vd-og-middle">
                          <p class="vd-og-name">{{ ogEvent.name }}</p>
                        </div>

                        <div class="vd-og-foot">
                          <p class="vd-og-meta">
                            <span class="vd-og-date">{{ ogEvent.dateLabel }}</span>
                            <span class="vd-og-place">{{ ogEvent.placeLabel }}</span>
                          </p>
                          <span v-if="ogTag" class="vd-og-cfp">{{ ogTag }}</span>
                        </div>
                      </div>

                      <div class="vd-og-stub">
                        <span class="vd-og-month">{{ ogEvent.monthLabel }}</span>
                        <span class="vd-og-code">{{ ogEventCode }}</span>
                        <span class="vd-og-notch" aria-hidden="true" />
                      </div>
                    </div>
                  </div>

                  <span class="vd-og-domain">{{ BRAND_SITE.domain }}</span>
                </div>
              </div>
            </article>

            <article
              data-ui
              class="vd-kit-og"
              data-reveal
              aria-label="Cartão de compartilhamento 1200 por 630 da home, sem evento e sem crachá"
            >
              <p class="vd-kit-label">Compartilhamento · site · 1200×630</p>
              <div class="vd-og-stage">
                <div
                  class="vd-og vd-og-home"
                  :style="ogTone.style"
                  :data-polarity="activePolarity.isDark ? 'dark' : 'light'"
                >
                  <!-- O mesmo campo da marca, sem evento: wordmark, uma frase e o domínio. O crachá fica
                       no cartão do evento; aqui quem anuncia é o catálogo. -->
                  <p class="vd-og-wordmark">Eventos Tech<span class="vd-wordmark-block" aria-hidden="true" /></p>
                  <p class="vd-og-claim">
                    <span>Eventos de tecnologia</span>
                    <span>no Brasil.</span>
                  </p>
                  <span class="vd-og-domain">{{ BRAND_SITE.domain }}</span>
                </div>
              </div>
            </article>

            <p class="vd-og-policy vd-pair">
              <span>Cartão por evento vale só para evento futuro.</span>
              <span>Depois que a data passa, o evento não ganha cartão.</span>
            </p>

            <article
              data-ui
              class="vd-kit-avatar"
              data-reveal
              aria-label="Avatar quadrado do projeto"
            >
              <p class="vd-kit-label">Avatar · GitHub e redes</p>
              <div class="vd-avatar-stage">
                <span class="vd-avatar-square">
                  <AlmanacStamp
                    :size="64"
                    primary-color="#f9fafb"
                    accent-color="#ff6b81"
                    aria-label="Selo ET sobre fundo Auditório"
                  />
                </span>
                <span class="vd-avatar-copy">
                  <span class="vd-avatar-handle">@eventos-tech</span>
                  <span class="vd-avatar-note">Farol #ff6b81 sobre Auditório #111113</span>
                </span>
              </div>
            </article>

            <article
              data-ui
              class="vd-kit-favicon"
              data-reveal
              aria-label="Favicon em aba de navegador"
            >
              <p class="vd-kit-label">Favicon · 16 e 32 px</p>
              <div class="vd-tab">
                <span class="vd-tab-chip">
                  <AlmanacStamp
                    :size="16"
                    primary-color="#111113"
                    accent-color="#b81d38"
                    aria-label="Selo ET em 16 pixels"
                  />
                  <span class="vd-tab-title">Eventos Tech · Dezembro de 2026</span>
                </span>
                <span class="vd-tab-url">{{ BRAND_SITE.domain }}</span>
              </div>
              <p class="vd-favicon-note">
                O selo é desenhado na grade inteira: em 16 px ainda aparecem o E, o T e o canal entre os dois.
              </p>
            </article>

            <article
              data-ui
              class="vd-kit-readme"
              data-reveal
              aria-label="Banner de README do repositório"
            >
              <p class="vd-kit-label">README · {{ BRAND_SITE.repo }}</p>
              <div class="vd-readme">
                <span class="vd-readme-brand">
                  <AlmanacStamp
                    :size="48"
                    primary-color="#f9fafb"
                    accent-color="#ff6b81"
                    aria-label="Selo ET no banner do repositório"
                  />
                  <span class="vd-readme-copy">
                    <span class="vd-readme-title">Eventos Tech</span>
                    <span class="vd-readme-sub">Agenda aberta de encontros presenciais de tecnologia no Brasil.</span>
                  </span>
                </span>
                <span class="vd-readme-meta">Markdown · PR</span>
              </div>
            </article>
          </div>
        </div>
      </section>

      <!-- 7. Série histórica: barras do arquivo, paleta e tipos do Crachá -->
      <section id="arquivo" class="vd-section vd-dark">
        <div class="vd-wrap">
          <div class="vd-arch">
            <div class="vd-arch-head" data-reveal>
              <h2 class="vd-h2">Eventos por ano</h2>
              <p class="vd-arch-figure">{{ stats.totalEvents }}</p>
              <p class="vd-arch-claim">eventos catalogados entre 2022 e 2027</p>
              <div class="vd-arch-readout" aria-live="polite">
                <span class="vd-arch-year">{{ activeYear.year }}</span>
                <span class="vd-arch-count">{{ activeYear.count }} registros</span>
                <span class="vd-arch-note">{{ activeYear.note }}</span>
              </div>
            </div>

            <div class="vd-arch-chart" data-reveal>
              <button
                v-for="bar in D_ARCHIVE_SERIES"
                :key="bar.year"
                type="button"
                class="vd-bar"
                data-reveal
                :class="{ 'is-active': activeYearKey === bar.year }"
                :aria-label="`${bar.year}: ${bar.count} eventos. ${bar.note}`"
                @mouseenter="activeYearKey = bar.year"
                @focus="activeYearKey = bar.year"
                @click="activeYearKey = bar.year"
              >
                <span class="vd-bar-value">{{ bar.count }}</span>
                <span
                  class="vd-bar-fill"
                  :style="{ '--vd-bar-pct': `${Math.round((bar.count / maxArchiveCount) * 100)}%` }"
                >
                  <span class="vd-bar-year">{{ bar.year }}</span>
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- 8. Voz e regras: abre na primeira regra já em diff, o diff restante em duas colunas -->
      <section id="voz" class="vd-section vd-surface">
        <div class="vd-wrap">
          <div class="vd-open" data-reveal>
            <h2 class="vd-h2">Voz e regras</h2>

            <div class="vd-diff-lead">
              <p class="vd-diff-context">
                <span>{{ voiceLead.context }}</span>
                <span class="vd-diff-origin">{{ voiceLead.origin }}</span>
              </p>
              <p class="vd-diff-line vd-diff-avoid is-lead">
                <span class="vd-diff-sigil" aria-hidden="true">−</span>
                <span>{{ voiceLead.avoidLine }}</span>
              </p>
              <p class="vd-diff-line vd-diff-do is-lead">
                <span class="vd-diff-sigil" aria-hidden="true">+</span>
                <span>{{ voiceLead.doLine }}</span>
              </p>
            </div>

            <p class="vd-open-note vd-pair">
              <span>Português direto, verbo de ação e nenhum ponto de exclamação.</span>
              <span>Cada regra entra como diff: a linha removida em cima, a aprovada embaixo.</span>
            </p>
          </div>

          <div class="vd-diff-grid">
            <div
              v-for="(row, index) in voiceRows"
              :key="`${row.context}-${index}`"
              class="vd-diff"
              data-reveal
            >
              <p class="vd-diff-context">
                <span>{{ row.context }}</span>
                <span class="vd-diff-origin">{{ row.origin }}</span>
              </p>
              <p class="vd-diff-line vd-diff-avoid">
                <span class="vd-diff-sigil" aria-hidden="true">−</span>
                <span>{{ row.avoidLine }}</span>
              </p>
              <p class="vd-diff-line vd-diff-do">
                <span class="vd-diff-sigil" aria-hidden="true">+</span>
                <span>{{ row.doLine }}</span>
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>

    <!-- 9. Rodapé na vibe do crachá -->
    <footer class="vd-footer">
      <div class="vd-wrap">
        <h2 class="vd-h2 vd-footer-title">Calendário aberto</h2>

        <div class="vd-footer-grid">
          <div class="vd-footer-tile vd-footer-statement">
            <p class="vd-footer-lead">
              Agenda comunitária da cena presencial brasileira de tecnologia.
            </p>
            <p class="vd-footer-small">
              Dados curados em Markdown e validados no build estático.
            </p>
          </div>

          <nav class="vd-footer-tile vd-footer-nav" aria-label="Navegação de rodapé">
            <ul class="vd-footer-list">
              <li v-for="chapter in CHAPTERS" :key="chapter.href">
                <a :href="chapter.href" class="vd-footer-link">{{ chapter.label }}</a>
              </li>
            </ul>
          </nav>

          <!-- Duas colunas de largura inteira: cada linha é rótulo à esquerda e dado à direita, então
               nenhum bloco fica com metade do painel vazia ao lado de uma linha só. -->
          <div class="vd-footer-tile vd-footer-facts">
            <div class="vd-fact">
              <span class="vd-fact-label">Fuso de referência</span>
              <span class="vd-fact-value">Brasil · America/Sao_Paulo · UTC−3</span>
            </div>
            <div class="vd-fact">
              <span class="vd-fact-label">Código aberto</span>
              <a
                :href="BRAND_SITE.repoUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="vd-footer-link"
              >
                {{ BRAND_SITE.repo }}
              </a>
            </div>
          </div>
        </div>

        <div class="vd-footer-base">
          <div class="vd-footer-mark">
            <AlmanacStamp
              :size="56"
              primary-color="#111113"
              accent-color="#b81d38"
              aria-label="Selo ET no rodapé"
            />
            <span class="vd-footer-wordmark">Eventos Tech<span class="vd-wordmark-block" aria-hidden="true" /></span>
          </div>

          <a
            :href="BRAND_SITE.submitUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="vd-footer-cta"
          >
            Submeter evento
          </a>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import AlmanacStamp from './variant-a/AlmanacStamp.vue'
import { CalendarDaysIcon, MapPinIcon } from '@heroicons/vue/16/solid'
import { TYPE_SPECIMENS, contrastRatio, wcagGrade } from './variant-a/brandData'
import {
  D_ARCHIVE_SERIES,
  D_BADGE_PARTS,
  D_CARD_BANNERS,
  D_POLARITIES,
  D_SCALES,
  D_TOKEN_ROWS,
  D_VOICE_DIFFS,
  FAROL,
  cfpTagLabel,
  eventShortCode,
  type DCardBanner,
  type DPolarityId,
  type DScaleId,
} from './variant-d/brandData'
import { BRAND_SITE, type PrototypeBrandProps, type PrototypeEventItem } from './types'

const props = defineProps<PrototypeBrandProps>()

const CHAPTERS = [
  { href: '#marca', label: 'Marca' },
  { href: '#paleta', label: 'Paleta' },
  { href: '#tipografia', label: 'Tipografia' },
  { href: '#cracha', label: 'Crachá' },
  { href: '#kit-digital', label: 'Kit digital' },
  { href: '#arquivo', label: 'Por ano' },
  { href: '#voz', label: 'Voz' },
] as const

// The section shows the rule instead of describing it: the first event is one the reader can act on
// (open CFP, DevOpsDays Vitória 2027, call until 9 December 2026), the other two are the no-tag case.
// `statusLabel` is dead in D — the tag comes from `hasOpenCfp`/`cfpEndDate` via `cfpTagLabel` — and
// stays empty here only because `PrototypeEventItem` still carries the field.
const FALLBACK_EVENTS: readonly PrototypeEventItem[] = [
  {
    path: '/events/2027/devopsdays-vitoria-2027',
    name: 'DevOpsDays Vitória 2027',
    startDate: '2027-01-23',
    endDate: '2027-01-23',
    dateLabel: '23 de janeiro de 2027',
    monthLabel: 'Janeiro de 2027',
    city: 'Vitória',
    state: 'ES',
    placeLabel: 'Vitória, ES',
    venue: 'Vitória Grand Hall',
    format: 'in-person',
    formatLabel: 'Presencial',
    categories: ['DevOps'],
    isFree: false,
    hasOpenCfp: true,
    cfpEndDate: '9 de dezembro de 2026',
    cfpEndIso: '2026-12-09',
    ticketsAvailable: true,
    statusLabel: '',
    localBanner: null,
    bannerAlt: null,
    excerpt: 'Chamada de propostas aberta até 9 de dezembro de 2026.',
    sourceUrl: null,
  },
  {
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
    cfpEndIso: null,
    ticketsAvailable: true,
    statusLabel: '',
    localBanner: null,
    bannerAlt: null,
    excerpt: 'Conferência presencial com trilhas técnicas em Porto Alegre.',
    sourceUrl: null,
  },
  {
    path: '/events/2026/devfest-santos-2026',
    name: 'DevFest Santos 2026',
    startDate: '2026-12-12',
    endDate: '2026-12-12',
    dateLabel: '12 de dezembro de 2026',
    monthLabel: 'Dezembro de 2026',
    city: 'Santos',
    state: 'SP',
    placeLabel: 'Santos, SP',
    venue: null,
    format: 'in-person',
    formatLabel: 'Presencial',
    categories: ['Comunidade'],
    isFree: true,
    hasOpenCfp: false,
    cfpEndDate: null,
    cfpEndIso: null,
    ticketsAvailable: false,
    statusLabel: '',
    localBanner: null,
    bannerAlt: null,
    excerpt: 'Encontro das comunidades Google Developer Groups no litoral paulista.',
    sourceUrl: null,
  },
  {
    path: '/events/2026/307-temporary-security-conference-2026',
    name: '307 Temporary Security Conference 2026',
    startDate: '2026-12-05',
    endDate: '2026-12-06',
    dateLabel: '5–6 de dezembro de 2026',
    monthLabel: 'Dezembro de 2026',
    city: 'São Paulo',
    state: 'SP',
    placeLabel: 'São Paulo, SP',
    venue: null,
    format: 'in-person',
    formatLabel: 'Presencial',
    categories: ['Segurança', 'Comunidade'],
    isFree: true,
    hasOpenCfp: false,
    cfpEndDate: null,
    cfpEndIso: null,
    ticketsAvailable: false,
    statusLabel: '',
    localBanner: null,
    bannerAlt: null,
    excerpt: 'Dois dias de conversas sobre segurança aplicada em São Paulo, com entrada gratuita.',
    sourceUrl: null,
  },
]

const selectedPolarityId = ref<DPolarityId>('giz')
const selectedScaleId = ref<DScaleId>('64')
const activeYearKey = ref<string>('2026')

const activePolarity = computed(
  () => D_POLARITIES.find(item => item.id === selectedPolarityId.value) ?? D_POLARITIES[0]!,
)

const activeScale = computed(
  () => D_SCALES.find(item => item.id === selectedScaleId.value) ?? D_SCALES[2]!,
)

// The type section opens on the display step set at its real size and keeps the rest as the table:
// the opening shows the 52 px line, the rows below carry the intermediate steps.
const displaySpec = computed(() => TYPE_SPECIMENS.find(spec => spec.level === 'Display') ?? TYPE_SPECIMENS[0]!)
const scaleSpecs = computed(() => TYPE_SPECIMENS.filter(spec => spec.level !== displaySpec.value.level))

// The voice section opens on the first rule already in diff; the rest is the two-column grid.
const voiceLead = computed(() => D_VOICE_DIFFS[0]!)
const voiceRows = computed(() => D_VOICE_DIFFS.slice(1))

const inkRatio = computed(() =>
  contrastRatio(activePolarity.value.primaryHex, activePolarity.value.bgHex),
)

// The share card is a brand field with the badge inside it. The operator asked for the calmer pair:
// white field with black type and red highlights, black field with white type and the same red — so the
// field takes the palette's ground and ink, the badge takes one tone step above it, and only the pieces
// that must pop (the wordmark's end block, the T of the seal, the CFP tag) carry the accent.
const ogTone = computed(() => {
  const tone = activePolarity.value.isDark ? FAROL.dark : FAROL.light
  const style: Record<string, string> = {
    '--og-field': tone.ground,
    '--og-field-ink': tone.ink,
    '--og-paper': tone.surface,
    '--og-band': tone.surfaceDeep,
    '--og-slot': tone.ground,
    '--og-ink': tone.ink,
    '--og-muted': tone.inkMuted,
    '--og-accent': tone.accent,
    '--og-on-accent': tone.onAccent,
    '--og-outside': tone.ground,
  }
  return { ink: tone.ink, accent: tone.accent, style }
})
const accentRatio = computed(() =>
  contrastRatio(activePolarity.value.accentHex, activePolarity.value.bgHex),
)
const inkReadout = computed(() => `${inkRatio.value.toFixed(2)}:1 · ${wcagGrade(inkRatio.value)}`)
const accentReadout = computed(() => `${accentRatio.value.toFixed(2)}:1 · ${wcagGrade(accentRatio.value)}`)

const maxArchiveCount = computed(() => Math.max(...D_ARCHIVE_SERIES.map(bar => bar.count)))

const activeYear = computed(
  () => D_ARCHIVE_SERIES.find(bar => bar.year === activeYearKey.value) ?? D_ARCHIVE_SERIES[4]!,
)

// Three real events for the badge, the share card and the cards. The open CFP comes first because it
// is the only tag this variant can show; the next two are picked without one, so the no-tag case is
// on screen and not only in the copy.
const bannerFailed = reactive(new Set<string>())
const bannerRatios = reactive<Record<string, number>>({})

/** The banner a card would show, before any runtime failure: `D_CARD_BANNERS` carries the files that
 * exist only for this variant plus their credit, and the shared prototype data supplies the rest. */
function bannerAsset(item: PrototypeEventItem): DCardBanner | null {
  const own = D_CARD_BANNERS[item.path]
  if (own) return own
  if (item.localBanner) {
    return { src: item.localBanner, alt: item.bannerAlt ?? item.name, credit: '' }
  }
  return null
}

function cardBanner(item: PrototypeEventItem): DCardBanner | null {
  if (bannerFailed.has(item.path)) return null
  return bannerAsset(item)
}

/** One row, one card of each state the site has: banner with an open CFP, banner without one, and
 * the text card for the event that has no banner at all. */
const archiveEvents = computed<PrototypeEventItem[]>(() => {
  const pool = props.events.length ? props.events : FALLBACK_EVENTS
  const withBanner = pool.filter(item => bannerAsset(item))
  const picked: PrototypeEventItem[] = []
  const push = (item: PrototypeEventItem | undefined): void => {
    if (!item || picked.length >= 3) return
    if (picked.some(existing => existing.path === item.path)) return
    picked.push(item)
  }
  push(withBanner.find(item => item.hasOpenCfp))
  push(withBanner.find(item => !item.hasOpenCfp))
  push(pool.find(item => !bannerAsset(item)))
  return picked
})

const archiveCards = computed(() =>
  archiveEvents.value.map(item => ({ item, banner: cardBanner(item) })),
)

/** Credits follow the files that are on screen, so a card without a banner adds nothing here. */
const bannerCredits = computed(() =>
  archiveCards.value
    .map(card => (card.banner?.credit ? `${card.item.name} (${card.banner.credit})` : null))
    .filter((row): row is string => Boolean(row))
    .join(' · '),
)

const cfpEvent = computed(() => archiveEvents.value.find(item => item.hasOpenCfp) ?? null)

// The badge anatomy and the share card both have to carry the tag, so both read the event with the
// open CFP; today the archive has exactly one, and a second one would not change the rule.
const badgeEvent = computed(() => cfpEvent.value ?? archiveEvents.value[0] ?? FALLBACK_EVENTS[0]!)
const ogEvent = computed(() => badgeEvent.value)
const ogEventCode = computed(() => eventShortCode(ogEvent.value.name, ogEvent.value.startDate))
const badgeTag = computed(() => cfpTagLabel(badgeEvent.value))
const ogTag = computed(() => cfpTagLabel(ogEvent.value))
const cardTag = (item: PrototypeEventItem): string | null => cfpTagLabel(item)

/* Image fit, read from the decoded file exactly like the site card does: a logo or a portrait banner
 * loses its text in a 2:1 crop, so it is letterboxed on paper instead. */
function readImageRatio(path: string, event: Event): void {
  const el = event.target as HTMLImageElement | null
  if (!el?.naturalWidth || !el.naturalHeight) return
  bannerRatios[path] = el.naturalWidth / el.naturalHeight
}

function isLetterboxed(path: string): boolean {
  const ratio = bannerRatios[path] ?? 0
  return ratio > 0 && ((ratio >= 2.4 && ratio <= 4.5) || ratio <= 1)
}

const rootEl = ref<HTMLElement | null>(null)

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

  // A banner decoded before hydration never fires `load`, and a broken one never fires `error`.
  for (const img of root.querySelectorAll<HTMLImageElement>('.vd-card-media')) {
    const path = img.dataset.cardPath
    if (!path || !img.complete) continue
    if (img.naturalWidth === 0) bannerFailed.add(path)
    else bannerRatios[path] = img.naturalWidth / img.naturalHeight
  }

  const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'))
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (reducedMotion || typeof IntersectionObserver === 'undefined') {
    revealAll(nodes)
    return
  }

  root.classList.add('vd-anim')

  const viewportBottom = window.innerHeight * 1.05
  let initialIndex = 0
  const pending: HTMLElement[] = []

  for (const node of nodes) {
    const rect = node.getBoundingClientRect()
    if (rect.top <= viewportBottom) {
      node.style.transitionDelay = `${Math.min(initialIndex * 60, 240)}ms`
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
        target.style.transitionDelay = `${Math.min(batchIndex * 70, 280)}ms`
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
  if (safetyTimer !== null) window.clearTimeout(safetyTimer)
})
</script>

<style scoped>
.vd-root {
  --font-pixel: "PixelOperator", ui-monospace, monospace;
  --font-text: "IBM Plex Mono", ui-monospace, monospace;

  --vd-ground: #fafafa;
  --vd-surface: #efeff1;
  --vd-surface-deep: #e2e2e6;
  --vd-ink: #111113;
  --vd-ink-muted: #46464f;
  --vd-accent: #b81d38;
  --vd-accent-strong: #8f142a;
  --vd-on-accent: #fafafa;

  --vd-dark-ground: #111113;
  --vd-dark-surface: #1b1b1f;
  --vd-dark-surface-deep: #26262c;
  --vd-dark-ink: #f9fafb;
  --vd-dark-ink-muted: #a6a6b2;
  --vd-dark-accent: #ff6b81;

  background-color: var(--vd-ground);
  color: var(--vd-ink);
  font-family: var(--font-text);
  font-size: 16px;
  line-height: 1.55;
  overflow-x: clip;
}

.vd-root :is(h1, h2, h3, .vd-wordmark, .vd-mesa-wordmark, .vd-face-sample) {
  font-family: var(--font-pixel);
  font-weight: 700;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
  text-wrap: balance;
}

.vd-wrap {
  width: 100%;
  max-width: 1200px;
  margin-inline: auto;
  padding-inline: 24px;
}

.vd-wordmark-block {
  display: inline-block;
  width: 0.18em;
  height: 0.18em;
  margin-inline-start: 0.12em;
  background-color: var(--vd-accent);
  vertical-align: baseline;
}

/* ---------------- reveal: the finished page under reduced motion ---------------- */
.vd-anim [data-reveal]:not([data-revealed="true"]) {
  opacity: 0;
  transform: translateY(14px);
}

.vd-anim [data-reveal] {
  transition:
    opacity 300ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
}

/* ---------------- 1. Hero ---------------- */
.vd-hero {
  display: flex;
  min-height: 72svh;
  background-color: var(--vd-dark-ground);
  color: var(--vd-dark-ink);
}

.vd-hero-inner {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 32px;
  width: 100%;
  max-width: 1200px;
  margin-inline: auto;
  padding: 20px 24px 28px;
}

.vd-hero-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.vd-hero-brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  color: var(--vd-dark-ink);
  text-decoration: none;
}

.vd-hero-brand-name {
  font-family: var(--font-pixel);
  font-size: 20px;
  font-weight: 700;
  line-height: 1;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

/* Uma só ação cheia no primeiro quadro: "Abrir o kit digital". Os outros dois caminhos são
   links de texto, na altura do texto pequeno, para não disputarem o olho com a ação. */
.vd-hero-action:focus-visible,
.vd-hero-link:focus-visible,
.vd-index-link:focus-visible,
.vd-choice:focus-visible,
.vd-bar:focus-visible,
.vd-footer-link:focus-visible,
.vd-footer-cta:focus-visible,
.vd-footer-mark:focus-visible {
  outline: 2px solid var(--vd-dark-ink);
  outline-offset: 3px;
}

.vd-hero-main {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 0.6fr);
  align-items: end;
  gap: 40px;
  animation: vd-hero-in 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes vd-hero-in {
  from {
    transform: translateY(14px);
  }

  to {
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .vd-hero-main {
    animation: none;
  }
}

.vd-hero-copy {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.vd-h1 {
  margin: 0;
  font-size: clamp(40px, 7.8vw, 112px);
  line-height: 0.94;
  letter-spacing: -0.02em;
  color: var(--vd-dark-ink);
}

.vd-hero-lead {
  margin: 0;
  max-width: 44ch;
  font-size: 20px;
  line-height: 1.6;
  color: var(--vd-dark-ink);
}

.vd-hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px;
}

.vd-hero-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 12px 24px;
  background-color: var(--vd-accent);
  color: var(--vd-on-accent);
  font-size: 16px;
  font-weight: 600;
  text-decoration: none;
  transition: background-color 140ms ease-out;
}

@media (hover: hover) {
  .vd-hero-action:hover {
    background-color: var(--vd-accent-strong);
  }
}

.vd-hero-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--vd-dark-ink);
  font-size: 16px;
  text-decoration: underline;
  text-underline-offset: 4px;
}

@media (hover: hover) {
  .vd-hero-link:hover {
    color: var(--vd-dark-accent);
  }
}

/* O selo em 300 px é a segunda massa do quadro: ele fica apoiado na mesma linha de base da coluna do
   título, com a legenda no pé. A metade direita passa a ter peso próprio em vez de um selo solto. */
.vd-hero-seal {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12px;
  margin: 0;
  min-width: 0;
}

.vd-hero-seal :deep(svg) {
  flex: 0 0 auto;
  max-width: 100%;
}

.vd-hero-seal-note {
  color: var(--vd-dark-ink-muted);
  font-size: 13px;
  line-height: 1.4;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.vd-hero-index {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  padding-top: 20px;
}

.vd-index-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--vd-dark-ink);
  font-size: 16px;
  text-decoration: none;
  transition: color 140ms ease-out;
}

@media (hover: hover) {
  .vd-index-link:hover {
    color: var(--vd-dark-accent);
  }
}

/* ---------------- shared section frame ---------------- */
.vd-section {
  padding-block: 96px;
}

.vd-ground {
  background-color: var(--vd-ground);
  color: var(--vd-ink);
}

.vd-surface {
  background-color: var(--vd-surface);
  color: var(--vd-ink);
}

.vd-dark {
  background-color: var(--vd-dark-ground);
  color: var(--vd-dark-ink);
}

.vd-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
  align-items: start;
  gap: 16px 56px;
  margin-bottom: 48px;
}

.vd-h2 {
  margin: 0;
  font-size: clamp(28px, 3.2vw, 46px);
  line-height: 0.98;
  letter-spacing: -0.01em;
}

.vd-h3 {
  margin: 64px 0 24px;
  font-size: 24px;
  line-height: 1.1;
}

.vd-lede {
  margin: 0;
  max-width: 56ch;
  font-size: 16px;
  line-height: 1.6;
}

/* A abertura de seção que leva o texto embaixo do artefato: o artefato ocupa a faixa inteira e a
   frase se divide em duas medidas embaixo dele, então nenhuma faixa fica com metade do chão vazia. */
.vd-open {
  display: flex;
  flex-direction: column;
  gap: 24px;
  margin-bottom: 48px;
}

/* Duas aberturas variam o próprio título para a página não ser uma só placa: aqui o título encosta na
   borda direita do artefato (o espécime de tipos), não na margem da página. O texto corrido continua
   na margem esquerda, que a página inteira compartilha. */
.vd-open-end .vd-h2 {
  text-align: end;
}

.vd-pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px 56px;
  margin: 0;
  font-size: 16px;
  line-height: 1.6;
}

.vd-pair > span {
  display: block;
  max-width: 46ch;
}

/* ---------------- 2. A marca ---------------- */
.vd-mark-grid {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 16px;
  align-items: stretch;
}

.vd-mark-stage {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 24px;
  align-items: center;
  padding: 28px;
  background-color: var(--vd-surface);
}

.vd-mark-plate {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  margin: 0;
}

/* O selo de 240 px sobre a grade de 16 × 16 desenhada: as duas peças usam o mesmo viewBox, então cada
   célula do desenho cai exatamente sobre um pixel do selo. */
.vd-mark-specimen {
  position: relative;
  display: block;
  line-height: 0;
  flex: 0 0 auto;
}

.vd-mark-specimen > svg {
  display: block;
}

.vd-mark-cells {
  position: absolute;
  inset: 0;
  display: block;
}

.vd-mark-caption {
  margin: 0;
  max-width: 32ch;
  font-size: 16px;
  line-height: 1.45;
  color: var(--vd-ink-muted);
}

.vd-mark-parts {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.vd-mark-part {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.vd-mark-part-name {
  font-size: 20px;
  font-weight: 600;
}

.vd-mark-part-coords {
  font-size: 16px;
  color: var(--vd-ink-muted);
  font-variant-numeric: tabular-nums;
}

.vd-mark-part-note {
  font-size: 16px;
  line-height: 1.5;
  color: var(--vd-ink-muted);
  max-width: 34ch;
}

.vd-wordmark-panel {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 28px;
  background-color: var(--vd-ink);
  color: var(--vd-dark-ink);
}

.vd-wordmark-field {
  display: flex;
  align-items: baseline;
  padding: 24px;
  background-color: var(--vd-dark-surface);
  color: var(--vd-dark-ink);
}

.vd-wordmark {
  font-size: clamp(28px, 3.2vw, 46px);
  line-height: 1;
  overflow-wrap: anywhere;
}

.vd-wordmark-panel .vd-wordmark-block {
  background-color: var(--vd-dark-accent);
}

.vd-wordmark-rule {
  margin: 0;
  font-size: 16px;
  line-height: 1.6;
  color: var(--vd-dark-ink);
}

.vd-wordmark-meta {
  margin: 0;
  font-size: 13px;
  color: var(--vd-dark-ink-muted);
}

.vd-mesa {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 24px;
  margin-top: 24px;
}

.vd-mesa-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.vd-field-label {
  margin: 12px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--vd-ink-muted);
}

.vd-choice-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.vd-choice {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 10px 14px;
  border: 0;
  background-color: var(--vd-surface-deep);
  color: var(--vd-ink);
  font-family: var(--font-text);
  font-size: 16px;
  cursor: pointer;
  transition: background-color 140ms ease-out, color 140ms ease-out;
}

.vd-choice.is-active {
  background-color: var(--vd-accent);
  color: var(--vd-on-accent);
}

@media (hover: hover) {
  .vd-choice:hover {
    background-color: var(--vd-ink);
    color: var(--vd-ground);
  }
}

.vd-choice.is-active:hover {
  background-color: var(--vd-accent-strong);
  color: var(--vd-on-accent);
}

.vd-choice:focus-visible {
  outline: 2px solid var(--vd-ink);
  outline-offset: 2px;
}

.vd-choice-swatch {
  width: 14px;
  height: 14px;
  flex: 0 0 auto;
}

.vd-readout {
  margin-top: 18px;
  padding: 18px;
  background-color: var(--vd-surface);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.vd-readout-line {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.vd-readout-label {
  font-size: 13px;
  color: var(--vd-ink-muted);
}

.vd-readout-value {
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

/* A mesa de polaridades é uma placa: o campo da polaridade é montado sobre um degrau de
   superfície, então "Giz" (#fafafa) não desaparece no chão #fafafa da seção e a leitura de
   contraste não fica sozinha numa faixa vazia. */
.vd-mesa-plate {
  display: flex;
  padding: 12px;
  background-color: var(--vd-surface-deep);
}

.vd-mesa-stage {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: space-between;
  gap: 24px;
  min-height: 380px;
  padding: 24px;
  transition: background-color 180ms ease-out, color 180ms ease-out;
}

.vd-mesa-center {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}

.vd-mesa-wordmark {
  font-size: clamp(28px, 3.2vw, 46px);
  line-height: 1;
}

.vd-mesa-foot {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.vd-mesa-meta {
  margin: 0;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.vd-mesa-note {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  max-width: 52ch;
}

/* ---------------- 3. Paleta farol ---------------- */
/* O par na abertura: as duas metades de campo, claro e escuro, lado a lado no cabeçalho da tabela e nas
   linhas anotadas abaixo. Cada token aparece uma vez por modo, com o contraste medido na própria
   amostra — a mesma lista não é impressa de novo em forma de tira. */
.vd-pal-heads {
  align-items: stretch;
}

.vd-pal-colhead {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;
  margin: 0;
  padding: 14px 20px;
  font-size: 16px;
  font-weight: 600;
}

.vd-pal-heads .vd-pal-colhead:first-child {
  background-color: #fafafa;
  color: #111113;
}

.vd-pal-heads .vd-pal-colhead:last-child {
  background-color: #111113;
  color: #f9fafb;
}

.vd-pal-colhex {
  font-size: 13px;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}

.vd-palette {
  display: flex;
  flex-direction: column;
}

.vd-pal-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}

.vd-pal-cell {
  display: grid;
  grid-template-columns: 132px minmax(0, 1fr);
  align-items: center;
  gap: 16px;
  padding: 14px 20px;
}

.vd-pal-light {
  background-color: #fafafa;
  color: #111113;
}

.vd-pal-dark {
  background-color: #111113;
  color: #f9fafb;
}

.vd-pal-slot {
  display: flex;
  padding: 8px;
  background-color: #efeff1;
}

.vd-pal-dark .vd-pal-slot {
  background-color: #1b1b1f;
}

.vd-pal-chip {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-height: 72px;
  padding: 10px 12px;
}

.vd-pal-ratio {
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.vd-pal-grade {
  font-size: 13px;
}

.vd-pal-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.vd-pal-token {
  font-family: var(--font-text);
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.vd-pal-hex {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.vd-pal-role {
  font-size: 16px;
  line-height: 1.35;
}

.vd-pal-pairing {
  font-size: 13px;
}

.vd-pal-light .vd-pal-pairing {
  color: #46464f;
}

.vd-pal-dark .vd-pal-pairing {
  color: #a6a6b2;
}

/* ---------------- 4. Tipografia ---------------- */
/* O espécime de 52 px em tamanho real abre a seção: a linha de display ocupa a faixa e a medida
   fica na borda da direita, como numa folha de tipos. */
.vd-specimen {
  display: flex;
  flex-direction: column;
  background-color: var(--vd-dark-surface);
}

.vd-specimen-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 8px 24px;
  padding: 24px 28px;
}

.vd-specimen-line {
  margin: 0;
  line-height: 1.1;
  overflow-wrap: anywhere;
}

.vd-specimen-meta {
  margin: 0;
  font-size: 13px;
  color: var(--vd-dark-ink-muted);
  font-variant-numeric: tabular-nums;
  text-align: end;
}

.vd-type-grid {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  gap: 16px;
  align-items: start;
}

.vd-faces {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.vd-face {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 24px;
}

.vd-face-pixel {
  background-color: var(--vd-dark-surface);
  color: var(--vd-dark-ink);
}

.vd-face-mono {
  background-color: var(--vd-dark-surface-deep);
  color: var(--vd-dark-ink);
}

.vd-face-name {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
}

.vd-face-sample {
  margin: 0;
  font-size: clamp(28px, 3.2vw, 46px);
  line-height: 1;
  overflow-wrap: anywhere;
}

.vd-face-sample-mono {
  margin: 0;
  font-family: var(--font-text);
  font-size: 20px;
  line-height: 1.4;
}

.vd-face-note {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
}

.vd-scale {
  display: flex;
  flex-direction: column;
}

.vd-scale-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 18px 0;
}

.vd-scale-row:nth-child(odd) {
  background-color: var(--vd-dark-surface);
}

.vd-scale-sample {
  margin: 0;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.vd-scale-pixel {
  font-family: var(--font-pixel);
  font-weight: 700;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.vd-scale-meta {
  margin: 0;
  font-size: 13px;
  color: var(--vd-dark-ink-muted);
  font-variant-numeric: tabular-nums;
  text-align: end;
}

/* ---------------- 5. Crachá ---------------- */
.vd-badge-open {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 16px;
  align-items: start;
}

.vd-badge-hero {
  display: flex;
  flex-direction: column;
  background-color: #fafafa;
  color: #111113;
}

.vd-badge-slotbar {
  display: flex;
  justify-content: center;
  padding: 14px 20px 8px;
  background-color: #e2e2e6;
}

.vd-badge-slot {
  width: 72px;
  height: 12px;
  background-color: #fafafa;
  border: 2px solid #111113;
}

.vd-badge-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 24px;
  flex: 1;
}

.vd-badge-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.vd-badge-format {
  font-size: 13px;
  font-weight: 600;
  color: #b81d38;
}

.vd-badge-name {
  margin: 0;
  font-family: var(--font-pixel);
  font-size: 24px;
  font-weight: 700;
  line-height: 1.1;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.vd-badge-place {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.vd-badge-date {
  margin: 0;
  font-size: 13px;
  color: #46464f;
  font-variant-numeric: tabular-nums;
}

.vd-badge-stub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 24px;
  background-color: #e2e2e6;
  border-top: 2px dashed #46464f;
}

.vd-badge-cfp {
  padding: 4px 10px;
  background-color: #b81d38;
  color: #fafafa;
  font-size: 13px;
  font-weight: 600;
}

.vd-badge-code {
  font-size: 13px;
  color: #46464f;
}

.vd-badge-notes {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 18px;
  padding: 28px;
  background-color: var(--vd-surface-deep);
}

.vd-badge-note-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.vd-badge-note-title {
  margin: 0;
  font-family: var(--font-pixel);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.1;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

/* As notas do crachá são prosa, não rótulo: entram no corpo de 16 px, como o resto do texto
   corrido do guia. */
.vd-badge-note {
  margin: 0;
  font-size: 16px;
  line-height: 1.5;
  color: var(--vd-ink-muted);
  max-width: 40ch;
}

/* A short line under the section heading: the cards show the rule, so the sentences only name it.
   Two measures in the same band, so the line does not float on an otherwise empty ground. */
.vd-rule-line {
  margin: 0 0 20px;
  font-size: 16px;
  line-height: 1.5;
  color: #46464f;
}

/* Um silhueta só: três colunas iguais, uma faixa de mídia de proporção fixa em cada card. Com
   colunas desiguais a faixa de cada card tinha uma altura diferente e a fileira não fechava. */
.vd-event-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  align-items: stretch;
}

.vd-event-card {
  display: flex;
  flex-direction: column;
  background-color: #fafafa;
  color: #111113;
  min-width: 0;
}

/* Sem banner o card é de texto, como no site: a mesma caixa, nenhuma área de mídia, título maior.
   A diferença é estrutural, não cromática: o acento fica com a etiqueta de CFP, que é o estado vivo. */
.vd-event-card.is-text {
  min-height: 100%;
}

/* O card de texto tem menos linhas que os outros dois: o conteúdo se distribui na altura da
   fileira em vez de deixar um buraco no meio, e o resumo fecha no pé como o dos vizinhos. */
.is-text .vd-card-main {
  justify-content: space-between;
}

.is-text .vd-card-excerpt {
  margin-top: 0;
}

/* A faixa de mídia tem uma proporção só e o degrau de superfície como placa. O logo em retrato
   fica contido (a regra do site: não cortar um logo até virar nada) mas sobre a placa, então o
   espaço que sobra lê como passe-partout, não como buraco. */
.vd-card-media {
  display: block;
  width: 100%;
  aspect-ratio: 2 / 1;
  object-fit: cover;
  background-color: var(--vd-surface-deep);
}

/* Regra do site, lida do arquivo decodificado: retrato e faixa larga ficam contidos, não cortados. */
.vd-card-media.is-letterboxed {
  object-fit: contain;
  padding: 14px;
}

.vd-card-main {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  flex: 1;
}

.vd-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.vd-card-cfp {
  display: inline-block;
  padding: 3px 8px;
  background-color: var(--vd-accent, #b81d38);
  color: var(--vd-on-accent, #fafafa);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
  text-align: start;
  white-space: nowrap;
}

/* The tag sits under the place line, not beside the date: in the card's narrow column a tag next to a
   date wraps onto a second line and reads as two tags. */
.vd-card-tag-row {
  margin: 0;
}

.vd-card-name {
  margin: 0;
  font-family: var(--font-pixel);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.15;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.is-text .vd-card-name {
  font-size: 24px;
}

.vd-card-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px 10px;
}

.vd-card-line {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  font-size: 13px;
  line-height: 1.4;
  color: #111113;
}

.vd-card-date {
  font-size: 16px;
  line-height: 1.2;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.vd-card-icon {
  width: 14px;
  height: 14px;
  flex: none;
  margin-top: 2px;
  color: #46464f;
}

.vd-card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.vd-card-tag {
  padding: 2px 6px;
  border-radius: 2px;
  background-color: #e2e2e6;
  color: #46464f;
  font-size: 13px;
  line-height: 1.3;
}

/* O resumo fica no pé do card em toda a fileira, preso a três linhas: os cards fecham no mesmo
   desenho e a fileira alinha sem depender do tamanho do texto de cada evento. */
.vd-card-excerpt {
  margin: auto 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: #46464f;
  display: -webkit-box;
  -webkit-line-clamp: 5;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* O crédito dos banners é uma linha de dados: rótulo à esquerda, arquivos à direita, sem metade
   da faixa vazia embaixo dos cards. */
.vd-card-credit {
  display: grid;
  grid-template-columns: minmax(0, 16ch) minmax(0, 1fr);
  gap: 6px 24px;
  margin: 16px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: #46464f;
}

.vd-card-credit-label {
  font-weight: 600;
}

/* ---------------- 6. Kit digital ---------------- */
.vd-kit {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 12px;
}

.vd-kit-og,
.vd-kit-avatar,
.vd-kit-favicon,
.vd-kit-readme {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  background-color: #efeff1;
  color: #111113;
  min-width: 0;
}

.vd-kit-og {
  grid-column: span 6;
}

.vd-kit-avatar {
  grid-column: span 5;
}

.vd-kit-favicon {
  grid-column: span 7;
}

.vd-kit-readme {
  grid-column: span 12;
}

.vd-kit-label {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
}

/* The share card is a brand field with the badge lying inside it: 1200×630 drawn in `cqw`, so every
   edge, glyph and dash keeps the same proportion at any width and the card scales as one object
   instead of reflowing. The field is the accent and owns only the wordmark and the domain; the badge
   is the object on it, at 73% of the field's height, seated toward the right. */
.vd-og-stage {
  container-type: inline-size;
  width: 100%;
}

.vd-og {
  --fu: 0.08333cqw; /* 1 px of the 1200-wide field */
  --og-badge-share: 0.73; /* the badge's height as a share of the field's */
  --og-field: #fafafa;
  --og-field-ink: #111113;
  --og-paper: #fafafa;
  --og-band: #e2e2e6;
  --og-slot: #fafafa;
  --og-ink: #111113;
  --og-muted: #46464f;
  --og-accent: #b81d38;
  --og-on-accent: #fafafa;
  --og-outside: #fafafa; /* the field the badge lies on, seen through the die-cut */

  position: relative;
  aspect-ratio: 1200 / 630;
  background-color: var(--og-field);
  color: var(--og-field-ink);
}

.vd-og-wordmark {
  position: absolute;
  top: calc(var(--fu) * 34);
  left: calc(var(--fu) * 36);
  margin: 0;
  font-family: var(--font-pixel);
  font-size: calc(var(--fu) * 42);
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

/* The wordmark's end block is the card's one red highlight, so it takes the accent. */
.vd-og .vd-wordmark-block {
  background-color: var(--og-accent);
}

/* The last line of the home card's claim is the second red highlight, and nothing else is. */
.vd-og-claim span:last-child {
  color: var(--og-accent);
}

.vd-og-domain {
  position: absolute;
  left: calc(var(--fu) * 36);
  bottom: calc(var(--fu) * 30);
  font-size: calc(var(--fu) * 20);
  line-height: 1.3;
  white-space: nowrap;
  color: var(--og-field-ink);
}

/* O cartão da home é o mesmo campo sem evento: sem crachá, quem anuncia é a frase. O wordmark e o
   domínio ficam nos cantos do cartão de evento, então as duas peças formam uma família. */
.vd-og-claim {
  position: absolute;
  top: 50%;
  left: calc(var(--fu) * 36);
  transform: translateY(-50%);
  margin: 0;
  max-width: calc(var(--fu) * 1060);
  font-family: var(--font-pixel);
  font-size: calc(var(--fu) * 92);
  font-weight: 700;
  line-height: 1.1;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.vd-og-claim span {
  display: block;
}

/* A regra dos dois cartões, entre eles e o resto do kit: termo à esquerda, continuação à
   direita, na largura da faixa. */
.vd-og-policy {
  grid-column: span 12;
  margin: 0;
  font-size: 16px;
  line-height: 1.5;
  color: #46464f;
}

.vd-og-badge {
  --u: calc(var(--fu) * var(--og-badge-share));

  position: absolute;
  top: 50%;
  right: calc(var(--fu) * 32);
  height: calc(var(--og-badge-share) * 100%);
  aspect-ratio: 1200 / 630;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  border: calc(var(--u) * 4) solid var(--og-ink);
  background-color: var(--og-paper);
  color: var(--og-ink);
}

/* fenda: a punched slot inside a collar band, inset from the top edge like the crachá */
.vd-og-slotbar {
  display: flex;
  justify-content: center;
  padding: calc(var(--u) * 20) calc(var(--u) * 28) calc(var(--u) * 14);
  background-color: var(--og-band);
}

.vd-og-slot {
  width: calc(var(--u) * 160);
  height: calc(var(--u) * 26);
  background-color: var(--og-slot);
  border: calc(var(--u) * 4) solid var(--og-ink);
}

.vd-og-frame {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  flex: 1;
  min-height: 0;
}

.vd-og-body {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: calc(var(--u) * 20);
  padding: calc(var(--u) * 40) calc(var(--u) * 44);
  min-width: 0;
}

.vd-og-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: calc(var(--u) * 24);
}

.vd-og-stamp {
  display: block;
  width: calc(var(--u) * 180);
  height: auto;
}

.vd-og-format {
  flex: none;
  font-size: calc(var(--u) * 30);
  font-weight: 600;
  color: var(--og-accent);
}

.vd-og-middle {
  display: flex;
  flex-direction: column;
  justify-content: center;
  flex: 1;
  min-height: 0;
}

.vd-og-name {
  margin: 0;
  font-family: var(--font-pixel);
  font-size: calc(var(--u) * 64);
  font-weight: 700;
  line-height: 1.06;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
  overflow-wrap: anywhere;
}

.vd-og-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: calc(var(--u) * 12) calc(var(--u) * 24);
}

.vd-og-meta {
  display: flex;
  flex-wrap: wrap;
  gap: calc(var(--u) * 8) calc(var(--u) * 20);
  margin: 0;
  font-size: calc(var(--u) * 30);
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}

.vd-og-date {
  font-weight: 600;
}

.vd-og-place {
  color: var(--og-muted);
}

.vd-og-cfp {
  flex: none;
  margin-left: auto;
  max-width: 100%;
  padding: calc(var(--u) * 8) calc(var(--u) * 18);
  background-color: var(--og-accent);
  color: var(--og-on-accent);
  font-size: calc(var(--u) * 24);
  font-weight: 600;
  line-height: 1.25;
  text-align: end;
}

/* picote: the detachable stub, its tear line dashed in the card's own muted tone. The stub carries
   the event's own information — its month and its short code — never the brand: that is on the field. */
.vd-og-stub {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: calc(var(--u) * 16);
  width: calc(var(--u) * 360);
  padding: calc(var(--u) * 36) calc(var(--u) * 24);
  background-color: var(--og-band);
  border-left: calc(var(--u) * 5) dashed var(--og-muted);
  min-width: 0;
}

.vd-og-month {
  font-size: calc(var(--u) * 22);
  line-height: 1.3;
  color: var(--og-muted);
  overflow-wrap: anywhere;
}

.vd-og-code {
  font-family: var(--font-pixel);
  font-size: calc(var(--u) * 42);
  font-weight: 700;
  line-height: 1;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
  white-space: nowrap;
}

/* the die-cut where the tear line meets the card's edge, bitten out of the border */
.vd-og-notch {
  position: absolute;
  left: calc(var(--u) * -16.5);
  bottom: calc(var(--u) * -4);
  width: calc(var(--u) * 28);
  height: calc(var(--u) * 28);
  background-color: var(--og-outside);
  border: calc(var(--u) * 4) solid var(--og-ink);
  border-bottom-width: 0;
}

.vd-avatar-stage {
  display: flex;
  align-items: center;
  gap: 16px;
}

.vd-avatar-square {
  display: grid;
  place-items: center;
  width: 104px;
  height: 104px;
  flex: 0 0 auto;
  background-color: #111113;
}

.vd-avatar-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.vd-avatar-handle {
  font-family: var(--font-pixel);
  font-size: 20px;
  font-weight: 700;
  line-height: 1;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.vd-avatar-note {
  font-size: 13px;
  color: #46464f;
}

.vd-tab {
  display: flex;
  flex-direction: column;
  background-color: #e2e2e6;
}

.vd-tab-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background-color: #fafafa;
  min-width: 0;
}

.vd-tab-title {
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vd-tab-url {
  padding: 8px 12px;
  font-size: 13px;
  color: #46464f;
  overflow-wrap: anywhere;
}

.vd-favicon-note {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: #46464f;
}

.vd-readme {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px;
  background-color: #111113;
  color: #f9fafb;
  flex: 1;
}

.vd-readme-brand {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.vd-readme-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.vd-readme-title {
  font-family: var(--font-pixel);
  font-size: 24px;
  font-weight: 700;
  line-height: 1;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.vd-readme-sub {
  font-size: 13px;
  line-height: 1.5;
  color: #a6a6b2;
}

.vd-readme-meta {
  font-size: 13px;
  color: #ff6b81;
}

/* ---------------- 7. Série histórica ---------------- */
.vd-arch {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 40px;
  align-items: end;
}

.vd-arch-head {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.vd-arch-figure {
  margin: 0;
  font-family: var(--font-pixel);
  font-size: 52px;
  font-weight: 700;
  line-height: 0.9;
  color: var(--vd-dark-ink);
  font-variant-numeric: tabular-nums;
  -webkit-font-smoothing: none;
}

.vd-arch-claim {
  margin: 0;
  font-size: 16px;
}

.vd-arch-readout {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 18px;
  padding-top: 16px;
}

.vd-arch-year {
  font-family: var(--font-pixel);
  font-size: 32px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  -webkit-font-smoothing: none;
}

.vd-arch-count {
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.vd-arch-note {
  font-size: 13px;
  line-height: 1.5;
  color: var(--vd-dark-ink-muted);
  max-width: 40ch;
}

.vd-arch-chart {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  align-items: end;
  gap: 8px;
  min-height: 280px;
}

.vd-bar {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 6px;
  height: 280px;
  padding: 0;
  border: 0;
  background-color: transparent;
  color: var(--vd-dark-ink);
  font-family: var(--font-text);
  cursor: pointer;
}

.vd-bar-value {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.vd-bar-fill {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  height: var(--vd-bar-pct);
  min-height: 56px;
  padding-bottom: 8px;
  background-color: var(--vd-dark-surface-deep);
  transition: background-color 140ms ease-out;
}

.vd-bar-year {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.vd-bar.is-active .vd-bar-fill {
  background-color: var(--vd-dark-accent);
  color: var(--vd-dark-ground);
}

.vd-bar:focus-visible {
  outline: 2px solid var(--vd-dark-ink);
  outline-offset: 4px;
}

@media (hover: hover) {
  .vd-bar:hover .vd-bar-fill {
    background-color: var(--vd-dark-accent);
    color: var(--vd-dark-ground);
  }
}

/* ---------------- 8. Voz e regras ---------------- */
/* A primeira regra já entra em diff, no tamanho de leitura, ocupando a faixa: é ela que abre a
   seção, e o resto das regras segue na grade de duas colunas. */
.vd-diff-lead {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

/* Duas colunas de texto corrido: as regras se equilibram entre elas, então um número ímpar de
   linhas não deixa a última metade da faixa vazia como deixava a grade de células. */
.vd-diff-grid {
  columns: 2;
  column-gap: 24px;
}

.vd-diff {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 20px;
  break-inside: avoid;
}

.vd-diff-context {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--vd-ink-muted);
}

.vd-diff-origin {
  color: var(--vd-ink-muted);
}

.vd-diff-line {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 0;
  padding: 10px 14px;
  font-size: 16px;
  line-height: 1.45;
}

.vd-diff-line.is-lead {
  font-size: 20px;
  padding: 14px 18px;
}

.vd-diff-sigil {
  flex: 0 0 auto;
  width: 1ch;
  font-weight: 700;
}

/* O diff lê pelo degrau de tom e pelo sinal, não pelo carmim: a linha removida fica na placa
   escura em tinta fraca, a aprovada sobe para o papel em tinta cheia. */
.vd-diff-avoid {
  background-color: var(--vd-surface-deep);
  color: var(--vd-ink-muted);
}

.vd-diff-do {
  background-color: var(--vd-ground);
  color: var(--vd-ink);
  font-weight: 600;
}

/* ---------------- 9. Rodapé ---------------- */
.vd-footer {
  padding: 80px 0 104px;
  background-color: var(--vd-dark-ground);
  color: var(--vd-dark-ink);
}

.vd-footer-title {
  color: var(--vd-dark-ink);
  margin-bottom: 28px;
}

.vd-footer-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 8px;
}

.vd-footer-tile {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 16px;
  min-height: 180px;
  padding: 20px;
  background-color: var(--vd-dark-surface);
}

.vd-footer-statement {
  grid-column: span 4;
}

.vd-footer-nav {
  grid-column: span 3;
  background-color: var(--vd-dark-surface-deep);
}

/* As duas notas curtas dividem um painel só, uma linha de cada vez e cada linha com o dado na
   borda oposta: nenhum painel fica com uma frase solta no alto e o resto vazio. */
.vd-footer-facts {
  grid-column: span 5;
  background-color: var(--vd-dark-surface-deep);
}

.vd-fact {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 20px;
}

.vd-fact-label {
  font-size: 13px;
  color: var(--vd-dark-ink-muted);
  line-height: 1.5;
}

.vd-fact-value {
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.vd-footer-lead {
  margin: 0;
  font-family: var(--font-pixel);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.3;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.vd-footer-small {
  margin: 0;
  font-size: 13px;
  color: var(--vd-dark-ink-muted);
  line-height: 1.5;
}

.vd-footer-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.vd-footer-link {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  color: var(--vd-dark-ink);
  font-size: 16px;
  text-decoration: underline;
  text-underline-offset: 4px;
  overflow-wrap: anywhere;
  transition: color 140ms ease-out;
}

@media (hover: hover) {
  .vd-footer-link:hover {
    color: var(--vd-dark-accent);
  }
}

.vd-footer-base {
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(0, 4fr);
  gap: 8px;
}

.vd-footer-mark {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 20px;
  min-height: 200px;
  padding: 24px;
  background-color: #fafafa;
  color: #111113;
}

.vd-footer-wordmark {
  font-family: var(--font-pixel);
  font-size: clamp(28px, 3.2vw, 46px);
  font-weight: 700;
  line-height: 1;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
}

.vd-footer-cta {
  display: flex;
  align-items: flex-end;
  min-height: 200px;
  padding: 24px;
  background-color: var(--vd-accent);
  color: var(--vd-on-accent);
  font-family: var(--font-pixel);
  font-size: 24px;
  font-weight: 700;
  line-height: 1.1;
  text-decoration: none;
  -webkit-font-smoothing: none;
  font-variant-ligatures: none;
  transition: background-color 140ms ease-out;
}

@media (hover: hover) {
  .vd-footer-cta:hover {
    background-color: var(--vd-accent-strong);
  }
}

.vd-footer-cta:focus-visible {
  outline: 2px solid var(--vd-dark-ink);
  outline-offset: 3px;
}

/* ---------------- breakpoints ---------------- */
@media (max-width: 1024px) {
  .vd-head {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }

  .vd-mark-grid,
  .vd-mesa,
  .vd-badge-open,
  .vd-type-grid,
  .vd-arch {
    grid-template-columns: minmax(0, 1fr);
  }

  .vd-arch {
    gap: 32px;
  }

  .vd-event-cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .vd-kit-og,
  .vd-kit-avatar,
  .vd-kit-favicon,
  .vd-kit-readme {
    grid-column: span 12;
  }

  .vd-hero-main {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }

  .vd-hero-seal :deep(svg) {
    width: 220px;
    height: 220px;
  }

  .vd-footer-statement {
    grid-column: span 12;
  }

  .vd-footer-nav,
  .vd-footer-facts {
    grid-column: span 6;
  }

  .vd-footer-base {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 899px) {
  .vd-section {
    padding-block: 64px;
  }

  .vd-pair {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }

  .vd-specimen-row {
    grid-template-columns: minmax(0, 1fr);
    padding: 20px;
  }

  .vd-specimen-meta {
    text-align: start;
  }

  .vd-mesa-stage {
    min-height: 300px;
  }

  .vd-pal-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .vd-pal-cell {
    grid-template-columns: 112px minmax(0, 1fr);
  }

  .vd-mark-stage {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
  }

  .vd-diff-grid {
    columns: 1;
  }

  .vd-event-cards {
    grid-template-columns: minmax(0, 1fr);
  }

  .vd-arch-chart {
    gap: 4px;
  }

  .vd-bar {
    height: 240px;
  }
}

@media (max-width: 600px) {
  .vd-wrap {
    padding-inline: 16px;
  }

  .vd-hero-inner {
    padding: 16px 16px 20px;
  }

  .vd-hero {
    min-height: 92svh;
  }

  /* No telefone o selo vira uma peça de 160 px sob o texto, não uma massa de 300 px. */
  .vd-hero-seal :deep(svg) {
    width: 160px;
    height: 160px;
  }

  .vd-section {
    padding-block: 56px;
  }

  .vd-badge-notes {
    padding: 20px;
  }

  .vd-diff-line {
    padding: 8px 12px;
  }

  .vd-diff-line.is-lead {
    padding: 10px 12px;
  }

  .vd-card-credit {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }

  .vd-footer-statement,
  .vd-footer-nav,
  .vd-footer-facts {
    grid-column: span 12;
  }

  .vd-footer-mark,
  .vd-footer-cta {
    min-height: 150px;
  }
}
</style>
