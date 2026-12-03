import { describe, expect, it } from 'vitest'
import { buildVerificationReport, divergenceCount, type VerificationEntry } from '../scripts/verify-report'

const NOW = new Date('2026-12-02T12:00:00Z')

function entry(overrides: Partial<VerificationEntry> = {}): VerificationEntry {
  return {
    path: 'content/events/2026/evento.md',
    name: 'Evento',
    startDate: '2026-12-12',
    verdict: 'confirmado',
    url: 'https://example.test/evento',
    status: 200,
    note: 'confirmado por json-ld',
    ...overrides,
  }
}

describe('verification report', () => {
  it('counts each verdict and keeps the confirmed ones out of the detail sections', () => {
    const report = buildVerificationReport([
      entry(),
      entry({ name: 'Outro', verdict: 'confirmado' }),
      entry({ name: 'Mudou', verdict: 'corrigido', note: 'a página oficial diz 2027-01-10' }),
    ], { now: NOW })

    expect(report).toContain('| Confirmado | 2 |')
    expect(report).toContain('| Divergência de data | 1 |')
    expect(report).toContain('## Divergência de data (1)')
    expect(report).toContain('a página oficial diz 2027-01-10')
    expect(report).not.toContain('## Confirmado')
  })

  it('says when nothing needs a decision', () => {
    const report = buildVerificationReport([entry(), entry({ verdict: 'ignorado' })], { now: NOW })
    expect(report).toContain('Nenhuma divergência')
    expect(report).toContain('| Evento passado | 1 |')
  })

  it('counts only the verdicts a human must look at', () => {
    expect(divergenceCount([entry(), entry({ verdict: 'tbd' })])).toBe(0)
    expect(divergenceCount([
      entry({ verdict: 'corrigido' }),
      entry({ verdict: 'descartado' }),
      entry({ verdict: 'inacessivel' }),
    ])).toBe(2)
  })
})
