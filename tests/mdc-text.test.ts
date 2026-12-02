import { describe, expect, it } from 'vitest'
import { mdcExcerpt } from '../app/utils/mdc-text'

const MINIMARK = {
  type: 'minimark',
  value: [
    ['h1', { id: 'devopsdays' }, 'DevOpsDays Salvador 2026'],
    ['p', {}, 'DevOpsDays Salvador 2026 acontece em 5 de dezembro de 2026, em Salvador, BA.'],
    ['p', {}, 'A curadoria classifica o evento nas trilhas de ', ['strong', {}, 'DevOps'], '.'],
  ],
}

const MDC = {
  type: 'root',
  children: [
    { type: 'heading', depth: 2, children: [{ type: 'text', value: 'Ignorado' }] },
    { type: 'element', tag: 'p', children: [{ type: 'text', value: 'Parágrafo do corpo.' }] },
  ],
}

describe('mdcExcerpt', () => {
  it('reads minimark, skips the heading and joins paragraphs', () => {
    const text = mdcExcerpt(MINIMARK)
    expect(text).toContain('acontece em 5 de dezembro')
    expect(text).toContain('trilhas de DevOps')
    expect(text).not.toContain('DevOpsDays Salvador 2026 DevOpsDays')
  })

  it('reads MDC nodes too', () => {
    expect(mdcExcerpt(MDC)).toBe('Parágrafo do corpo.')
  })

  it('cuts near the limit on a word boundary', () => {
    const long = { type: 'minimark', value: [['p', {}, 'palavra '.repeat(40)]] }
    const text = mdcExcerpt(long, 60)
    expect(text.length).toBeLessThanOrEqual(61)
    expect(text.endsWith('…')).toBe(true)
    expect(text).not.toMatch(/palav…$/)
  })

  it('returns an empty string for a missing body', () => {
    expect(mdcExcerpt(undefined)).toBe('')
    expect(mdcExcerpt(null)).toBe('')
  })
})
