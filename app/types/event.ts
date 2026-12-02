/**
 * App-facing shape of an event.
 *
 * Mirrors `events` in `content.config.ts` field by field, including which
 * fields are optional, so a `queryCollection('events')` row is directly
 * assignable to `TechEvent` without casts. Phase 1B tightens the schema and
 * this type moves with it.
 */
export interface EventLink {
  title: string
  url: string
  icon?: string
}

export interface EventTickets {
  link?: string
  startDate?: string
  endDate?: string
  price?: string | number
  available?: boolean
  couponCodes?: string[]
}

export interface EventC4P {
  link?: string
  description?: string
  requirements?: string[]
  suggestions?: string[]
  startDate?: string
  endDate?: string
}

export interface TechEvent {
  path: string
  name: string
  startDate: string
  endDate: string
  city: string
  location: string
  isFree?: boolean
  submitter?: string
  image?: string
  category?: string[]
  links?: EventLink[]
  tickets?: EventTickets
  c4p?: EventC4P
}
