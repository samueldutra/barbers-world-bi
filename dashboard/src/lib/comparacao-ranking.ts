import { formatarVariacao } from '@/lib/formatters'

/** Limite pedido ao banco na consulta do período comparado (teto das RPCs de ranking). */
export const LIMITE_RANKING_COMPARACAO = 100

/**
 * Variação de um item do ranking contra o período comparado.
 * - `anterior === null`: não dá pra saber (o item ficou fora do que foi buscado no período
 *   comparado) — mostra "–" em vez de afirmar que é novo.
 * - `novo`: o período comparado não teve venda do item.
 */
export interface VariacaoItem {
  anterior: number | null
  percentual: number | null
  direcao: 'up' | 'down' | 'flat'
  novo: boolean
}

/** `anterior`: valor do item no período comparado; `undefined` = ausente da lista buscada. */
export function calcularVariacao(atual: number, anterior: number | undefined, listaCompleta: boolean): VariacaoItem {
  if (anterior === undefined) {
    // Ausente: se a lista buscada é completa, o item não vendeu no período comparado.
    return listaCompleta
      ? { anterior: 0, percentual: null, direcao: atual > 0 ? 'up' : 'flat', novo: atual > 0 }
      : { anterior: null, percentual: null, direcao: 'flat', novo: false }
  }
  const v = formatarVariacao(atual, anterior)
  return { anterior, percentual: v.semBase ? null : v.percentual, direcao: v.direcao, novo: v.semBase && atual > 0 }
}

/** "▲ +12,3%", "▼ -5,0%", "Novo" ou "–" (sem base de comparação). */
export function textoVariacao(v: VariacaoItem): string {
  if (v.novo) return 'Novo'
  if (v.percentual === null) return '–'
  const seta = v.direcao === 'up' ? '▲' : v.direcao === 'down' ? '▼' : '='
  const pct = v.percentual.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' })
  return `${seta} ${pct}%`
}

/** Classe de cor (tema claro) da variação: verde sobe, vermelho cai, cinza neutro/sem base. */
export function classeCorVariacao(v: VariacaoItem): string {
  if (v.novo || v.direcao === 'up') return 'text-emerald-600'
  if (v.direcao === 'down') return 'text-red-600'
  return 'text-muted-foreground'
}

/** Mesma regra de cor, em hex, pra texto dentro de <svg> (rótulos dos gráficos). */
export function corHexVariacao(v: VariacaoItem): string | null {
  if (v.novo || v.direcao === 'up') return '#059669'
  if (v.direcao === 'down') return '#dc2626'
  return null
}
