<template>
  <div class="flex flex-col gap-6">
    <header class="flex max-w-prose flex-col gap-2">
      <h1 class="font-pixel text-3xl font-bold leading-tight text-ink sm:text-4xl">
        Sobre o palco.dev
      </h1>
      <p class="font-body text-base text-ink-muted">
        Uma agenda de eventos de tecnologia no Brasil, revisada em pull request pela
        comunidade.
      </p>
    </header>

    <div v-if="page" class="prose max-w-prose">
      <ContentRenderer :value="page" />
    </div>
  </div>
</template>

<script setup lang="ts">
const SITE_URL = 'https://palco.dev.br'
const DESCRIPTION
  = 'Como o palco.dev é curado, como as datas e os ingressos são verificados, e como enviar ou corrigir um evento por formulário ou pull request.'

const { data: page } = await useAsyncData('page:sobre', () =>
  queryCollection('pages').path('/sobre').first(),
)

if (!page.value) {
  throw createError({
    statusCode: 404,
    message: 'Página não encontrada.',
  })
}

useSeoMeta({
  title: 'Sobre o palco.dev',
  description: DESCRIPTION,
  ogType: 'website',
  ogSiteName: 'palco.dev',
  ogTitle: 'Sobre o palco.dev',
  ogDescription: DESCRIPTION,
  ogUrl: `${SITE_URL}/sobre`,
  ogImage: `${SITE_URL}/og/home-light.png`,
  ogImageAlt: 'palco.dev, agenda de eventos de tecnologia no Brasil',
  ogLocale: 'pt_BR',
  twitterCard: 'summary_large_image',
})

useHead({
  link: [{ rel: 'canonical', href: `${SITE_URL}/sobre` }],
})
</script>
