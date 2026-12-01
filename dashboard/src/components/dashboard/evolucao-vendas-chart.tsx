'use client'

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { formatarMoeda, formatarMoedaAbreviada, formatarData } from '@/lib/formatters'
import { useEscalaRem } from '@/hooks/use-escala-rem'
import type { EvolucaoComparada } from '@/hooks/use-vendas-dashboard'

const chartConfig = {
  faturamentoAtual: { label: 'Período atual', color: 'var(--primary)' },
  faturamentoComparacao: { label: 'Período anterior', color: 'var(--muted-foreground)' },
} satisfies ChartConfig

export function EvolucaoVendasChart({ dados, comComparacao }: { dados: EvolucaoComparada[]; comComparacao: boolean }) {
  const escala = useEscalaRem()
  return (
    <Card>
      <CardHeader>
        <CardTitle>Evolução de vendas</CardTitle>
        <CardDescription>Faturamento diário do período{comComparacao ? ' comparado ao anterior' : ''}</CardDescription>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        <ChartContainer config={chartConfig} className="aspect-auto h-[17.5rem] w-full">
          <LineChart data={dados}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="dataAtual"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={24}
              tickFormatter={(value: string) => (value ? formatarData(value).slice(0, 5) : '')}
            />
            <YAxis tickLine={false} axisLine={false} tickFormatter={(v: number) => formatarMoedaAbreviada(v)} width={70 * escala} />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideLabel
                  // O formatter substitui a linha inteira do tooltip (sem ele aparece só o nome da
                  // série): mostra a legenda, a data de cada ponto e o valor.
                  formatter={(value, name, item) => {
                    const ponto = item.payload as EvolucaoComparada
                    const ehComparacao = name === 'faturamentoComparacao'
                    const data = ehComparacao ? ponto.dataComparacao : ponto.dataAtual
                    return (
                      <div className="flex w-full items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5 text-muted-foreground">
                          <span
                            className="h-0.5 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: ehComparacao ? 'var(--color-faturamentoComparacao)' : 'var(--color-faturamentoAtual)' }}
                          />
                          {chartConfig[name as keyof typeof chartConfig]?.label ?? name}
                          {data ? ` (${formatarData(data).slice(0, 5)})` : ''}
                        </span>
                        <span className="font-mono font-medium tabular-nums text-foreground">{formatarMoeda(Number(value))}</span>
                      </div>
                    )
                  }}
                />
              }
            />
            <Line dataKey="faturamentoAtual" type="monotone" stroke="var(--color-faturamentoAtual)" strokeWidth={2} dot={false} />
            {comComparacao && (
              <Line
                dataKey="faturamentoComparacao"
                type="monotone"
                stroke="var(--color-faturamentoComparacao)"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={false}
              />
            )}
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
