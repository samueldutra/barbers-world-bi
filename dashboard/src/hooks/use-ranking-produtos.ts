'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { tenantSchema } from '@/lib/tenant'
import { formatarRangeParaAPI, type RangeData } from '@/lib/date-ranges'
import { LIMITE_RANKING_COMPARACAO } from '@/lib/comparacao-ranking'

export type OrdenarRankingPor = 'faturamento' | 'unidades' | 'pedidos'

export interface ProdutoRanking {
  id_produto: number | null
  codigo: string | null
  nome: string | null
  marca: string | null
  categoria_descricao: string | null
  imagem_url: string | null
  unidades_vendidas: number
  faturamento: number
  pedidos: number
}

export interface VendaPorAgrupador {
  faturamento: number
  unidades_vendidas: number
  pedidos: number
}

export interface VendaPorCategoria extends VendaPorAgrupador {
  categoria_descricao: string
}

export interface VendaPorMarca extends VendaPorAgrupador {
  marca: string
}

/** Chave estável de um produto do ranking (venda sem produto cadastrado agrupa pela descrição). */
export function chaveProduto(p: Pick<ProdutoRanking, 'id_produto' | 'nome'>): string {
  return p.id_produto != null ? `id:${p.id_produto}` : `nome:${p.nome ?? ''}`
}

/** Valores do período comparado, por chave do item. `completo`: a lista veio inteira (não bateu no
 * limite), então um item ausente realmente não vendeu naquele período. */
export interface DadosComparacao<V> {
  porChave: Map<string, V>
  completo: boolean
}

export interface ComparacaoRankings {
  produtos: DadosComparacao<ProdutoRanking>
  categorias: DadosComparacao<number>
  marcas: DadosComparacao<number>
}

interface Args {
  atual: RangeData
  /** Período comparado; null = sem comparação (não busca nada a mais). */
  comparacao: RangeData | null
  canais: number[] | null
  /** null = filtro padrão de situações (definido no banco). */
  situacoes: number[] | null
  ordenarPor: OrdenarRankingPor
  /** Muda a cada atualização automática (modo TV): recarrega sem piscar o carregamento. */
  refreshToken?: number
}

export function useRankingProdutos({ atual, comparacao, canais, situacoes, ordenarPor, refreshToken }: Args) {
  const [ranking, setRanking] = useState<ProdutoRanking[]>([])
  const [porCategoria, setPorCategoria] = useState<VendaPorCategoria[]>([])
  const [porMarca, setPorMarca] = useState<VendaPorMarca[]>([])
  const [comparado, setComparado] = useState<ComparacaoRankings | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const tokenAnterior = useRef(refreshToken)
  useEffect(() => {
    let ativo = true
    const silencioso = tokenAnterior.current !== refreshToken
    tokenAnterior.current = refreshToken
    if (!silencioso) setLoading(true)
    setError(null)
    const supabase = createClient()
    const { data_inicial, data_final } = formatarRangeParaAPI(atual)

    const comp = comparacao ? formatarRangeParaAPI(comparacao) : null
    // Período comparado: pede o máximo (100) pra achar os itens do top atual; sem comparação, vazio.
    const buscarComparacao = comp
      ? Promise.all([
          supabase.rpc('obter_ranking_produtos', {
            p_schema_name: tenantSchema(),
            p_data_inicial: comp.data_inicial,
            p_data_final: comp.data_final,
            p_canais: canais,
            p_ordenar_por: 'faturamento',
            p_limite: LIMITE_RANKING_COMPARACAO,
            p_situacoes: situacoes,
          }),
          supabase.rpc('obter_vendas_por_categoria', {
            p_schema_name: tenantSchema(),
            p_data_inicial: comp.data_inicial,
            p_data_final: comp.data_final,
            p_canais: canais,
            p_limite: LIMITE_RANKING_COMPARACAO,
            p_situacoes: situacoes,
          }),
          supabase.rpc('obter_vendas_por_marca', {
            p_schema_name: tenantSchema(),
            p_data_inicial: comp.data_inicial,
            p_data_final: comp.data_final,
            p_canais: canais,
            p_limite: LIMITE_RANKING_COMPARACAO,
            p_situacoes: situacoes,
          }),
        ])
      : Promise.resolve(null)

    Promise.all([
      buscarComparacao,
      supabase.rpc('obter_ranking_produtos', {
        p_schema_name: tenantSchema(),
        p_data_inicial: data_inicial,
        p_data_final: data_final,
        p_canais: canais,
        p_ordenar_por: ordenarPor,
        p_limite: 10,
        p_situacoes: situacoes,
      }),
      supabase.rpc('obter_vendas_por_categoria', {
        p_schema_name: tenantSchema(),
        p_data_inicial: data_inicial,
        p_data_final: data_final,
        p_canais: canais,
        p_situacoes: situacoes,
      }),
      supabase.rpc('obter_vendas_por_marca', {
        p_schema_name: tenantSchema(),
        p_data_inicial: data_inicial,
        p_data_final: data_final,
        p_canais: canais,
        p_situacoes: situacoes,
      }),
    ])
      .then(([compRes, rankingRes, categoriaRes, marcaRes]) => {
        if (!ativo) return
        if (rankingRes.error) throw rankingRes.error
        if (categoriaRes.error) throw categoriaRes.error
        if (marcaRes.error) throw marcaRes.error
        setRanking((rankingRes.data as ProdutoRanking[]) ?? [])
        setPorCategoria((categoriaRes.data as VendaPorCategoria[]) ?? [])
        setPorMarca((marcaRes.data as VendaPorMarca[]) ?? [])

        if (!compRes) {
          setComparado(null)
          return
        }
        const [rankComp, catComp, marcaComp] = compRes
        if (rankComp.error) throw rankComp.error
        if (catComp.error) throw catComp.error
        if (marcaComp.error) throw marcaComp.error
        const produtosComp = (rankComp.data as ProdutoRanking[]) ?? []
        const categoriasComp = (catComp.data as VendaPorCategoria[]) ?? []
        const marcasComp = (marcaComp.data as VendaPorMarca[]) ?? []
        setComparado({
          produtos: {
            porChave: new Map(produtosComp.map((p) => [chaveProduto(p), p])),
            completo: produtosComp.length < LIMITE_RANKING_COMPARACAO,
          },
          categorias: {
            porChave: new Map(categoriasComp.map((c) => [c.categoria_descricao, Number(c.faturamento)])),
            completo: categoriasComp.length < LIMITE_RANKING_COMPARACAO,
          },
          marcas: {
            porChave: new Map(marcasComp.map((m) => [m.marca, Number(m.faturamento)])),
            completo: marcasComp.length < LIMITE_RANKING_COMPARACAO,
          },
        })
      })
      .catch((err) => {
        console.error('Erro ao carregar ranking de produtos:', err)
        if (ativo) setError('Não foi possível carregar produtos/categorias/marcas.')
      })
      .finally(() => {
        if (ativo) setLoading(false)
      })

    return () => {
      ativo = false
    }
  }, [atual, comparacao, canais, situacoes, ordenarPor, refreshToken])

  return { ranking, porCategoria, porMarca, comparado, loading, error }
}
