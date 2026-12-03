/**
 * URL-backed filters for the event collections (DESIGN.md §3: the view choice
 * lives in the URL so a filtered listing is shareable and survives a reload).
 *
 * The refs are the source of truth for the components; the URL is written from
 * them and read back on navigation, so a filter change is one `router.replace`
 * and never a router push that grows the history.
 */
import type { LocationQuery, LocationQueryValue } from 'vue-router'

export const EVENT_FORMATS = ['in-person', 'online', 'hybrid'] as const
export type EventFilterFormat = (typeof EVENT_FORMATS)[number]

export const EVENT_VIEW_MODES = ['grid', 'list'] as const
export type EventViewMode = (typeof EVENT_VIEW_MODES)[number]

const DEFAULT_VIEW_MODE: EventViewMode = 'grid'
const FILTER_KEYS = ['q', 'cat', 'cidade', 'format', 'cfp', 'free', 'view'] as const

interface FilterValues {
  query: string
  category: string
  /** City slug, so the URL (and the feed behind it) is addressable. */
  city: string
  format: EventFilterFormat | ''
  onlyCfp: boolean
  onlyFree: boolean
  viewMode: EventViewMode
}

function readString(value: LocationQueryValue | LocationQueryValue[] | undefined): string {
  if (Array.isArray(value)) return readString(value[0])
  return typeof value === 'string' ? value : ''
}

function readFormat(value: LocationQueryValue | LocationQueryValue[] | undefined): EventFilterFormat | '' {
  const candidate = readString(value)
  return (EVENT_FORMATS as readonly string[]).includes(candidate)
    ? candidate as EventFilterFormat
    : ''
}

function readViewMode(value: LocationQueryValue | LocationQueryValue[] | undefined): EventViewMode {
  const candidate = readString(value)
  return (EVENT_VIEW_MODES as readonly string[]).includes(candidate)
    ? candidate as EventViewMode
    : DEFAULT_VIEW_MODE
}

function readValues(source: LocationQuery): FilterValues {
  return {
    query: readString(source.q),
    category: readString(source.cat),
    city: readString(source.cidade),
    format: readFormat(source.format),
    onlyCfp: readString(source.cfp) === '1',
    onlyFree: readString(source.free) === '1',
    viewMode: readViewMode(source.view),
  }
}

/** Writes only the filters that differ from their default, so a clean listing
 * keeps a clean URL. */
function toQuery(values: FilterValues): LocationQuery {
  const next: LocationQuery = {}
  const term = values.query.trim()
  if (term) next.q = term
  if (values.category) next.cat = values.category
  if (values.city) next.cidade = values.city
  if (values.format) next.format = values.format
  if (values.onlyCfp) next.cfp = '1'
  if (values.onlyFree) next.free = '1'
  if (values.viewMode !== DEFAULT_VIEW_MODE) next.view = values.viewMode
  return next
}

function serialize(source: LocationQuery): string {
  return Object.keys(source)
    .sort()
    .map(key => `${key}=${readString(source[key])}`)
    .join('&')
}

export function useEventFilters() {
  const route = useRoute()
  const router = useRouter()

  const initial = readValues(route.query)

  const query = ref(initial.query)
  const category = ref(initial.category)
  const city = ref(initial.city)
  const format = ref<EventFilterFormat | ''>(initial.format)
  const onlyCfp = ref(initial.onlyCfp)
  const onlyFree = ref(initial.onlyFree)
  const viewMode = ref<EventViewMode>(initial.viewMode)

  function currentValues(): FilterValues {
    return {
      query: query.value.trim(),
      category: category.value,
      city: city.value,
      format: format.value,
      onlyCfp: onlyCfp.value,
      onlyFree: onlyFree.value,
      viewMode: viewMode.value,
    }
  }

  /**
   * True when the URL already says exactly what the refs say. Comparing the
   * two directions (not a "navigating" flag) is what stops the ref watcher and
   * the route watcher from bouncing off each other.
   */
  function urlMatches(values: FilterValues): boolean {
    const extraKeys = Object.keys(route.query).some(
      key => !(FILTER_KEYS as readonly string[]).includes(key),
    )
    if (extraKeys) return false
    return serialize(toQuery(readValues(route.query))) === serialize(toQuery(values))
  }

  watch([query, category, city, format, onlyCfp, onlyFree, viewMode], () => {
    const values = currentValues()
    if (urlMatches(values)) return
    void router.replace({ query: toQuery(values) })
  })

  // Browser back/forward, or a link that carries other filters: re-read the URL
  // instead of trusting the in-memory refs.
  watch(() => route.query, (next) => {
    const values = readValues(next)
    if (values.query !== query.value) query.value = values.query
    if (values.category !== category.value) category.value = values.category
    if (values.city !== city.value) city.value = values.city
    if (values.format !== format.value) format.value = values.format
    if (values.onlyCfp !== onlyCfp.value) onlyCfp.value = values.onlyCfp
    if (values.onlyFree !== onlyFree.value) onlyFree.value = values.onlyFree
    if (values.viewMode !== viewMode.value) viewMode.value = values.viewMode
  })

  function reset(): void {
    query.value = ''
    category.value = ''
    city.value = ''
    format.value = ''
    onlyCfp.value = false
    onlyFree.value = false
    viewMode.value = DEFAULT_VIEW_MODE
  }

  return { query, category, city, format, onlyCfp, onlyFree, viewMode, reset }
}
