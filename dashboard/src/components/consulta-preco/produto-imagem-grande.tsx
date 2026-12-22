'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Package } from 'lucide-react'

/** Foto grande do produto (link assinado do Bling, lido na hora). Sem foto, ícone de pacote. */
export function ProdutoImagemGrande({ src, alt }: { src: string | null; alt: string }) {
  const [falhou, setFalhou] = useState<string | null>(null)

  return (
    <div className="relative mx-auto flex aspect-square w-full max-w-sm items-center justify-center self-start overflow-hidden rounded-2xl border bg-white @3xl/main:max-w-none">
      {src && falhou !== src ? (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          loading="eager"
          className="object-contain p-4"
          onError={() => setFalhou(src)}
        />
      ) : (
        <Package aria-label="Produto sem foto" className="size-24 text-muted-foreground" />
      )}
    </div>
  )
}
