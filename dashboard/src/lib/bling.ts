import { getAdminClient } from '@/lib/supabase/admin'

/**
 * Acesso à API do Bling (v3) pelo servidor do Next — só usar em rotas de API.
 *
 * O token OAuth é o MESMO do ETL (tabela public.bling_oauth, 1 linha por conta = 1 por tenant). O Bling
 * rotaciona o refresh_token a cada renovação, então dois processos renovando ao mesmo tempo
 * invalidam um ao outro. Proteção aqui: a regravação só acontece se o refresh_token no banco
 * ainda for o que usamos (update condicional); se outro processo (o ETL de hora em hora)
 * renovou antes, a nossa renovação falha no Bling ou não grava — em ambos os casos relemos
 * a linha e usamos o token que o outro gravou.
 */

const BLING_API_URL = 'https://api.bling.com.br/Api/v3'
const BLING_TOKEN_URL = 'https://bling.com.br/Api/v3/oauth/token'
const MARGEM_EXPIRACAO_MS = 5 * 60 * 1000

interface LinhaOAuth {
  access_token: string
  refresh_token: string
  expires_at: string
}

/** Linha de public.bling_oauth do tenant (cada cliente tem a sua conta Bling). */
export function contaBlingDoTenant(tenant: { slug: string; conta_bling: string | null }): string {
  return tenant.conta_bling || tenant.slug
}

/** A conta do Bling não está conectada (sem token, ou o Bling recusa a renovação). `motivo` é
 * o texto do próprio Bling, sem dados sensíveis, para mostrar a quem opera a tela. */
export class ErroConexaoBling extends Error {
  constructor(message: string, public motivo: string) {
    super(message)
  }
}

async function lerTokens(conta: string): Promise<LinhaOAuth> {
  const { data, error } = await getAdminClient()
    .from('bling_oauth')
    .select('access_token, refresh_token, expires_at')
    .eq('conta', conta)
    .single()
  if (error || !data) {
    throw new ErroConexaoBling(
      `Token do Bling não encontrado para a conta '${conta}' (public.bling_oauth).`,
      'conta ainda não autorizada'
    )
  }
  return data as LinhaOAuth
}

function tokenValido(linha: LinhaOAuth): boolean {
  return new Date(linha.expires_at).getTime() - Date.now() > MARGEM_EXPIRACAO_MS
}

/** App do Bling da conta: o próprio do cliente (public.bling_apps) ou, sem linha, o global do ambiente. */
async function credenciaisApp(conta: string): Promise<{ clientId: string; clientSecret: string }> {
  const { data } = await getAdminClient()
    .from('bling_apps')
    .select('client_id, client_secret')
    .eq('conta', conta)
    .maybeSingle()
  const clientId = data?.client_id || process.env.BLING_CLIENT_ID
  const clientSecret = data?.client_secret || process.env.BLING_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    throw new Error(`App do Bling não configurado para a conta '${conta}' (public.bling_apps ou BLING_CLIENT_ID/SECRET).`)
  }
  return { clientId, clientSecret }
}

async function renovarToken(conta: string, atual: LinhaOAuth): Promise<string> {
  const { clientId, clientSecret } = await credenciaisApp(conta)

  const resp = await fetch(BLING_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: atual.refresh_token }),
    cache: 'no-store',
  })

  if (!resp.ok) {
    // Provável corrida com o ETL: ele renovou antes e o nosso refresh_token já não vale.
    const relida = await lerTokens(conta)
    if (relida.refresh_token !== atual.refresh_token && tokenValido(relida)) return relida.access_token
    const corpo = (await resp.json().catch(() => null)) as { error?: { message?: string } } | null
    const motivo = corpo?.error?.message || `erro ${resp.status}`
    throw new ErroConexaoBling(`Falha ao renovar o token do Bling (${resp.status}): ${motivo}`, motivo)
  }

  const tokens = (await resp.json()) as { access_token: string; refresh_token: string; expires_in: number }
  const { data: gravadas, error } = await getAdminClient()
    .from('bling_oauth')
    .update({
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('conta', conta)
    .eq('refresh_token', atual.refresh_token)
    .select('conta')

  if (error) {
    // O Bling já invalidou o refresh_token antigo — se não gravarmos o novo, a cadeia quebra
    // e o ETL para de autenticar. Loga o suficiente pra investigar, sem expor o token.
    console.error('[bling] Token renovado mas não foi possível gravar em bling_oauth:', error)
    throw new Error('Token do Bling renovado mas não gravado — verifique public.bling_oauth.')
  }
  if (!gravadas || gravadas.length === 0) {
    // Outro processo gravou entre a leitura e agora; o token dele é tão válido quanto o nosso.
    return (await lerTokens(conta)).access_token
  }
  return tokens.access_token
}

async function obterAccessToken(conta: string, forcarRenovacao = false): Promise<string> {
  const linha = await lerTokens(conta)
  if (!forcarRenovacao && tokenValido(linha)) return linha.access_token
  return renovarToken(conta, linha)
}

export class ErroBling extends Error {
  constructor(message: string, public status: number) {
    super(message)
  }
}

function mensagemErroBling(corpo: unknown, status: number): string {
  const erro = (corpo as { error?: { message?: string; description?: string; fields?: { msg?: string }[] } })?.error
  const campos = erro?.fields?.map((f) => f.msg).filter(Boolean).join('; ')
  return campos || erro?.description || erro?.message || `Erro ${status} no Bling.`
}

/** Chamada autenticada; renova o token uma vez em caso de 401 e espera/retenta em 429. */
async function blingFetch(conta: string, path: string, init: RequestInit): Promise<Response> {
  let token = await obterAccessToken(conta)
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const resp = await fetch(`${BLING_API_URL}${path}`, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}`, Accept: 'application/json' },
      cache: 'no-store',
    })
    if (resp.status === 401 && tentativa === 0) {
      token = await obterAccessToken(conta, true)
      continue
    }
    if (resp.status === 429) {
      // Limite de 3 req/s compartilhado com o ETL — espera e tenta de novo.
      await new Promise((r) => setTimeout(r, 1000 * (tentativa + 1)))
      continue
    }
    return resp
  }
  throw new ErroBling('Bling recusou por limite de requisições; tente novamente em instantes.', 429)
}

/** Altera só o preço de venda do produto (PATCH parcial — os demais campos ficam intactos). */
export async function alterarPrecoProduto(conta: string, idProduto: number, preco: number): Promise<void> {
  const resp = await blingFetch(conta, `/produtos/${idProduto}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preco }),
  })
  if (!resp.ok) {
    const corpo = await resp.json().catch(() => null)
    throw new ErroBling(mensagemErroBling(corpo, resp.status), resp.status)
  }
}

export interface ProdutoBling {
  id: number
  nome: string | null
  codigo: string | null
}

/** Lê o produto no Bling (só os campos que usamos). */
export async function buscarProduto(conta: string, idProduto: number): Promise<ProdutoBling> {
  const resp = await blingFetch(conta, `/produtos/${idProduto}`, { method: 'GET' })
  const corpo = await resp.json().catch(() => null)
  if (!resp.ok) throw new ErroBling(mensagemErroBling(corpo, resp.status), resp.status)
  const d = (corpo as { data?: { id?: number; nome?: string; codigo?: string } })?.data
  if (!d?.id) throw new ErroBling('Resposta inesperada do Bling ao ler o produto.', 502)
  return { id: Number(d.id), nome: d.nome ?? null, codigo: d.codigo?.trim() ? d.codigo.trim() : null }
}

/** Altera só o código (SKU) do produto (PATCH parcial). O chamador deve conferir com buscarProduto depois:
 * o Bling pode aceitar a chamada e ignorar o campo. */
export async function alterarCodigoProduto(conta: string, idProduto: number, codigo: string): Promise<void> {
  const resp = await blingFetch(conta, `/produtos/${idProduto}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ codigo }),
  })
  if (!resp.ok) {
    const corpo = await resp.json().catch(() => null)
    throw new ErroBling(mensagemErroBling(corpo, resp.status), resp.status)
  }
}

/** GET genérico (renova token e respeita o limite de requisições). Devolve o campo `data`. */
export async function blingGet<T>(conta: string, path: string): Promise<T> {
  const resp = await blingFetch(conta, path, { method: 'GET' })
  const corpo = await resp.json().catch(() => null)
  if (!resp.ok) throw new ErroBling(mensagemErroBling(corpo, resp.status), resp.status)
  return (corpo as { data: T }).data
}
