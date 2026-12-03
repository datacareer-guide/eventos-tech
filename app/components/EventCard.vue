<template>
  <NuxtLink
    :to="event.path"
    class="group flex h-full flex-col overflow-hidden rounded-[3px] border border-border bg-surface transition-colors duration-150 hover:border-accent"
    :class="showImage ? undefined : 'border-l-2 border-l-accent'"
  >
    <img
      v-if="showImage"
      ref="imgEl"
      :src="imageSrc ?? undefined"
      :alt="imageAlt"
      width="640"
      height="320"
      loading="lazy"
      decoding="async"
      class="aspect-[2/1] w-full border-b border-border"
      :class="[fitClass, letterboxed ? 'bg-surface-raised p-3' : undefined]"
      @load="onImageLoad"
      @error="imageFailed = true"
    >

    <div class="flex flex-1 flex-col gap-3 p-4">
      <BrandSeal :size="32" decorative />

      <h3
        class="font-pixel text-xl font-bold leading-6 break-words text-ink group-hover:text-accent"
      >
        {{ event.name }}
      </h3>

      <div class="flex flex-col gap-1">
        <time
          :datetime="startDate"
          class="flex items-center gap-1.5 font-pixel text-base font-bold leading-tight text-ink tabular-nums sm:text-lg"
        >
          <CalendarDaysIcon class="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
          {{ dateLabel }}
        </time>
        <p class="flex items-start gap-1.5 font-body text-sm text-ink">
          <MapPinIcon class="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden="true" />
          <span>{{ placeLabel }}</span>
        </p>
      </div>

      <p v-if="cfpTag">
        <EventTag :label="cfpTag" tone="accent" />
      </p>

      <ul v-if="categoryTags.length" class="flex list-none flex-wrap gap-1">
        <li v-for="tag in categoryTags" :key="tag">
          <EventTag :label="tag" />
        </li>
      </ul>

      <p v-if="excerpt" class="font-body text-sm leading-5 text-ink-muted">
        {{ excerpt }}
      </p>

      <p v-if="note" class="font-body text-sm text-ink-muted">
        {{ note }}
      </p>

      <p v-if="statusNote" class="font-body text-sm font-semibold text-accent">
        {{ statusNote }}
      </p>

      <span class="mt-auto inline-flex items-center gap-1 font-body text-sm font-semibold text-accent">
        Ver evento
        <ArrowRightIcon class="size-4 shrink-0" aria-hidden="true" />
      </span>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
/**
 * Flat editorial card (DESIGN.md §2). The whole card is one link.
 *
 * The card is read top to bottom as one record: banner, seal, name, date,
 * place, the open CFP, categories, summary. There is no badge shape inside it:
 * a card is not a status board, and the only chip it carries is the CFP tag,
 * because that is the single fact the reader can act on.
 *
 * With a banner the card is a picture card. Without one it is a text card: no
 * empty banner, an accent rule, and one extra fact at the foot. Both cards lead
 * with the date, then the city and state, so a reader scanning a column
 * compares the same two facts every time.
 */
import { ArrowRightIcon, CalendarDaysIcon, MapPinIcon } from '@heroicons/vue/16/solid'
import type { TechEvent } from '~/types/event'
import { getCategoryLabel, normalizeCategory } from '#shared/taxonomy'
import {
  formatDateRange,
  formatPrice,
  getTicketStatus,
  isC4pActive,
  formatNumericDate,
} from '~/utils/event-time'

const props = defineProps<{
  event: TechEvent
}>()

const imageFailed = ref(false)

/**
 * A cancelled or postponed event must not look like a normal one in the grid.
 * The card carries no badge slot by design, so the state is a line of text, not
 * a chip: `Cancelado` or `Adiado`, in accent, above the summary.
 */
const statusNote = computed(() => {
  const status = props.event.status
  if (status === 'cancelled') return 'Cancelado'
  if (status === 'postponed') return 'Adiado'
  return null
})
const { imgEl, onImageLoad, letterboxed, fitClass } = useImageFit()

// A remote banner that already failed before hydration never fires @error, so
// the prerendered <img> would sit there broken. Re-check naturalWidth on mount.
onMounted(() => {
  const el = imgEl.value
  if (el?.complete && el.naturalWidth === 0) imageFailed.value = true
})

const imageSrc = computed(() => props.event.image?.src ?? null)
const imageAlt = computed(() => props.event.image?.alt ?? props.event.name)
const showImage = computed(() => Boolean(imageSrc.value) && !imageFailed.value)

const dateLabel = computed(() =>
  formatDateRange(props.event.startDate, props.event.endDate, props.event.timezone ?? undefined),
)

const startDate = computed(() => props.event.startDate ?? undefined)

/** The tag says what the reader can do and until when: an open call without
 * its closing date asks them to go and find out. Numeric and nowrap, so it
 * never takes a second line in the card's narrow column. */
const cfpTag = computed(() => {
  const c4p = props.event.c4p
  if (!c4p || !isC4pActive(c4p)) return null
  const deadline = c4p.endDate
    ? formatNumericDate(c4p.endDate, props.event.timezone ?? undefined)
    : ''
  return deadline ? `CFP aberto até ${deadline}` : 'CFP aberto'
})

/** The summary fills the foot of the card. The opening paragraph repeats the
 * name, date and city the card already shows, and the last line credits the
 * source, so both are skipped. */
const excerpt = computed(() => {
  const body = (props.event as TechEvent & { body?: unknown }).body
  const name = props.event.name.toLowerCase()
  const useful = mdcParagraphs(body).filter((paragraph) => {
    const text = paragraph.toLowerCase()
    return !text.startsWith(name) && !text.startsWith('texto escrito pela curadoria')
  })

  return truncateText(useful.join(' '), 160)
})

/** The city is what a reader filters by; the venue belongs to the event page. */
const placeLabel = computed(() => {
  const place = [props.event.city, props.event.state].filter(Boolean).join(', ')
  if (place) return place
  if (props.event.format === 'online') return 'Online'
  return 'Local a definir'
})

const CATEGORY_LIMIT = 3

const categoryTags = computed(() => {
  const labels: string[] = []
  for (const raw of props.event.categories ?? []) {
    const slug = normalizeCategory(raw)
    if (!slug) continue
    const label = getCategoryLabel(slug)
    if (label && !labels.includes(label)) labels.push(label)
  }
  return labels.slice(0, CATEGORY_LIMIT)
})

/** One extra fact, only when the banner is absent: the card has room to say
 * why the event matters now. */
const note = computed(() => {
  if (showImage.value) return null

  if (props.event.isFree === true || props.event.price?.from === 0) return 'Entrada gratuita'

  const price = formatPrice(props.event)
  if (price && price !== 'Consulte o valor') return price

  if (getTicketStatus(props.event) === 'available') return 'Ingressos à venda'

  return null
})
</script>
