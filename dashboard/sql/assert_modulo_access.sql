-- Checagem de MÓDULO no banco (além do tenant).
--
-- O proxy só confere o módulo nas páginas; as RPCs são chamadas direto pelo navegador com a
-- chave anon + sessão. Sem esta checagem, um usuário do cliente sem o módulo (ex.: Dashboard)
-- ainda consegue ler os dados chamando a RPC na mão.
--
-- Regra (a mesma do proxy, src/lib/supabase/middleware.ts):
--   * tenant válido e acessível (assert_tenant_access);
--   * service_role / postgres passam (ETL, rotas de API com o cliente admin);
--   * super admin passa;
--   * demais: precisa da linha (user_id, tenant_id, module) em public.user_authorized_modules.
--
-- Aplicar ANTES dos arquivos de RPC que passam a chamá-la (rpc_dashboard_vendas.sql,
-- rpc_dashboard_produtos.sql, rpc_vendas_por_hora.sql). Idempotente.

CREATE OR REPLACE FUNCTION public.assert_modulo_access(p_schema TEXT, p_modulo TEXT)
RETURNS VOID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
BEGIN
    PERFORM public.assert_tenant_access(p_schema);

    -- Sem usuário: assert_tenant_access só deixa passar service_role/postgres.
    IF v_uid IS NULL THEN
        RETURN;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.user_profiles up
        WHERE up.id = v_uid AND up.is_active AND up.is_superadmin
    ) THEN
        RETURN;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.user_authorized_modules uam
        JOIN public.tenants t ON t.id = uam.tenant_id
        WHERE uam.user_id = v_uid
          AND uam.module = p_modulo
          AND t.schema_name = p_schema
          AND t.ativo
    ) THEN
        RETURN;
    END IF;

    RAISE EXCEPTION 'Acesso negado ao módulo %', p_modulo USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.assert_modulo_access(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assert_modulo_access(TEXT, TEXT) TO authenticated, service_role;
