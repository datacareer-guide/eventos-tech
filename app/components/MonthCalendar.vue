<template>
  <section :aria-labelledby="`month-${grid.year}-${grid.month}`" class="flex flex-col gap-3">
    <h2 :id="`month-${grid.year}-${grid.month}`" class="font-pixel text-xl font-bold text-ink">
      {{ heading }}
    </h2>

    <table class="hidden w-full table-fixed border-collapse text-left sm:table">
      <caption class="sr-only">
        {{ heading }}, com {{ totalEvents }} evento(s)
      </caption>
      <thead>
        <tr>
          <th
            v-for="label in WEEKDAYS"
            :key="label"
            scope="col"
            class="border border-border bg-surface-raised px-1 py-1 font-body text-xs font-semibold text-ink-muted"
          >
            {{ label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(week, index) in grid.weeks" :key="index">
          <td
            v-for="(cell, cellIndex) in week"
            :key="cellIndex"
            class="h-20 border align-top"
            :class="cellClass(cell)"
          >
            <template v-if="cell.day !== null">
              <p
                class="px-1 pt-0.5 font-body text-xs font-semibold tabular-nums"
                :class="dayLabelClass(cell)"
              >
                {{ cell.day }}<span v-if="cell.iso === today" class="sr-only"> (hoje)</span>
              </p>
              <ul class="flex list-none flex-col gap-0.5 px-0.5 pb-1">
                <li v-for="event in cell.events.slice(0, 2)" :key="event.path">
                  <CalendarEventCard :event="event" compact />
                </li>
                <li v-if="cell.events.length > 2">
                  <span class="px-1 font-body text-xs text-ink-muted">
                    +{{ cell.events.length - 2 }}
                  </span>
                </li>
              </ul>
            </template>
          </td>
        </tr>
      </tbody>
    </table>

    <!--
      A 49 px cell cannot hold a title, and at that width the card showed only
      its thumbnail. Small screens get the same month as a stacked list of the
      days that have something on them.
    -->
    <ul class="flex list-none flex-col gap-2 sm:hidden">
      <li
        v-for="cell in busyCells"
        :key="cell.iso ?? `blank-${cell.day}`"
        class="flex flex-col gap-1 rounded-[3px] border p-2"
        :class="cellClass(cell)"
      >
        <p
          class="font-body text-xs font-semibold tabular-nums"
          :class="dayLabelClass(cell)"
        >
          {{ cell.day }} de {{ heading.split(' de ')[0] }}
          <span v-if="cell.iso === today">· hoje</span>
        </p>
        <p v-if="cell.events.length === 0" class="font-body text-xs text-ink-muted">
          sem eventos
        </p>
        <CalendarEventCard v-for="event in cell.events" :key="event.path" :event="event" />
      </li>
      <li v-if="busyCells.length === 0" class="font-body text-sm text-ink-muted">
        Nenhum evento neste mês.
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
/**
 * One month of the agenda. Desktop renders a real table, because a calendar is
 * tabular data; small screens render the same cells as a list, because a table
 * with 49 px columns cannot show a title.
 *
 * Past days recede, today carries the accent, future days stay plain. Past
 * cells used to dim their whole box with `opacity-60`, text included, which put
 * the day number and the cards' own labels at 2.8:1, below the 4.5:1 a small
 * label needs; the fade now lives in the surface, the border and the number.
 */
import type { TechEvent } from '~/types/event'
import { buildMonthGrid } from '~/utils/calendar-grid'

const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

const props = defineProps<{
  year: number
  month: number
  events: TechEvent[]
  /** `YYYY-MM-DD` of the current day, so the grid can mark it. */
  today?: string
}>()

const heading = computed(() => {
  const label = new Date(Date.UTC(props.year, props.month - 1, 1)).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return label.charAt(0).toUpperCase() + label.slice(1)
})

const grid = computed(() => buildMonthGrid(props.events, props.year, props.month))

const today = computed(() => props.today ?? '')

const totalEvents = computed(() =>
  new Set(grid.value.weeks.flat().flatMap(cell => cell.events.map(event => event.path))).size,
)

const busyCells = computed(() => {
  const cells = grid.value.weeks.flat()
  const withEvents = cells.filter(cell => cell.day !== null && cell.events.length > 0)
  // Today earns a row even when empty: without it the list has no marker for
  // the day the reader is looking at.
  const todayCell = cells.find(cell => cell.iso === today.value)
  if (todayCell && !withEvents.some(cell => cell.iso === todayCell.iso)) {
    return [...withEvents, todayCell].sort((a, b) => (a.day ?? 0) - (b.day ?? 0))
  }
  return withEvents
})

function cellClass(cell: { day: number | null, iso: string | null, events: unknown[] }): string {
  if (cell.day === null) return 'border-border bg-surface-raised/40'
  if (cell.iso === today.value) return 'border-accent bg-accent/5'
  if (isPast(cell)) return 'border-border/60 bg-surface-raised/50'
  return 'border-border bg-surface'
}

function isPast(cell: { day: number | null, iso: string | null }): boolean {
  return !!today.value && cell.day !== null && !!cell.iso && cell.iso < today.value
}

/** Today takes the accent, past days a quiet number, future days a full one. */
function dayLabelClass(cell: { day: number | null, iso: string | null }): string {
  if (cell.iso === today.value) return 'text-accent'
  if (isPast(cell)) return 'text-ink-muted'
  return 'text-ink'
}
</script>
