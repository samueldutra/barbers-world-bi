'use client'

import { useEffect, useRef, useState } from 'react'
import { ScanBarcode } from 'lucide-react'
import { cn } from 'cn'

/**
 * Campo que recebe o leitor de código de barras (que "digita" o código e tecla Enter ou Tab) e a
 * digitação manual. Fica sempre com o foco: se o operador clicar fora, a próxima tecla volta para
 * cá, então nenhuma leitura se perde.
 */
export function CampoLeitura({ aoLer, destaque }: { aoLer: (codigo: string) => void; destaque: boolean }) {
  const [valor, setValor] = useState('')
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const focar = () => ref.current?.focus()
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return
      const alvo = e.target as HTMLElement
      if (alvo === ref.current || alvo.closest('input, textarea, [role="menu"], [role="dialog"]')) return
      focar()
    }
    focar()
    document.addEventListener('keydown', aoTeclar)
    window.addEventListener('focus', focar)
    return () => {
      document.removeEventListener('keydown', aoTeclar)
      window.removeEventListener('focus', focar)
    }
  }, [])

  const enviar = () => {
    if (!valor.trim()) return
    aoLer(valor)
    setValor('')
    ref.current?.focus()
  }

  return (
    <form
      className="w-full"
      onSubmit={(e) => {
        e.preventDefault()
        enviar()
      }}
    >
      <label
        className={cn(
          'flex items-center gap-3 rounded-2xl border-2 bg-background px-5 transition-colors focus-within:border-foreground',
          destaque ? 'h-20' : 'h-14'
        )}
      >
        <ScanBarcode aria-hidden className={cn('shrink-0 text-muted-foreground', destaque ? 'size-8' : 'size-6')} />
        <span className="sr-only">Código de barras ou SKU</span>
        <input
          ref={ref}
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          onKeyDown={(e) => {
            // Alguns leitores terminam a leitura com Tab em vez de Enter.
            if (e.key === 'Tab' && valor.trim()) {
              e.preventDefault()
              enviar()
            }
          }}
          placeholder={destaque ? 'Leia o código ou digite o SKU e tecle Enter' : 'Próxima leitura'}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
          className={cn('min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground', destaque ? 'text-2xl' : 'text-lg')}
        />
      </label>
    </form>
  )
}
