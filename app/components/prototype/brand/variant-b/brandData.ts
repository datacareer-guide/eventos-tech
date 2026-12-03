export interface VariantBPaletteRow {
  token: string
  light: string
  dark: string
  role: string
  contrast: string
}

export interface VariantBIntroColumn {
  lead: string
  body: string
}

export interface VariantBAnatomyNote {
  id: 'node-1' | 'rail-1' | 'node-2' | 'rail-2' | 'node-3' | 'grid'
  side: 'left' | 'right'
  title: string
  detail: string
  coords: string
}

export interface VariantBTypeStep {
  label: string
  family: 'pixel' | 'mono'
  weight: number
  sizeLabel: string
  fontSize: string
  sample: string
  meta: string
}

export interface VariantBArchiveYear {
  year: string
  count: number
  isFocus?: boolean
  showTopLabel?: boolean
  note: string
}

export interface VariantBCopyDiff {
  context: string
  avoid: string
  prefer: string
}

export const VARIANT_B_PALETTE_ROWS: readonly VariantBPaletteRow[] = [
  {
    token: '--vb-ground',
    light: '#ffffff',
    dark: '#0f1114',
    role: 'Fundo principal e área de leitura',
    contrast: 'Base de superfície',
  },
  {
    token: '--vb-surface',
    light: '#f2f3f5',
    dark: '#181b20',
    role: 'Blocos tonais, bancada e faixas sem borda',
    contrast: '16,75:1 (claro) · 15,69:1 (escuro)',
  },
  {
    token: '--vb-surface-deep',
    light: '#e4e7ec',
    dark: '#23272f',
    role: 'Controles ativos, cabeçalhos e áreas de código',
    contrast: '15,00:1 (claro) · 13,60:1 (escuro)',
  },
  {
    token: '--vb-ink',
    light: '#111317',
    dark: '#f3f4f6',
    role: 'Texto corrido, títulos e rótulos principais',
    contrast: '18,59:1 (claro) · 17,18:1 (escuro)',
  },
  {
    token: '--vb-ink-muted',
    light: '#464c57',
    dark: '#a1a7b3',
    role: 'Metadados, datas secundárias e notas técnicas',
    contrast: '8,64:1 (claro) · 7,83:1 (escuro)',
  },
  {
    token: '--vb-accent',
    light: '#8a5200',
    dark: '#f2b93b',
    role: 'Âmbar sinal: ação primária, nó ativo e foco',
    contrast: '6,39:1 (claro) · 10,61:1 (escuro)',
  },
  {
    token: '--vb-accent-strong',
    light: '#6b3f00',
    dark: '#e0a31f',
    role: 'Estado pressionado e realce sobre superfície',
    contrast: '8,99:1 (claro) · 8,49:1 (escuro)',
  },
  {
    token: '--vb-success',
    light: '#166534',
    dark: '#86efac',
    role: 'CFP aberto, gratuito e diff adicionado',
    contrast: '7,13:1 (claro) · 13,47:1 (escuro)',
  },
  {
    token: '--vb-info',
    light: '#0e5a6d',
    dark: '#67e8f9',
    role: 'Evento anunciado e referências cruzadas',
    contrast: '7,77:1 (claro) · 13,04:1 (escuro)',
  },
  {
    token: '--vb-error',
    light: '#9f1239',
    dark: '#fda4af',
    role: 'Cancelado, erro de validação e diff removido',
    contrast: '8,02:1 (claro) · 10,00:1 (escuro)',
  },
] as const

export const VARIANT_B_INTRO_COLUMNS: readonly VariantBIntroColumn[] = [
  {
    lead: 'O que é a marca.',
    body: 'Um catálogo técnico mantido em repositório aberto, onde cada evento entra como arquivo Markdown revisado em Pull Request e sai como agenda pública verificável.',
  },
  {
    lead: 'Por que grade e não calendário.',
    body: 'Silhuetas de calendário viram ruído em 16 px. A grade de três nós com trilho de 2 px representa contribuições da comunidade convergindo para uma linha do tempo única.',
  },
  {
    lead: 'Como claro e escuro operam.',
    body: 'Neutros de zinco preservam leitura acima de 7:1 enquanto o âmbar sinal marca apenas ação primária e o nó ativo, sem competir com os banners dos organizadores.',
  },
  {
    lead: 'Onde o sistema vive.',
    body: 'Do favicon de 16 px ao cartão Open Graph de 1200×630 e ao frontmatter YAML em content/events, a mesma regra tipográfica liga interface e repositório.',
  },
] as const

export const VARIANT_B_ANATOMY_NOTES: readonly VariantBAnatomyNote[] = [
  {
    id: 'node-1',
    side: 'left',
    title: 'Nó de entrada',
    detail: 'Bloco 5×3 alinhado à esquerda representa um novo evento enviado via issue ou Pull Request.',
    coords: 'x=2, y=1, 5×3 px',
  },
  {
    id: 'rail-1',
    side: 'left',
    title: 'Trilho de revisão',
    detail: 'Degrau ortogonal de 2 px conecta a proposta inicial ao ciclo ativo após validação de datas e URL.',
    coords: '2 px contínuo',
  },
  {
    id: 'grid',
    side: 'left',
    title: 'Grade crispEdges',
    detail: 'Todos os vértices caem em inteiros na matriz 16×16, mantendo bordas secas sem antialiasing em 16, 32 e 64 px.',
    coords: 'viewBox 0 0 16 16',
  },
  {
    id: 'node-2',
    side: 'right',
    title: 'Nó ativo em âmbar',
    detail: 'Bloco central deslocado à direita recebe o único toque cromático da marca para sinalizar evento vigente.',
    coords: 'x=9, y=6, 5×3 px',
  },
  {
    id: 'rail-2',
    side: 'right',
    title: 'Trilho de merge',
    detail: 'Descida vertical de 2 px ancora o evento validado no fluxo principal sem cruzar os blocos vizinhos.',
    coords: 'x=10, y=9, 2×4 px',
  },
  {
    id: 'node-3',
    side: 'right',
    title: 'Nó de arquivo',
    detail: 'Bloco inferior centralizado fecha o ciclo cronológico quando a edição passa para o histórico anual.',
    coords: 'x=5, y=11, 5×3 px',
  },
] as const

export const VARIANT_B_TYPE_SCALE: readonly VariantBTypeStep[] = [
  {
    label: 'Display · PixelOperator 700',
    family: 'pixel',
    weight: 700,
    sizeLabel: '48 px / 1.0',
    fontSize: '48px',
    sample: 'Dezembro 2026',
    meta: 'Títulos de página e marcadores de mês',
  },
  {
    label: 'Título · PixelOperator 700',
    family: 'pixel',
    weight: 700,
    sizeLabel: '32 px / 1.08',
    fontSize: '32px',
    sample: 'TDC Experience Porto Alegre',
    meta: 'Cabeçalhos de seção e nomes de evento',
  },
  {
    label: 'Destaque · PixelOperator 400',
    family: 'pixel',
    weight: 400,
    sizeLabel: '24 px / 1.2',
    fontSize: '24px',
    sample: '09–10 dez · Porto Alegre, RS',
    meta: 'Datas principais e leitura tabular em destaque',
  },
  {
    label: 'Corpo · JetBrains Mono 400',
    family: 'mono',
    weight: 400,
    sizeLabel: '16 px / 1.55',
    fontSize: '16px',
    sample: 'Programação presencial multi-trilha com inscrições pela Sympla e validação de fonte em 2026-12-02.',
    meta: 'Texto corrido, descrições e blocos YAML (medida máxima 64 ch)',
  },
  {
    label: 'Metadado · JetBrains Mono 500',
    family: 'mono',
    weight: 500,
    sizeLabel: '13 px / 1.4',
    fontSize: '13px',
    sample: 'format: in-person · R$ 0,00 · CFP até 31/08/2026 · verifiedAt: 2026-12-02',
    meta: 'Piso mínimo de legibilidade para badges, tabelas e controles',
  },
] as const

export const VARIANT_B_ARCHIVE_SERIES: readonly VariantBArchiveYear[] = [
  {
    year: '2022',
    count: 57,
    note: 'Abertura do histórico migrado em Markdown',
  },
  {
    year: '2023',
    count: 59,
    note: 'Consolidação de meetups e conferências regionais',
  },
  {
    year: '2024',
    count: 291,
    showTopLabel: true,
    note: 'Expansão nacional e cobertura contínua de CFPs',
  },
  {
    year: '2025',
    count: 337,
    showTopLabel: true,
    note: 'Maior volume anual registrado no arquivo',
  },
  {
    year: '2026',
    count: 142,
    isFocus: true,
    showTopLabel: true,
    note: 'Ciclo atual ativo com verificação contínua de fontes',
  },
  {
    year: '2027',
    count: 13,
    note: 'Primeiras edições confirmadas para o próximo ciclo',
  },
] as const

export const VARIANT_B_COPY_DIFFS: readonly VariantBCopyDiff[] = [
  {
    context: 'Ação principal',
    avoid: 'Clique aqui para conferir novidades incríveis da semana',
    prefer: 'Ver eventos confirmados em dezembro de 2026',
  },
  {
    context: 'Submissão comunitária',
    avoid: 'Mande seu evento agora mesmo para nossa comunidade',
    prefer: 'Submeter evento via formulário no GitHub',
  },
  {
    context: 'Estado vazio de filtro',
    avoid: 'Ops, nada encontrado por aqui. Tente de novo depois',
    prefer: 'Nenhum evento encontrado para este filtro. Limpe a busca ou consulte o arquivo anual',
  },
  {
    context: 'Data e fuso horário',
    avoid: '12/12 às 8h da manhã (horário local)',
    prefer: '12 de dezembro de 2026 · 08h00 (America/Sao_Paulo)',
  },
] as const

export const VARIANT_B_DESIGN_AMENDMENT = `## Emenda de Marca — Variante B (Catálogo · Âmbar Sinal)

### Símbolo
- Substituir o ícone de calendário por \`LatticeMark\` em matriz 16×16 (\`shape-rendering="crispEdges"\`):
  3 blocos cronológicos escalonados (5×3 px) ligados por trilho ortogonal de 2 px, com nó central ativo em âmbar sinal.

### Tokens cromáticos
| Token | Claro | Escuro | Contraste mínimo |
|---|---|---|---|
| \`--vb-ground\` | \`#ffffff\` | \`#0f1114\` | Base |
| \`--vb-surface\` | \`#f2f3f5\` | \`#181b20\` | 15,6:1 (ink) |
| \`--vb-ink\` | \`#111317\` | \`#f3f4f6\` | 17,1:1 |
| \`--vb-ink-muted\` | \`#464c57\` | \`#a1a7b3\` | 7,8:1 |
| \`--vb-accent\` | \`#8a5200\` | \`#f2b93b\` | 6,39:1 / 10,61:1 |

### Tipografia
- Títulos, wordmark e marcadores de mês: \`PixelOperator\` (pesos 400 e 700, mínimo 16 px, sem suavização).
- Corpo, UI, código YAML e metadados: \`JetBrains Mono\` (mínimo 13 px, \`tabular-nums\` em datas e contadores).`
