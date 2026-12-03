<template>
  <footer class="border-t border-border bg-surface">
    <div
      class="mx-auto flex w-full max-w-[1120px] flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6"
    >
      <p class="text-sm text-ink-muted">
        © 2026 Eventos Tech
        <span class="text-ink-muted/80"> · atualizado em {{ formattedDate(site.generatedAt) }}</span>
      </p>

      <nav aria-label="Links do rodapé">
        <ul class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <li>
            <a
              :href="site.repo.url"
              class="inline-flex min-h-6 items-center gap-1 rounded-sm text-ink-muted transition-colors duration-150 hover:text-accent"
            >
              GitHub
              <span v-if="site.repo.stars !== null" class="tabular-nums" :aria-label="`${site.repo.stars} estrelas no GitHub`">
                ★ {{ site.repo.stars }}
              </span>
            </a>
          </li>
          <li>
            <NuxtLink
              to="/sobre"
              class="inline-flex min-h-6 items-center rounded-sm text-ink-muted transition-colors duration-150 hover:text-accent"
            >
              Sobre
            </NuxtLink>
          </li>
          <li>
            <a
              href="/calendar.ics"
              class="inline-flex min-h-6 items-center rounded-sm text-ink-muted transition-colors duration-150 hover:text-accent"
            >
              Calendário
            </a>
          </li>
          <li>
            <a
              href="/rss.xml"
              class="inline-flex min-h-6 items-center rounded-sm text-ink-muted transition-colors duration-150 hover:text-accent"
            >
              RSS
            </a>
          </li>
          <li>
            <a
              href="https://github.com/datacareer-guide/eventos-tech/issues/new?template=new_event.yml"
              class="inline-flex min-h-6 items-center rounded-sm text-ink-muted transition-colors duration-150 hover:text-accent"
            >
              Submeter evento
            </a>
          </li>
        </ul>
      </nav>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { useSiteMeta } from '~/composables/useSiteMeta'

const site = useSiteMeta()

function formattedDate(value: string): string {
  const parsed = new Date(`${value}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
}
</script>
