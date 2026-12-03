/**
 * A city as it appears in a URL (`/ics/cidade/<slug>.ics`).
 *
 * Same shape the event paths already use: accent-free, lowercase, dash
 * separated. The archive spells the same city several ways — `BRASÍLIA`,
 * `Brasília`, `Brasilia` — and a feed per spelling would be three half-empty
 * calendars, so the slug is what identifies the city.
 *
 * Kept in `shared/` because three places need the same answer: the prerender
 * list in `nuxt.config.ts`, the feed route, and the subscribe link on
 * `/calendario`.
 */
export function citySlug(city: string | null | undefined): string {
  return (city ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
}
