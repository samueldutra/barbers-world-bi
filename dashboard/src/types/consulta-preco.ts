export interface DepositoSaldo {
  id: number
  nome: string
  saldo: number
  padrao: boolean
  /** false = o Bling desconsidera este depósito no estoque total. */
  somaNoTotal: boolean
}

export interface VariacaoConsulta {
  id: number
  nome: string
  codigo: string | null
  preco: number
  estoque: number
}

export interface ProdutoConsulta {
  id: number
  nome: string
  sku: string | null
  gtin: string | null
  marca: string | null
  preco: number
  imagemUrl: string | null
  estoqueTotal: number
  depositos: DepositoSaldo[]
  variacoes: VariacaoConsulta[]
}
