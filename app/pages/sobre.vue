<template>
  <div class="flex flex-col gap-6">
    <header class="flex max-w-prose flex-col gap-2">
      <h1 class="font-pixel text-3xl font-bold leading-tight text-ink sm:text-4xl">
        Sobre o Eventos Tech
      </h1>
      <p class="font-body text-base text-ink-muted">
        Uma agenda colaborativa de eventos de tecnologia no Brasil, curada pela
        comunidade e versionada em pull request.
      </p>
    </header>

    <div v-if="page" class="prose max-w-prose">
      <ContentRenderer :value="page" />
    </div>
  </div>
</template>

<script setup lang="ts">
const SITE_URL = 'https://eventos.cadumagalhaes.dev'
const DESCRIPTION
  = 'Como funciona o Eventos Tech: curadoria da comunidade, verificação de datas e ingressos, e como enviar ou atualizar um evento por formulário ou pull request.'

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
  title: 'Sobre o Eventos Tech',
  description: DESCRIPTION,
  ogType: 'website',
  ogSiteName: 'Eventos Tech',
  ogTitle: 'Sobre o Eventos Tech',
  ogDescription: DESCRIPTION,
  ogUrl: `${SITE_URL}/sobre`,
  ogImage: `${SITE_URL}/img/og-default.png`,
  ogImageAlt: 'Eventos Tech — agenda de eventos de tecnologia no Brasil',
  ogLocale: 'pt_BR',
  twitterCard: 'summary_large_image',
})

useHead({
  link: [{ rel: 'canonical', href: `${SITE_URL}/sobre` }],
})
</script>
