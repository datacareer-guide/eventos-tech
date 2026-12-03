/**
 * The report a verification run produces, kept separate from the run itself so
 * it can be tested without a network or a repository.
 *
 * The report answers one question per event: did the organiser page agree with
 * what we have? Divergence is a decision for a human, never an automatic edit,
 * so this only names it.
 */

export type VerificationVerdict = 'confirmado' | 'corrigido' | 'descartado' | 'tbd' | 'inacessivel' | 'ignorado'

export interface VerificationEntry {
  path: string
  name: string
  startDate: string | null
  verdict: VerificationVerdict
  url: string | null
  status: number | null
  note: string
}

const ORDER: VerificationVerdict[] = ['corrigido', 'descartado', 'inacessivel', 'tbd', 'confirmado', 'ignorado']

const LABEL: Record<VerificationVerdict, string> = {
  corrigido: 'Divergência de data',
  descartado: 'Lead descartado',
  inacessivel: 'Página inacessível',
  tbd: 'Sem data legível na página',
  confirmado: 'Confirmado',
  ignorado: 'Evento passado',
}

export interface ReportOptions {
  now: Date
  generatedFor?: string
}

/** Counts plus one section per non-confirmed verdict, worst first. */
export function buildVerificationReport(entries: VerificationEntry[], options: ReportOptions): string {
  const counts = new Map<VerificationVerdict, number>()
  for (const entry of entries) counts.set(entry.verdict, (counts.get(entry.verdict) ?? 0) + 1)

  const checked = entries.filter(entry => entry.verdict !== 'ignorado').length
  const day = options.generatedFor ?? options.now.toISOString().slice(0, 10)
  const lines: string[] = [
    `# Verificação de ${day}`,
    '',
    `${entries.length} evento(s) no arquivo, ${checked} com data futura conferidos contra a página do organizador.`,
    '',
    '| Situação | Quantos |',
    '| --- | --- |',
  ]

  for (const verdict of ORDER) {
    const count = counts.get(verdict) ?? 0
    if (count > 0) lines.push(`| ${LABEL[verdict]} | ${count} |`)
  }

  for (const verdict of ORDER) {
    if (verdict === 'confirmado' || verdict === 'ignorado') continue
    const group = entries.filter(entry => entry.verdict === verdict)
    if (group.length === 0) continue

    lines.push('', `## ${LABEL[verdict]} (${group.length})`, '')
    for (const entry of group) {
      const when = entry.startDate ? `, ${entry.startDate}` : ''
      const url = entry.url ? ` — ${entry.url}` : ''
      lines.push(`- **${entry.name}**${when}: ${entry.note}${url}`)
    }
  }

  const needingAction = entries.filter(entry => entry.verdict === 'corrigido' || entry.verdict === 'descartado')
  lines.push('', needingAction.length > 0
    ? `${needingAction.length} evento(s) precisam de decisão humana: a página oficial discorda do arquivo.`
    : 'Nenhuma divergência: toda página que respondeu concordou com o arquivo.',
    '')

  return lines.join('\n')
}

/** Non-zero when the run found something a curator must look at. */
export function divergenceCount(entries: VerificationEntry[]): number {
  return entries.filter(entry => entry.verdict === 'corrigido' || entry.verdict === 'descartado').length
}
