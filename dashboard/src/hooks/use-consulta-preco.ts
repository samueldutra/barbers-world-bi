'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ProdutoConsulta } from '@/types/consulta-preco'

export type EstadoConsulta =
  | { tipo: 'leitura' }
  | { tipo: 'buscando'; codigo: string }
  | { tipo: 'produto'; codigo: string; produto: ProdutoConsulta; leitura: number }
  | { tipo: 'erro'; codigo: string; mensagem: string; naoEncontrado: boolean; leitura: number }

/** Estado da tela de consulta: busca no Bling. O resultado fica na tela até o botão "Nova
 * consulta" ou uma nova leitura, que cancela a anterior. */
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

  useEffect(() => () => emAndamento.current?.abort(), [])

  return { estado, consultar, limpar }
}
