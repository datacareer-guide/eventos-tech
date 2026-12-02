<template>
  <ul class="flex gap-2 justify-start flex-wrap list-none">
    <li v-for="target in targets" :key="target.label">
      <a
        :href="target.href"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center rounded border border-border px-3 py-2 text-sm text-ink-muted transition-colors duration-200 hover:border-accent hover:text-accent"
      >
        {{ target.label }}
      </a>
    </li>
  </ul>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title?: string
  }>(),
  {
    title: 'Eventos Tech',
  },
)

const route = useRoute()

const pageUrl = computed(() => `https://eventos.cadumagalhaes.dev${route.fullPath}`)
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
</script>
