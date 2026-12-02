/**
 * Content still carries `TBD` sentinels (they disappear in Phase 1B). Rendering
 * one as `href` makes the prerenderer crawl a dead relative URL and, with
 * `nitro.prerender.failOnError` on, fail the build — so only absolute http(s)
 * URLs ever reach an anchor.
 */
export function httpUrl(value?: string | number | null): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return /^https?:\/\//i.test(trimmed) ? trimmed : undefined
}
