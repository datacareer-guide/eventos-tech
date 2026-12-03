/**
 * PROTOTYPE (throwaway): shared types and metadata for `/prototype/brand`.
 * Remove before merging to main once a brand direction is chosen.
 */

export type BrandVariantKey = 'A' | 'B' | 'C' | 'D'

export interface BrandVariantMeta {
  key: BrandVariantKey
  name: string
  territory: string
  subtitle: string
  monoFont: string
  directionId: string
  seed: number
}

export const BRAND_VARIANTS: readonly BrandVariantMeta[] = [
  {
    key: 'A',
    name: 'Almanaque',
    territory: 'Editorial Comunitário · Editorial Pixel',
    subtitle: 'Wordmark tipográfico puro + selo 16×16, IBM Plex Mono, paleta Floresta',
    monoFont: 'IBM Plex Mono',
    directionId: 'editorial-report',
    seed: 202601,
  },
  {
    key: 'B',
    name: 'Catálogo',
    territory: 'Utilitário Git/Arquivo · Editorial Pixel',
    subtitle: 'Símbolo grade 3 nós + wordmark, JetBrains Mono, paleta Âmbar Sinal',
    monoFont: 'JetBrains Mono',
    directionId: 'product-performs',
    seed: 202602,
  },
  {
    key: 'C',
    name: 'Cartaz',
    territory: 'Cena Presencial BR · Editorial Pixel',
    subtitle: 'Emblema crachá chanfrado + wordmark, Space Mono, paleta Carmim Crachá',
    monoFont: 'Space Mono',
    directionId: 'colour-chapters',
    seed: 202603,
  },
  {
    key: 'D',
    name: 'Crachá',
    territory: 'Cena Presencial BR · Editorial Pixel',
    subtitle: 'Selo ET 16×16 + wordmark PixelOperator, IBM Plex Mono, paleta Farol Carmim',
    monoFont: 'IBM Plex Mono',
    directionId: 'colour-chapters',
    seed: 202604,
  },
] as const

export const BRAND_SITE = {
  name: 'Eventos Tech',
  domain: 'eventos.cadumagalhaes.dev',
  url: 'https://eventos.cadumagalhaes.dev',
  repo: 'datacareer-guide/eventos-tech',
  repoUrl: 'https://github.com/datacareer-guide/eventos-tech',
  submitUrl: 'https://github.com/datacareer-guide/eventos-tech/issues/new?template=new_event.yml',
} as const

export interface PrototypeEventItem {
  path: string
  name: string
  startDate: string | null
  endDate: string | null
  dateLabel: string
  monthLabel: string
  city: string | null
  state: string | null
  placeLabel: string
  venue: string | null
  format: 'in-person' | 'online' | 'hybrid'
  formatLabel: string
  categories: string[]
  isFree: boolean
  hasOpenCfp: boolean
  cfpEndDate: string | null
  cfpEndIso?: string | null
  ticketsAvailable: boolean
  statusLabel: string
  localBanner: string | null
  bannerAlt: string | null
  excerpt: string
  sourceUrl: string | null
}

export interface PrototypeGalleryItem {
  src: string
  alt: string
  caption: string
  eventName: string
  city: string
  dateLabel: string
}

export interface PrototypeStats {
  totalArchive: number
  upcoming: number
  cities: number
  openCfp: number
  totalEvents: number
}

export interface PrototypeBrandProps {
  events: PrototypeEventItem[]
  gallery: PrototypeGalleryItem[]
  stats: PrototypeStats
}

export function parseBrandVariant(search: string): BrandVariantKey {
  const raw = new URLSearchParams(search).get('variant')?.trim().toUpperCase()
  if (raw === 'A' || raw === 'B' || raw === 'C' || raw === 'D') {
    return raw
  }
  return 'A'
}
