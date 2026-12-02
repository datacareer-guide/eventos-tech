<template>
  <div class="flex flex-col gap-2">
    <ul class="flex list-none flex-wrap gap-2">
      <li v-for="target in targets" :key="target.label">
        <a
          :href="target.href"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex min-h-11 items-center rounded-[2px] border border-border px-3 font-body text-sm font-semibold text-ink-muted transition-colors duration-150 hover:border-accent hover:text-accent sm:min-h-10"
        >
          {{ target.label }}
          <span class="sr-only">(abre em nova aba)</span>
        </a>
      </li>
      <li>
        <button
          type="button"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border border-border-strong bg-surface px-3 font-body text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent hover:text-accent sm:min-h-10"
          @click="copyLink"
        >
          <ClipboardIcon class="size-4 shrink-0" aria-hidden="true" />
          Copiar link
        </button>
      </li>
    </ul>

    <p role="status" class="min-h-5 font-body text-sm text-ink-muted">
      {{ statusMessage }}
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * Share targets for the current page. The URL is derived from the route unless
 * the caller passes one, so the component stays usable outside a page context.
 */
import { ClipboardIcon } from '@heroicons/vue/16/solid'

const props = withDefaults(
  defineProps<{
    title?: string
    /** Absolute page URL; defaults to the current route on the public host. */
    url?: string
  }>(),
  {
    title: 'Eventos Tech',
    url: '',
  },
)

const SITE_URL = 'https://eventos.cadumagalhaes.dev'

const route = useRoute()
const statusMessage = ref('')
let statusTimer: ReturnType<typeof setTimeout> | undefined

const pageUrl = computed(() => props.url || `${SITE_URL}${route.fullPath}`)
const shareText = computed(() => `${props.title} — ${pageUrl.value}`)

const targets = computed(() => [
  {
    label: 'Bluesky',
    href: `https://bsky.app/intent/compose?text=${encodeURIComponent(shareText.value)}`,
  },
  {
    label: 'X',
    href: `https://x.com/intent/post?text=${encodeURIComponent(props.title)}&url=${encodeURIComponent(pageUrl.value)}`,
  },
  {
    label: 'LinkedIn',
    href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(pageUrl.value)}`,
  },
  {
    label: 'WhatsApp',
    href: `https://wa.me/?text=${encodeURIComponent(shareText.value)}`,
  },
])

function announce(message: string): void {
  statusMessage.value = message
  if (statusTimer) clearTimeout(statusTimer)
  statusTimer = setTimeout(() => {
    statusMessage.value = ''
  }, 4000)
}

async function copyLink(): Promise<void> {
  if (!import.meta.client) return

  try {
    await navigator.clipboard.writeText(pageUrl.value)
    announce('Link copiado')
  }
  catch {
    announce('Não foi possível copiar. Copie o endereço da barra do navegador.')
  }
}

onBeforeUnmount(() => {
  if (statusTimer) clearTimeout(statusTimer)
})
</script>
