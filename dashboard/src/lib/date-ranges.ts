/**
 * Períodos rápidos e comparação automática (requisitos seção 1, 3, 4.1, 4.3).
 *
 * Regra de comparação padrão (ver modoComparacaoPadrao): no mês atual, as mesmas datas do mês
 * anterior — 01/09 a 12/09 compara com 01/08 a 12/08 (nunca o mês anterior inteiro, pra não
 * comparar mês incompleto com mês completo). O usuário pode trocar o modo no Dashboard.
 */

export type PeriodoPreset =
  | 'hoje'
  | 'ontem'
  | 'ultimos_7_dias'
  | 'ultimos_30_dias'
  | 'mes_atual'
  | 'mes_anterior'
  | 'este_ano'
  | 'personalizado'

export type ModoComparacao =
  | 'periodo_anterior'
  | 'mes_anterior_equivalente'
  | 'ano_anterior_equivalente'
  | 'sem_comparacao'

export interface RangeData {
  inicio: Date
  fim: Date
}

export function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function inicioDoDia(d: Date): Date {
  const r = new Date(d)
  r.setHours(0, 0, 0, 0)
  return r
}

export function adicionarDias(d: Date, dias: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + dias)
  return r
}

export function obterRangePreset(preset: PeriodoPreset, hoje: Date = new Date()): RangeData {
  const h = inicioDoDia(hoje)

  switch (preset) {
    case 'hoje':
      return { inicio: h, fim: h }
    case 'ontem': {
      const ontem = adicionarDias(h, -1)
      return { inicio: ontem, fim: ontem }
    }
    case 'ultimos_7_dias':
      return { inicio: adicionarDias(h, -6), fim: h }
    case 'ultimos_30_dias':
      return { inicio: adicionarDias(h, -29), fim: h }
    case 'mes_atual':
      return { inicio: new Date(h.getFullYear(), h.getMonth(), 1), fim: h }
    case 'mes_anterior': {
      const inicio = new Date(h.getFullYear(), h.getMonth() - 1, 1)
      const fim = new Date(h.getFullYear(), h.getMonth(), 0)
      return { inicio, fim }
    }
    case 'este_ano':
      return { inicio: new Date(h.getFullYear(), 0, 1), fim: h }
    case 'personalizado':
      return { inicio: h, fim: h }
  }
}

/** Desloca `n` meses mantendo o dia; se o mês de destino for mais curto, usa o último dia dele
 * (ex.: 31/03 → 28/02; 29/02/2028 → 28/02/2027). */
function deslocarMeses(d: Date, n: number): Date {
  const destino = new Date(d.getFullYear(), d.getMonth() + n, 1)
  const ultimoDia = new Date(destino.getFullYear(), destino.getMonth() + 1, 0).getDate()
  destino.setDate(Math.min(d.getDate(), ultimoDia))
  return destino
}

/** Dado um range e um modo, calcula o range de comparação (seção 4.3). */
export function obterRangeComparacao(range: RangeData, modo: ModoComparacao): RangeData | null {
  if (modo === 'sem_comparacao') return null

  const duracaoDias = Math.round((range.fim.getTime() - range.inicio.getTime()) / 86_400_000)

  if (modo === 'periodo_anterior') {
    // Os dias imediatamente antes, na mesma quantidade.
    const fim = adicionarDias(range.inicio, -1)
    const inicio = adicionarDias(fim, -duracaoDias)
    return { inicio, fim }
  }

  if (modo === 'mes_anterior_equivalente') {
    // Mesmas datas, um mês antes. Ex.: 01/09–12/09 → 01/08–12/08. O fim nunca passa do último
    // dia do mês anterior (antes, em 30/03 a comparação invadia março).
    return { inicio: deslocarMeses(range.inicio, -1), fim: deslocarMeses(range.fim, -1) }
  }

  if (modo === 'ano_anterior_equivalente') {
    return { inicio: deslocarMeses(range.inicio, -12), fim: deslocarMeses(range.fim, -12) }
  }

  return null
}

export const OPCOES_COMPARACAO: { value: ModoComparacao; label: string }[] = [
  { value: 'periodo_anterior', label: 'vs período anterior' },
  { value: 'mes_anterior_equivalente', label: 'vs mês anterior' },
  { value: 'ano_anterior_equivalente', label: 'vs ano anterior' },
  { value: 'sem_comparacao', label: 'Sem comparação' },
]

/** Comparação usada enquanto o usuário não escolhe: no mês atual, o mesmo trecho do mês
 * passado; nos demais períodos, os dias imediatamente anteriores. */
export function modoComparacaoPadrao(periodo: PeriodoPreset): ModoComparacao {
  return periodo === 'mes_atual' ? 'mes_anterior_equivalente' : 'periodo_anterior'
}

/** "01/09 – 12/09" (ou só "01/09" quando é um dia). Inclui o ano quando cruza anos diferentes. */
export function rotuloRange(range: RangeData): string {
  const fmt = (d: Date, comAno: boolean) =>
    d.toLocaleDateString('pt-BR', comAno ? { day: '2-digit', month: '2-digit', year: 'numeric' } : { day: '2-digit', month: '2-digit' })
  const comAno = range.inicio.getFullYear() !== new Date().getFullYear() || range.fim.getFullYear() !== new Date().getFullYear()
  return range.inicio.getTime() === range.fim.getTime()
    ? fmt(range.inicio, comAno)
    : `${fmt(range.inicio, comAno)} – ${fmt(range.fim, comAno)}`
}

export function formatarRangeParaAPI(range: RangeData): { data_inicial: string; data_final: string } {
  return { data_inicial: toISODate(range.inicio), data_final: toISODate(range.fim) }
}
