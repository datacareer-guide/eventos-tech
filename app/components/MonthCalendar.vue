<template>
  <section :aria-labelledby="`month-${grid.year}-${grid.month}`" class="flex flex-col gap-3">
    <h2 :id="`month-${grid.year}-${grid.month}`" class="font-pixel text-xl font-bold text-ink">
      {{ heading }}
    </h2>

    <table class="w-full table-fixed border-collapse text-left">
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
            class="h-20 border border-border align-top"
            :class="cell.day === null ? 'bg-surface-raised/40' : 'bg-surface'"
          >
            <template v-if="cell.day !== null">
              <p class="px-1 pt-0.5 font-body text-xs font-semibold text-ink-muted tabular-nums">
                {{ cell.day }}
              </p>
              <ul class="flex list-none flex-col gap-0.5 px-0.5 pb-1">
                <li v-for="event in cell.events.slice(0, 2)" :key="event.path">
                  <NuxtLink
                    :to="event.path"
                    class="flex min-h-6 items-center truncate rounded-[2px] border border-border-strong bg-surface-raised px-1 font-body text-xs leading-4 text-ink transition-colors duration-150 hover:border-accent hover:text-accent"
                    :title="event.name"
                  >
                    {{ event.name }}
                  </NuxtLink>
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
  </section>
</template>

<script setup lang="ts">
/**
 * One month of the agenda, as a real table: a calendar is tabular data, so the
 * column headers and the caption carry the meaning for a screen reader and the
 * grid stays readable without CSS.
 */
import type { TechEvent } from '~/types/event'
import { buildMonthGrid } from '~/utils/calendar-grid'

const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

const props = defineProps<{
  year: number
  month: number
  events: TechEvent[]
}>()

const heading = computed(() => {
  const label = new Date(Date.UTC(props.year, props.month - 1, 1)).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  // `março de 2027` from the browser, capitalised for a heading.
  return label.charAt(0).toUpperCase() + label.slice(1)
})

const grid = computed(() => buildMonthGrid(props.events, props.year, props.month))

const totalEvents = computed(() =>
  new Set(grid.value.weeks.flat().flatMap(cell => cell.events.map(event => event.path))).size,
)
</script>
