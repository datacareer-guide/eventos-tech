/**
 * Plain-text excerpt from a rendered body.
 *
 * `queryCollection` returns the body as minimark: `{ type: 'minimark', value:
 * [["p", {}, "text", ["a", { href }, "link"]], ...] }`. Older helpers and tests
 * hand in MDC (`{ type: 'root', children: [{ type: 'text', value }] }`), so both
 * shapes are walked here.
 *
 * Block nodes become paragraphs; headings are dropped because the card already
 * shows the event name and the body repeats it as the first heading.
 */
type MdcNode = {
  type?: string
  value?: string | unknown[]
  children?: MdcNode[]
}

const BLOCK_TAGS = new Set([
  'p', 'div', 'li', 'ul', 'ol', 'blockquote', 'pre', 'table', 'tr',
])

function textOf(node: unknown, parts: string[]): void {
  if (typeof node === 'string') {
    parts.push(node)
    return
  }

  if (Array.isArray(node)) {
    const [tag, , ...children] = node
    if (typeof tag === 'string' && /^h[1-6]$/.test(tag)) return
    for (const child of children) textOf(child, parts)
    return
  }

  if (!node || typeof node !== 'object') return

  const value = node as MdcNode
  if (value.type === 'heading') return
  if (value.type === 'text' && typeof value.value === 'string') {
    parts.push(value.value)
    return
  }

  const children = Array.isArray(value.children)
    ? value.children
    : Array.isArray(value.value)
      ? value.value
      : []
  for (const child of children) textOf(child, parts)
}

function pushParagraph(node: unknown, paragraphs: string[]): void {
  const parts: string[] = []
  textOf(node, parts)
  const text = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (text) paragraphs.push(text)
}

/** Top-level block texts, in document order. */
export function mdcParagraphs(body: unknown): string[] {
  if (!body || typeof body !== 'object') return []

  const root = body as MdcNode
  const blocks: unknown[] = Array.isArray(root.children)
    ? root.children
    : Array.isArray(root.value)
      ? root.value
      : []

  const paragraphs: string[] = []
  for (const block of blocks) {
    const tag = Array.isArray(block) ? block[0] : (block as MdcNode | null)?.type
    if (Array.isArray(block) && typeof tag === 'string' && !BLOCK_TAGS.has(tag)) continue
    pushParagraph(block, paragraphs)
  }
  return paragraphs
}

/** Cuts at the last space near the limit, so the excerpt never ends mid-word. */
export function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text

  const clipped = text.slice(0, maxChars)
  const lastSpace = clipped.lastIndexOf(' ')
  return `${(lastSpace > 40 ? clipped.slice(0, lastSpace) : clipped).replace(/[,;:.]$/, '')}…`
}

export function mdcExcerpt(body: unknown, maxChars = 150): string {
  return truncateText(mdcParagraphs(body).join(' '), maxChars)
}
