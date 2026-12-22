'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ProdutoConsulta } from '@/types/consulta-preco'

export type EstadoConsulta =
  | { tipo: 'leitura' }
  | { tipo: 'buscando'; codigo: string }
  | { tipo: 'produto'; codigo: string; produto: ProdutoConsulta; leitura: number }
  | { tipo: 'erro'; codigo: string; mensagem: string; naoEncontrado: boolean; leitura: number }

export const SEGUNDOS_PRODUTO = 10
export const SEGUNDOS_ERRO = 5

/** Estado da tela de consulta: busca no Bling e volta sozinha para a leitura. Uma nova leitura
 * cancela a anterior e substitui o que estiver na tela, sem esperar o tempo acabar. */
export function useConsultaPreco() {
  const [estado, setEstado] = useState<EstadoConsulta>({ tipo: 'leitura' })
  const emAndamento = useRef<AbortController | null>(null)
  const leituras = useRef(0)

  const limpar = useCallback(() => {
    emAndamento.current?.abort()
    setEstado({ tipo: 'leitura' })
  }, [])

  const consultar = useCallback(async (entrada: string) => {
    const codigo = entrada.trim()
    if (!codigo) return
    emAndamento.current?.abort()
    const controle = new AbortController()
    emAndamento.current = controle
    const leitura = ++leituras.current
    setEstado({ tipo: 'buscando', codigo })

    const falhar = (mensagem: string, naoEncontrado = false) =>
      setEstado({ tipo: 'erro', codigo, mensagem, naoEncontrado, leitura })

    try {
      const resp = await fetch(`/api/consulta-preco?codigo=${encodeURIComponent(codigo)}`, {
        signal: AbortSignal.any([controle.signal, AbortSignal.timeout(20_000)]),
      })
      // Sessão vencida: o proxy redireciona para /login e a resposta deixa de ser JSON.
      if (resp.redirected) {
        window.location.reload()
        return
      }
      const corpo = (await resp.json()) as { produto?: ProdutoConsulta; error?: string }
      if (controle.signal.aborted) return
      if (resp.ok && corpo.produto) setEstado({ tipo: 'produto', codigo, produto: corpo.produto, leitura })
      else falhar(corpo.error ?? 'Não foi possível consultar.', resp.status === 404)
    } catch {
      if (!controle.signal.aborted) falhar('Sem resposta. Confira a internet e leia novamente.')
    }
  }, [])

  useEffect(() => {
    if (estado.tipo !== 'produto' && estado.tipo !== 'erro') return
    const segundos = estado.tipo === 'produto' ? SEGUNDOS_PRODUTO : SEGUNDOS_ERRO
    const id = setTimeout(() => setEstado({ tipo: 'leitura' }), segundos * 1000)
    return () => clearTimeout(id)
  }, [estado])

  useEffect(() => () => emAndamento.current?.abort(), [])

  return { estado, consultar, limpar }
}
