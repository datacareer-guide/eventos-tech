<template>
  <NuxtLayout>
    <div v-if="page">
      <div class="py-8 bg-background-light dark:bg-background-dark">
        <div class="prose prose-lg dark:prose-invert max-w-none">
          <ContentRenderer :value="page" />
        </div>
      </div>
    </div>
  </NuxtLayout>
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

const { data: page } = await useAsyncData('page:sobre', () =>
  queryCollection('pages').path('/sobre').first(),
)

if (!page.value) {
  throw createError({
    statusCode: 404,
    message: 'Page not found',
  })
}
</script>
