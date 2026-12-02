<template>
  <div class="min-h-screen flex items-center justify-center bg-surface text-ink">
    <div class="text-center">
      <h1 class="text-4xl font-bold mb-4">
        {{ error.statusCode }}
      </h1>
      <p class="text-xl mb-4">
        {{ error.message }}
      </p>
      <button
        type="button"
        class="px-4 py-2 bg-primary-600 text-white rounded transition-colors duration-200 hover:bg-primary-700"
        @click="handleError"
      >
        Voltar para a home
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app'

defineProps<{
  error: NuxtError
}>()

function handleError() {
  clearError({ redirect: '/' })
}
</script>
