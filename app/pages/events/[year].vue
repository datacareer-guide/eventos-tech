<template>
  <NuxtLayout>
    <div>
      <h1 class="text-3xl font-bold mb-8">
        Eventos em {{ year }}
      </h1>
      <EventsGrid :events="yearEvents ?? []" />
    </div>
  </NuxtLayout>
</template>

<script setup lang="ts">
import type { TechEvent } from '~/types/event'
import { sortEventsForListing } from '~/utils/event-time'

definePageMeta({
  layout: 'default',
})

const route = useRoute()
const year = String(route.params.year)

const { data: yearEvents } = await useAsyncData<TechEvent[]>(`events:year:${year}`, async () => {
  const rows = await queryCollection('events')
    .where('path', 'LIKE', `/events/${year}/%`)
    .all()
  return sortEventsForListing(rows)
})
</script>
