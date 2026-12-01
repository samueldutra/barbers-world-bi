'use client'

import { RankingBarChart } from '@/components/dashboard/ranking-bar-chart'
import type { VendaPorCanal } from '@/hooks/use-vendas-dashboard'
import { logoDoCanal } from '@/lib/canais'
import { calcularVariacao } from '@/lib/comparacao-ranking'

interface Props {
  dados: VendaPorCanal[]
  onSelecionarCanal?: (idLoja: number) => void
  /** Vendas por canal do período comparado (null = sem comparação). */
  comparacao?: VendaPorCanal[] | null
  rotuloComparacao?: string | null
}

export function VendasPorCanalChart({ dados, onSelecionarCanal, comparacao, rotuloComparacao }: Props) {
  // A consulta por canal não tem limite: canal ausente do período comparado realmente não vendeu.
  const anteriorPorLoja = comparacao ? new Map(comparacao.map((c) => [c.id_loja, Number(c.faturamento || 0)])) : null
  const dadosComLabel = dados.map((d) => ({ ...d, canal: d.canal_descricao || 'Sem canal', faturamento: Number(d.faturamento || 0) }))

  return (
    <RankingBarChart
      titulo="Vendas por canal"
      descricao="Participação de cada canal no faturamento do período"
      dados={dadosComLabel}
      chaveLabel="canal"
      iconeDoItem={(item) => logoDoCanal(item.canal_grupo)}
      mostrarValorEPercentual
      variacaoDoItem={anteriorPorLoja ? (item) => calcularVariacao(Number(item.faturamento), anteriorPorLoja.get(item.id_loja), true) : undefined}
      rotuloComparacao={rotuloComparacao}
      onSelecionar={onSelecionarCanal ? (item) => onSelecionarCanal(item.id_loja) : undefined}
    />
  )
}
