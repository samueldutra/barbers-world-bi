/**
 * Consulta de preço em tempo real no Bling (server only). Nada vem do ETL: preço, imagem e
 * estoque são lidos na hora da leitura. Ver docs/consulta-preco.md.
 */
import { blingGet } from '@/lib/bling'
import type { DepositoSaldo, ProdutoConsulta, VariacaoConsulta } from '@/types/consulta-preco'

interface ProdutoDetalhe {
  id: number
  nome?: string
  codigo?: string
  gtin?: string
  preco?: number
  formato?: string
  marca?: string
  estoque?: { saldoVirtualTotal?: number }
  midia?: { imagens?: { internas?: { link?: string }[]; externas?: { link?: string }[]; imagensURL?: { link?: string }[] } }
  variacoes?: ProdutoDetalhe[]
  variacao?: { nome?: string; produtoPai?: { id?: number } }
}

interface SaldoProduto {
  produto: { id: number }
  saldoVirtualTotal: number
  depositos?: { id: number; saldoFisico: number; saldoVirtual: number }[]
}

interface Deposito {
  id: number
  descricao: string
  padrao: boolean
  situacao: number
  desconsiderarSaldo: boolean
}

// Depósitos mudam raramente: cache por conta evita uma chamada ao Bling a cada leitura.
const CACHE_DEPOSITOS_MS = 10 * 60 * 1000
const cacheDepositos = new Map<string, { em: number; lista: Deposito[] }>()

async function listarDepositos(conta: string): Promise<Deposito[]> {
  const salvo = cacheDepositos.get(conta)
  if (salvo && Date.now() - salvo.em < CACHE_DEPOSITOS_MS) return salvo.lista
  const lista = await blingGet<Deposito[]>(conta, '/depositos?limite=100')
  cacheDepositos.set(conta, { em: Date.now(), lista })
  return lista
}

/** Um leitor pode mandar UPC-A (12 dígitos) como EAN-13 com zero à esquerda, e vice-versa. */
function variantesGtin(termo: string): string[] {
  if (!/^\d+$/.test(termo)) return [termo]
  if (termo.length === 13 && termo.startsWith('0')) return [termo, termo.slice(1)]
  if (termo.length === 12) return [termo, `0${termo}`]
  return [termo]
}

async function buscarId(conta: string, termo: string): Promise<number | null> {
  const porFiltro = async (filtro: 'gtins[]' | 'codigos[]', valor: string) => {
    const q = new URLSearchParams({ criterio: '2', limite: '1', [filtro]: valor })
    const lista = await blingGet<{ id: number }[]>(conta, `/produtos?${q}`)
    return lista?.[0]?.id ?? null
  }
  const pareceGtin = /^(\d{8}|\d{12,14})$/.test(termo)
  // A ordem só economiza chamadas: tenta primeiro o filtro mais provável e depois o outro.
  const tentativas: ['gtins[]' | 'codigos[]', string][] = pareceGtin
    ? [...variantesGtin(termo).map((v) => ['gtins[]', v] as ['gtins[]', string]), ['codigos[]', termo]]
    : [['codigos[]', termo], ['gtins[]', termo]]
  for (const [filtro, valor] of tentativas) {
    const id = await porFiltro(filtro, valor)
    if (id) return id
  }
  return null
}

function imagemDe(p: ProdutoDetalhe): string | null {
  const imagens = p.midia?.imagens
  return (
    imagens?.internas?.[0]?.link ??
    imagens?.externas?.[0]?.link ??
    imagens?.imagensURL?.[0]?.link ??
    null
  )
}

async function saldos(conta: string, ids: number[]): Promise<SaldoProduto[]> {
  const q = new URLSearchParams()
  ids.forEach((id) => q.append('idsProdutos[]', String(id)))
  return (await blingGet<SaldoProduto[]>(conta, `/estoques/saldos?${q}`)) ?? []
}

/** Busca por código de barras ou SKU. `null` = nenhum produto ativo com esse código. */
export async function consultarProduto(conta: string, termo: string): Promise<ProdutoConsulta | null> {
  const id = await buscarId(conta, termo)
  if (!id) return null

  const produto = await blingGet<ProdutoDetalhe>(conta, `/produtos/${id}`)
  // Produto pai (com variações) não tem estoque próprio: soma o das variações.
  const filhas = produto.formato === 'V' ? (produto.variacoes ?? []) : []
  const ids = filhas.length ? filhas.map((v) => v.id) : [produto.id]

  const [listaSaldos, depositos] = await Promise.all([saldos(conta, ids), listarDepositos(conta)])

  const porDeposito = new Map<number, number>()
  for (const s of listaSaldos) {
    for (const d of s.depositos ?? []) porDeposito.set(d.id, (porDeposito.get(d.id) ?? 0) + d.saldoVirtual)
  }

  const estoque: DepositoSaldo[] = depositos
    // Depósito inativo só aparece se ainda tiver saldo.
    .filter((d) => d.situacao === 1 || (porDeposito.get(d.id) ?? 0) !== 0)
    .map((d) => ({
      id: d.id,
      nome: d.descricao,
      saldo: porDeposito.get(d.id) ?? 0,
      padrao: d.padrao,
      somaNoTotal: !d.desconsiderarSaldo,
    }))
    // Depósitos que entram no total primeiro (o padrão no topo); os demais depois.
    .sort((a, b) => Number(b.somaNoTotal) - Number(a.somaNoTotal) || Number(b.padrao) - Number(a.padrao) || a.nome.localeCompare(b.nome, 'pt-BR'))

  const variacoes: VariacaoConsulta[] = filhas.map((v) => ({
    id: v.id,
    nome: v.variacao?.nome ?? v.nome ?? '',
    codigo: v.codigo?.trim() || null,
    preco: v.preco ?? 0,
    estoque: listaSaldos.find((s) => s.produto.id === v.id)?.saldoVirtualTotal ?? 0,
  }))

  return {
    id: produto.id,
    nome: produto.nome ?? 'Produto sem nome',
    sku: produto.codigo?.trim() || null,
    gtin: produto.gtin?.trim() || null,
    marca: produto.marca?.trim() || null,
    preco: produto.preco ?? 0,
    imagemUrl: imagemDe(produto) ?? filhas.map(imagemDe).find(Boolean) ?? null,
    estoqueTotal: listaSaldos.reduce((soma, s) => soma + s.saldoVirtualTotal, 0),
    depositos: estoque,
    variacoes,
  }
}
