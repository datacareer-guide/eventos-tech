<template>
  <div class="flex flex-col min-h-[50vh]">
    <!-- Search and filters -->
    <div class="mb-8">
      <input
v-model="search"
             type="text"
             placeholder="Buscar eventos..."
             class="w-full p-2 border rounded">
      <div class="mt-4 flex gap-4">
        <select v-model="selectedCategory" class="p-2 border rounded">
          <option value="">
            Todas as categorias
          </option>
          <option v-for="category in categories" :key="category.slug" :value="category.slug">
            {{ category.label }}
          </option>
        </select>
        <select v-model="sortBy" class="p-2 border rounded">
          <option value="date">
            Ordenar por data
          </option>
          <option value="name">
            Ordenar por nome
          </option>
        </select>
      </div>
    </div>

    <!-- Events grid - with flex-grow to push pagination down -->
    <div class="flex-grow">
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <EventCard
v-for="event in paginatedEvents"
                  :key="event.name"
                  :event="event" />
      </div>
    </div>

    <!-- Pagination - with more top margin -->
    <div class="mt-16 py-8 flex justify-center gap-2">
      <button
v-for="page in totalPages"
              :key="page"
              :class="[
                'px-4 py-2 rounded',
                currentPage === page
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-200 dark:bg-gray-700'
              ]"
              @click="currentPage = page">
        {{ page }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { TechEvent } from '~/types/event'
import { getCategoryLabel, normalizeCategory } from '#shared/taxonomy'
import { sortEventsForListing } from '~/utils/event-time'

const props = defineProps<{
  events: TechEvent[]
}>()

const search = ref('')
const selectedCategory = ref('')
const sortBy = ref('date')
const currentPage = ref(1)
const itemsPerPage = 9

const categories = computed(() => {
  const seen = new Set<string>()
  props.events?.forEach((event) => {
    event.categories?.forEach((category) => {
      const slug = normalizeCategory(category)
      if (slug) seen.add(slug)
    })
  })
  return Array.from(seen)
    .sort()
    .map(slug => ({ slug, label: getCategoryLabel(slug) }))
})

const filteredEvents = computed(() => {
  let filtered = [...props.events]

  if (search.value) {
    const needle = search.value.toLowerCase()
    filtered = filtered.filter(event =>
      event.name.toLowerCase().includes(needle)
      || (event.city ?? '').toLowerCase().includes(needle),
    )
  }

  if (selectedCategory.value) {
    filtered = filtered.filter(event =>
      event.categories?.some(category => normalizeCategory(category) === selectedCategory.value),
    )
  }

  if (sortBy.value === 'name') {
    return filtered.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }

  return sortEventsForListing(filtered)
})

const paginatedEvents = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage
  return filteredEvents.value.slice(start, start + itemsPerPage)
})

const totalPages = computed(() =>
  Math.ceil(filteredEvents.value.length / itemsPerPage),
)
</script>
