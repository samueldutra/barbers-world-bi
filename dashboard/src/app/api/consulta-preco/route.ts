import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { autorizarModulo } from '@/lib/api/autorizar-modulo'
import { contaBlingDoTenant, ErroBling } from '@/lib/bling'
import { consultarProduto } from '@/lib/consulta-preco'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

const codigoSchema = z.string().trim().min(1).max(60)

export async function GET(request: NextRequest) {
  const { erro, tenant } = await autorizarModulo('consulta-preco', 'Sem acesso ao módulo de consulta de preço.')
  if (erro) return erro

  const codigo = codigoSchema.safeParse(request.nextUrl.searchParams.get('codigo'))
  if (!codigo.success) return NextResponse.json({ error: 'Código inválido.' }, { status: 400 })

  try {
    const produto = await consultarProduto(contaBlingDoTenant(tenant), codigo.data)
    if (!produto) return NextResponse.json({ error: 'Produto não encontrado.' }, { status: 404 })
    return NextResponse.json({ produto }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('[consulta-preco] Falha na consulta ao Bling:', e)
    const limite = e instanceof ErroBling && e.status === 429
    return NextResponse.json(
      { error: limite ? 'O Bling está ocupado. Leia o código novamente.' : 'Não foi possível consultar o Bling agora.' },
      { status: 502 }
    )
  }
}
