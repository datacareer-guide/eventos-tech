<template>
  <footer class="border-t border-border bg-surface">
    <div
      class="mx-auto flex w-full max-w-[1120px] flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6"
    >
      <p class="text-sm text-ink-muted">© 2026 Eventos Tech</p>

      <nav aria-label="Links do rodapé">
        <ul class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <li>
            <a
              href="https://github.com/datacareer-guide/eventos-tech"
              class="rounded-sm text-ink-muted transition-colors duration-150 hover:text-accent"
            >
              GitHub
            </a>
          </li>
          <li>
            <NuxtLink
              to="/sobre"
              class="rounded-sm text-ink-muted transition-colors duration-150 hover:text-accent"
            >
              Sobre
            </NuxtLink>
          </li>
          <li>
            <a
              href="https://github.com/datacareer-guide/eventos-tech/issues/new?template=new_event.yml"
              class="rounded-sm text-ink-muted transition-colors duration-150 hover:text-accent"
            >
              Submeter evento
            </a>
          </li>
        </ul>
      </nav>
    </div>
  </footer>
</template>
