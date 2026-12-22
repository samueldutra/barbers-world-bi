/** Módulos do BI que podem ser liberados por usuário (tela de Usuários).
 * "Usuários" em si não é um módulo liberável — é exclusivo de super admin. */

export interface SystemModule {
  id: string
  label: string
  url: string
  /** Outras rotas protegidas pelo mesmo módulo (ex.: telas irmãs no submenu). */
  urlsExtras?: string[]
}

export const SYSTEM_MODULES: SystemModule[] = [
  { id: 'dashboard', label: 'Dashboard', url: '/dashboard' },
  { id: 'relatorio-produtos', label: 'Produtos (relatório de vendas e gestão)', url: '/relatorio-produtos', urlsExtras: ['/gestao-produtos'] },
  { id: 'relatorio-clientes', label: 'Relatório de Vendas por Cliente', url: '/relatorio-clientes' },
  { id: 'conferencia-precos', label: 'Conferência de Preços', url: '/conferencia-precos' },
  { id: 'vinculo-sku', label: 'Vínculo de SKU', url: '/vinculo-sku' },
  { id: 'marca-categoria', label: 'Conferência de Marca e Categoria', url: '/marca-categoria' },
  { id: 'canais-venda', label: 'Canais de Venda', url: '/canais-venda' },
  { id: 'prospeccao', label: 'Prospecção de Leads', url: '/prospeccao' },
  { id: 'consulta-preco', label: 'Consulta de Preço', url: '/consulta-preco' },
]

export const MODULE_IDS: string[] = SYSTEM_MODULES.map((m) => m.id)

export function isValidModule(id: string): boolean {
  return MODULE_IDS.includes(id)
}

export function moduleLabel(id: string): string {
  return SYSTEM_MODULES.find((m) => m.id === id)?.label ?? id
}

/** Módulo pro caminho atual (prefixo mais específico primeiro), ou null se não mapeado
 * (rota fora da lista de módulos liberáveis — ex.: /usuarios, sempre exclusiva de super admin). */
export function moduleForPath(pathname: string): SystemModule | null {
  const casa = (url: string) => pathname === url || pathname.startsWith(`${url}/`)
  return (
    SYSTEM_MODULES.map((m) => ({ m, url: [m.url, ...(m.urlsExtras ?? [])].filter(casa).sort((a, b) => b.length - a.length)[0] }))
      .filter((x): x is { m: SystemModule; url: string } => !!x.url)
      .sort((a, b) => b.url.length - a.url.length)[0]?.m ?? null
  )
}
