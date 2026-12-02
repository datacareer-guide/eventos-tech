<template>
  <div class="flex min-h-screen flex-col bg-surface text-ink">
    <a href="#main-content" class="skip-link">Pular para o conteúdo</a>
    <AppHeader />
    <main id="main-content" class="mx-auto w-full max-w-[1120px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <slot />
    </main>
    <AppFooter />
  </div>
</template>
