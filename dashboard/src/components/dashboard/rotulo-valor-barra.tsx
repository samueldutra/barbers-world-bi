'use client'

import { usePlotArea } from 'recharts'
import { useEscalaRem } from '@/hooks/use-escala-rem'
import { formatarMoeda, formatarMoedaAbreviada } from '@/lib/formatters'
import { corHexVariacao, textoVariacao, type VariacaoItem } from '@/lib/comparacao-ranking'

const FONTE_PX = 12
const FOLGA = 6 // espaço entre o fim da barra e o texto (fora) ou a borda da barra (dentro)

let canvasMedida: HTMLCanvasElement | null = null

/** Largura real do texto na fonte do gráfico (canvas) — decide se cabe fora/dentro da barra. */
function medirTexto(texto: string, fontePx: number): number {
  if (typeof document === 'undefined') return texto.length * fontePx * 0.6
  canvasMedida ??= document.createElement('canvas')
  const ctx = canvasMedida.getContext('2d')
  if (!ctx) return texto.length * fontePx * 0.6
  ctx.font = `${fontePx}px ${getComputedStyle(document.body).fontFamily}`
  return ctx.measureText(texto).width
}

function formatarPercentual2(valor: number) {
  return `${valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
}

interface Props {
  /** Soma de todas as barras — base do percentual. */
  total: number
  /** Variação por posição da barra (índice do dado); só aparece com comparação ligada. */
  variacoes?: (VariacaoItem | null)[]
  /** false: não escreve valor/% (só a variação) — barras que antes não tinham rótulo. */
  mostrarValor?: boolean
  // Injetados pelo <LabelList> do recharts:
  index?: number
  x?: number | string
  y?: number | string
  width?: number | string
  height?: number | string
  value?: number | string
}

/**
 * Rótulo "R$ 222.163,92 (71,59%)" de uma barra horizontal.
 * Responsivo: tenta o texto completo à direita da barra; se não couber, dentro da barra
 * alinhado à direita; depois as versões curtas (valor abreviado, só %). Cores do tema com
 * contraste ≥ 4,5:1: fora = --foreground sobre o card, dentro = --primary-foreground sobre
 * a barra (--primary).
 */
export function RotuloValorBarra({ total, variacoes, mostrarValor = true, index, x, y, width, height, value }: Props) {
  const area = usePlotArea()
  const escala = useEscalaRem()
  const fontePx = FONTE_PX * escala
  const folga = FOLGA * escala
  const bx = Number(x), by = Number(y), bw = Number(width), bh = Number(height), v = Number(value)
  if (!area || ![bx, by, bw, bh, v].every(Number.isFinite) || v <= 0) return null

  const pct = total > 0 ? formatarPercentual2((v / total) * 100) : null
  const variacao = index !== undefined ? (variacoes?.[index] ?? null) : null
  const txtVar = variacao ? textoVariacao(variacao) : null
  const base = mostrarValor
    ? [
        pct ? `${formatarMoeda(v)} (${pct})` : formatarMoeda(v),
        pct ? `${formatarMoedaAbreviada(v)} (${pct})` : formatarMoedaAbreviada(v),
        ...(pct ? [pct] : []),
      ]
    : []
  // Do mais completo ao mais curto; a variação tem prioridade sobre o % isolado.
  const candidatos: { principal: string; variacao: string | null }[] = [
    ...(txtVar ? base.slice(0, 2).map((principal) => ({ principal, variacao: txtVar })) : []),
    ...base.slice(0, 2).map((principal) => ({ principal, variacao: null })),
    ...(txtVar ? [{ principal: '', variacao: txtVar }] : []),
    ...base.slice(2).map((principal) => ({ principal, variacao: null })),
  ]
  const corVar = variacao ? corHexVariacao(variacao) : null
  const fimBarra = bx + bw
  const espacoFora = area.x + area.width - fimBarra - folga
  const espacoDentro = bw - 2 * folga
  const cy = by + bh / 2

  for (const c of candidatos) {
    const completo = c.variacao ? (c.principal ? `${c.principal}  ${c.variacao}` : c.variacao) : c.principal
    const largura = medirTexto(completo, fontePx)
    if (largura <= espacoFora) {
      return (
        <text x={fimBarra + folga} y={cy} dominantBaseline="central" textAnchor="start" fontSize={fontePx}
          className="tabular-nums" style={{ fill: 'var(--foreground)', pointerEvents: 'none' }} xmlSpace="preserve">
          {c.principal}
          {c.variacao && <tspan style={{ fill: corVar ?? 'var(--muted-foreground)', fontWeight: 500 }}>{c.principal ? `  ${c.variacao}` : c.variacao}</tspan>}
        </text>
      )
    }
    if (largura <= espacoDentro) {
      return (
        <text x={fimBarra - folga} y={cy} dominantBaseline="central" textAnchor="end" fontSize={fontePx}
          className="tabular-nums" style={{ fill: 'var(--primary-foreground)', fontWeight: 500, pointerEvents: 'none' }} xmlSpace="preserve">
          {completo}
        </text>
      )
    }
  }
  return null // nem o % cabe (tela muito estreita) — o valor segue no tooltip
}
