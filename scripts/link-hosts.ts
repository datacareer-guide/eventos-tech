/**
 * What a URL is, decided in one place.
 *
 * `standardize-events.ts` writes files, so nothing may import it for a helper:
 * importing it used to run the whole pass. These predicates live here instead
 * and carry no side effects.
 */

export const SOCIAL_HOSTS = [
  'instagram.com', 'linkedin.com', 'facebook.com', 'fb.com', 'twitter.com', 'x.com',
  'youtube.com', 'youtu.be', 't.me', 'wa.me', 'whatsapp.com', 'discord.gg', 'discord.com',
  'bsky.app', 'mastodon.social', 'threads.net', 'tiktok.com', 'twitch.tv', 'linktr.ee',
  'linktr.ee', 'linkin.bio', 'beacons.ai', 'bio.link',
]

export const AGGREGATOR_HOSTS = ['divulga.dev', 'raw.githubusercontent.com', 'agenda-tech-brasil']

/** A live happens on the video page, so that page is the event's own link. */
export const LIVE_HOSTS = ['youtube.com', 'youtu.be', 'twitch.tv']

/**
 * Platform furniture: the footer and help pages of the social networks
 * themselves. An Instagram page served to an anonymous client returns only
 * these, so they must never be mistaken for the event's site.
 */
const PLATFORM_HOSTS = [
  'meta.com', 'about.meta.com', 'meta.ai', 'muse.ai', 'threads.com', 'threads.net',
  'help.instagram.com', 'business.facebook.com', 'about.fb.com', 'fb.me',
  'legal.linkedin.com', 'help.linkedin.com', 'business.linkedin.com', 'licdn.com',
  'help.x.com', 'about.x.com', 'support.google.com', 'about.google', 'policies.google.com',
  'gstatic.com', 'googleusercontent.com', 'googletagmanager.com', 'discordapp.com', 'discord.gg', 'google-analytics.com', 'doubleclick.net', 'hotjar.com', 'segment.com', 'cloudflareinsights.com',
]

/** Hosts that serve assets, never a page a reader would want. */
const ASSET_HOSTS = ['static.licdn.com', 'static.cdninstagram.com', 'scontent.cdninstagram.com', 'media.licdn.com', 'images.lumacdn.com']

const ASSET_PATH = /\.(?:png|jpe?g|gif|webp|svg|css|js|ico|woff2?|ttf|mp4|pdf)(?:$|\?)/i

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '')
  }
  catch {
    return ''
  }
}

function matches(host: string, list: readonly string[]): boolean {
  return list.some(entry => host === entry || host.endsWith(`.${entry}`))
}

export function isSocialUrl(url: string): boolean {
  const host = hostOf(url)
  if (matches(host, LIVE_HOSTS)) return false
  return matches(host, SOCIAL_HOSTS)
}

export function isLiveUrl(url: string): boolean {
  return matches(hostOf(url), LIVE_HOSTS)
}

export function isAggregatorUrl(url: string): boolean {
  return matches(hostOf(url), AGGREGATOR_HOSTS)
}

export function isAssetUrl(url: string): boolean {
  if (matches(hostOf(url), ASSET_HOSTS)) return true
  if (matches(hostOf(url), PLATFORM_HOSTS)) return true
  if (url.includes('rsrc.php')) return true
  return ASSET_PATH.test(url)
}

/**
 * The event's own site: http, not a social profile, not a list, not a live page
 * and not a CDN asset. A live link is accepted separately by `isLiveUrl`.
 */
export function isOfficialSiteUrl(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false
  if (isAssetUrl(url)) return false
  if (isSocialUrl(url)) return false
  if (isAggregatorUrl(url)) return false
  return true
}
