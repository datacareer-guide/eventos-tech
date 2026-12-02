<template>
  <NuxtLayout>
    <div>
      <EventsGrid :events="events ?? []" />
    </div>
  </NuxtLayout>
</template>

<script setup lang="ts">
import type { TechEvent } from '~/types/event'

definePageMeta({
  layout: 'default',
})

const { data: events } = await useAsyncData<TechEvent[]>('events:index', async () => {
  const rows = await queryCollection('events').all()
  return rows.filter(row => /^\/events\/\d{4}\//.test(row.path))
})
</script>
