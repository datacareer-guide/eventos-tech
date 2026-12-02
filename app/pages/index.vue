<template>
  <NuxtLayout>
    <div>
      <EventsGrid :events="events ?? []" />
    </div>
  </NuxtLayout>
</template>

<script setup lang="ts">
import type { TechEvent } from '~/types/event'
import { sortEventsForListing } from '~/utils/event-time'

definePageMeta({
  layout: 'default',
})

const { data: events } = await useAsyncData<TechEvent[]>('events:index', async () => {
  const rows = await queryCollection('events').all()
  const events = rows.filter(row => /^\/events\/\d{4}\//.test(row.path))
  return sortEventsForListing(events)
})
</script>
