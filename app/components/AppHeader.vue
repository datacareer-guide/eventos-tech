<template>
  <header class="border-b border-border bg-surface" @keydown.esc="closeMenu">
    <div class="mx-auto flex w-full max-w-[1120px] items-center gap-2 px-4 py-2 sm:px-6">
      <NuxtLink
        to="/"
        class="flex min-h-11 items-center gap-2 rounded-sm text-ink transition-colors duration-150 hover:text-accent"
      >
        <BrandMark :size="24" />
        <span class="font-pixel text-xl font-bold leading-none">Eventos Tech</span>
      </NuxtLink>

      <nav aria-label="Navegação principal" class="ml-auto hidden items-center md:flex">
        <NuxtLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="inline-flex min-h-11 items-center rounded-sm px-3 font-pixel text-base text-ink-muted transition-colors duration-150 hover:text-accent"
          :class="isCurrent(item) ? 'text-accent' : undefined"
          :aria-current="isCurrent(item) ? 'page' : undefined"
          :target="item.external ? '_blank' : undefined"
          :rel="item.external ? 'noopener noreferrer' : undefined"
        >
          {{ item.label }}
        </NuxtLink>
      </nav>

      <div class="ml-auto flex items-center gap-1 md:ml-2 md:gap-2">
        <ColorModeSwitch />
        <button
          type="button"
          class="inline-flex h-11 w-11 items-center justify-center rounded-sm border border-border-strong text-ink transition-colors duration-150 hover:text-accent md:hidden"
          :aria-expanded="isMenuOpen"
          aria-controls="mobile-nav"
          :aria-label="isMenuOpen ? 'Fechar menu de navegação' : 'Abrir menu de navegação'"
          @click="toggleMenu"
        >
          <svg
            v-if="isMenuOpen"
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="square"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M5 5 15 15M15 5 5 15" />
          </svg>
          <svg
            v-else
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="currentColor"
            shape-rendering="crispEdges"
            aria-hidden="true"
            focusable="false"
          >
            <rect x="3" y="5" width="14" height="2" />
            <rect x="3" y="9" width="14" height="2" />
            <rect x="3" y="13" width="14" height="2" />
          </svg>
        </button>
      </div>
    </div>

    <div v-show="isMenuOpen" id="mobile-nav" class="border-t border-border md:hidden">
      <nav aria-label="Navegação principal" class="mx-auto w-full max-w-[1120px] px-4 py-2 sm:px-6">
        <ul class="flex flex-col">
          <li v-for="item in navItems" :key="item.to">
            <NuxtLink
              :to="item.to"
              class="flex min-h-11 items-center rounded-sm px-2 font-pixel text-base text-ink-muted transition-colors duration-150 hover:text-accent"
              :class="isCurrent(item) ? 'text-accent' : undefined"
              :aria-current="isCurrent(item) ? 'page' : undefined"
              :target="item.external ? '_blank' : undefined"
              :rel="item.external ? 'noopener noreferrer' : undefined"
            >
              {{ item.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>
    </div>
  </header>
</template>

<script setup lang="ts">
interface NavItem {
  label: string
  to: string
  exact: boolean
  external?: boolean
}

const navItems: NavItem[] = [
  { label: 'Eventos', to: '/', exact: true },
  { label: '2026', to: '/events/2026', exact: false },
  { label: '2025', to: '/events/2025', exact: false },
  { label: 'Passados', to: '/arquivo', exact: false },
  { label: 'Anunciados', to: '/anunciados', exact: false },
  { label: 'Submeter', to: 'https://github.com/datacareer-guide/eventos-tech/issues/new?template=new_event.yml', exact: false, external: true },
  { label: 'Sobre', to: '/sobre', exact: false },
]

const route = useRoute()
const isMenuOpen = ref(false)

function normalizePath(path: string): string {
  return path.replace(/\/+$/, '') || '/'
}

function isCurrent(item: NavItem): boolean {
  const path = normalizePath(route.path)
  const target = normalizePath(item.to)

  return item.exact ? path === target : path === target || path.startsWith(`${target}/`)
}

function toggleMenu(): void {
  isMenuOpen.value = !isMenuOpen.value
}

function closeMenu(): void {
  isMenuOpen.value = false
}

watch(() => route.fullPath, closeMenu)
</script>
