<template>
  <div class="flex min-h-screen flex-col bg-surface text-ink">
    <a href="#main-content" class="skip-link">Pular para o conteúdo</a>
    <AppHeader />

    <main
      id="main-content"
      class="mx-auto flex w-full max-w-[1120px] flex-1 flex-col justify-center px-4 py-12 sm:px-6"
    >
      <div class="flex max-w-prose flex-col items-start gap-3">
        <p class="font-pixel text-base text-ink-muted tabular-nums">
          Erro {{ error.statusCode }}
        </p>

        <h1 class="font-pixel text-3xl font-bold leading-tight text-ink sm:text-4xl">
          {{ heading }}
        </h1>

        <p class="font-body text-base text-ink-muted">
          {{ message }}
        </p>

        <p class="mt-2">
          <button
            type="button"
            class="inline-flex min-h-11 items-center rounded-[2px] border border-accent bg-accent px-4 font-body text-sm font-semibold text-surface transition-colors duration-150 hover:border-accent-strong hover:bg-accent-strong sm:min-h-10"
            @click="handleError"
          >
            Voltar aos eventos
          </button>
        </p>
      </div>
    </main>

    <AppFooter />
  </div>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{
  error: NuxtError
}>()

const isMissingPage = computed(() => props.error.statusCode === 404)

const heading = computed(() =>
  isMissingPage.value ? 'Página não encontrada' : 'Não foi possível abrir esta página',
)

const message = computed(() => (isMissingPage.value
  ? 'O endereço que você abriu não existe ou mudou de lugar. A agenda completa continua no ar.'
  : 'Algo falhou ao carregar este conteúdo. Tente de novo em alguns instantes; a agenda continua disponível.'))

function handleError(): void {
  void clearError({ redirect: '/' })
}
</script>
