'use client'

import { useEffect } from 'react'
import { Maximize, Minimize, PackageSearch, ScanBarcode, TriangleAlert, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { CampoLeitura } from '@/components/consulta-preco/campo-leitura'
import { ResultadoProduto } from '@/components/consulta-preco/resultado-produto'
import { useTenant } from '@/contexts/tenant-context'
import { useTvMode } from '@/contexts/tv-mode-context'
import { SEGUNDOS_ERRO, SEGUNDOS_PRODUTO, useConsultaPreco } from '@/hooks/use-consulta-preco'

export default function ConsultaPrecoPage() {
  const { estado, consultar, limpar } = useConsultaPreco()
  const { tvMode, entrar, sair } = useTvMode()
  const { tenant, tenants } = useTenant()

  // Terminal fixo: favoritar /consulta-preco?terminal=1 já abre sem menu nem cabeçalho. A tela
  // cheia do navegador exige um clique (ou o modo quiosque do Chrome).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('terminal') === '1') entrar()
    return sair
  }, [entrar, sair])

  const emLeitura = estado.tipo === 'leitura'
  const temTempo = estado.tipo === 'produto' || estado.tipo === 'erro'

  return (
    <div className="relative flex flex-1 flex-col items-center gap-6 p-4 pb-8 md:p-8">
      <div className="flex w-full items-center justify-end gap-3">
        {/* Quem atende mais de um cliente precisa ver em qual conta do Bling está consultando. */}
        {tenants.length > 1 && tenant && <span className="mr-auto text-sm text-muted-foreground">Cliente: {tenant.nome}</span>}
        <Button variant="ghost" size="sm" onClick={tvMode ? sair : entrar}>
          {tvMode ? <Minimize /> : <Maximize />}
          {tvMode ? 'Sair do modo terminal' : 'Modo terminal'}
        </Button>
      </div>

      {emLeitura && (
        <div className="mt-auto flex flex-col items-center gap-4 text-center">
          <ScanBarcode aria-hidden className="size-28 motion-safe:animate-pulse" strokeWidth={1} />
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Consulte o preço</h1>
          <p className="text-lg text-muted-foreground">Aproxime o código de barras do leitor</p>
        </div>
      )}

      <div className={emLeitura ? 'mb-auto w-full max-w-2xl' : 'w-full max-w-6xl'}>
        <CampoLeitura aoLer={consultar} destaque={emLeitura} />
      </div>

      <div aria-live="polite" className="flex w-full max-w-6xl flex-col">
        {estado.tipo === 'buscando' && (
          <div className="grid gap-6 @3xl/main:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @3xl/main:gap-10">
            <span className="sr-only">Buscando {estado.codigo}</span>
            <Skeleton className="mx-auto aspect-square w-full max-w-sm rounded-2xl @3xl/main:max-w-none" />
            <div className="flex flex-col gap-4">
              <Skeleton className="h-10 w-4/5" />
              <Skeleton className="h-5 w-2/5" />
              <Skeleton className="h-24 w-3/5" />
              <Skeleton className="h-40 w-full" />
            </div>
          </div>
        )}

        {estado.tipo === 'produto' && <ResultadoProduto key={estado.leitura} produto={estado.produto} />}

        {estado.tipo === 'erro' && (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            {estado.naoEncontrado ? (
              <PackageSearch aria-hidden className="size-20 text-muted-foreground" strokeWidth={1.25} />
            ) : (
              <TriangleAlert aria-hidden className="size-20 text-destructive" strokeWidth={1.25} />
            )}
            <h1 className="text-3xl font-semibold">{estado.mensagem}</h1>
            <p className="text-lg text-muted-foreground">
              Código lido: <span className="font-mono">{estado.codigo}</span>
            </p>
          </div>
        )}
      </div>

      {temTempo && (
        <div className="sticky bottom-0 mt-auto flex w-full max-w-6xl flex-col gap-2 bg-background py-3">
          <Button variant="outline" className="h-12 self-center px-6 text-base" onClick={limpar}>
            <X /> Nova consulta
          </Button>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              key={estado.leitura}
              className="h-full origin-left animate-[esvaziar_linear_forwards] bg-foreground"
              style={{ animationDuration: `${estado.tipo === 'produto' ? SEGUNDOS_PRODUTO : SEGUNDOS_ERRO}s` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
