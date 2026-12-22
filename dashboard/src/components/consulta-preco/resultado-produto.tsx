import { ProdutoImagemGrande } from '@/components/consulta-preco/produto-imagem-grande'
import { formatarMoeda, formatarNumero } from '@/lib/formatters'
import { cn } from 'cn'
import type { ProdutoConsulta } from '@/types/consulta-preco'

function corSaldo(saldo: number) {
  return saldo > 0 ? 'text-foreground' : saldo < 0 ? 'text-destructive' : 'text-muted-foreground'
}

export function ResultadoProduto({ produto }: { produto: ProdutoConsulta }) {
  const precos = produto.variacoes.map((v) => v.preco)
  const menor = precos.length ? Math.min(...precos) : produto.preco
  const maior = precos.length ? Math.max(...precos) : produto.preco
  const semEstoque = produto.estoqueTotal <= 0

  return (
    <div className="grid w-full gap-6 @3xl/main:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @3xl/main:gap-10">
      <ProdutoImagemGrande src={produto.imagemUrl} alt={produto.nome} />

      <div className="flex min-w-0 flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl leading-tight font-semibold text-balance @3xl/main:text-4xl">{produto.nome}</h1>
          <p className="text-sm text-muted-foreground @3xl/main:text-base">
            {[produto.marca, produto.sku && `SKU ${produto.sku}`, produto.gtin && `EAN ${produto.gtin}`].filter(Boolean).join(' · ')}
          </p>
        </header>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Preço de venda</p>
            <p className="text-6xl font-bold tracking-tight tabular-nums @3xl/main:text-8xl">
              {formatarMoeda(menor)}
            </p>
            {maior > menor && <p className="text-lg text-muted-foreground">até {formatarMoeda(maior)}, conforme a variação</p>}
          </div>
          <div
            className={cn(
              'rounded-2xl px-6 py-3 text-right',
              semEstoque ? 'bg-destructive/10 text-destructive' : 'bg-emerald-50 text-emerald-800'
            )}
          >
            <p className="text-sm">{semEstoque ? 'Sem estoque' : 'Estoque total'}</p>
            <p className="text-4xl font-bold tabular-nums">{formatarNumero(produto.estoqueTotal)}</p>
          </div>
        </div>

        <section aria-label="Estoque por depósito">
          <h2 className="mb-1 text-sm font-medium text-muted-foreground">Estoque por depósito</h2>
          <ul className="divide-y">
            {produto.depositos.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-4 py-2.5 text-lg">
                <span className={cn('truncate', !d.somaNoTotal && 'text-muted-foreground')}>
                  {d.nome}
                  {!d.somaNoTotal && <span className="ml-2 text-xs">não soma no total</span>}
                </span>
                <span className={cn('font-semibold tabular-nums', corSaldo(d.saldo))}>{formatarNumero(d.saldo)}</span>
              </li>
            ))}
          </ul>
        </section>

        {produto.variacoes.length > 0 && (
          <section aria-label="Variações">
            <h2 className="mb-1 text-sm font-medium text-muted-foreground">Variações</h2>
            <ul className="divide-y">
              {produto.variacoes.map((v) => (
                <li key={v.id} className="grid grid-cols-[minmax(0,1fr)_auto_4rem] items-center gap-4 py-2">
                  <span className="truncate">
                    {v.nome}
                    {v.codigo && <span className="ml-2 text-xs text-muted-foreground">{v.codigo}</span>}
                  </span>
                  <span className="tabular-nums">{formatarMoeda(v.preco)}</span>
                  <span className={cn('text-right font-semibold tabular-nums', corSaldo(v.estoque))}>{formatarNumero(v.estoque)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
