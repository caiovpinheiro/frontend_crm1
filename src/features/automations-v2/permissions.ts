/**
 * Ações de escrita de Automações na nova interface (D4), espelhando as chaves
 * que o servidor confere em cada rota (`requirePermission` no backend):
 * criar/importar = `automation:create`, salvar/renomear/pausar/ativar =
 * `automation:edit`, excluir = `automation:delete`.
 *
 * `ready` é falso enquanto as permissões carregam — nesse meio tempo nenhum
 * botão de escrita aparece, para não mostrar controle que depois some. ADMIN,
 * MANAGER e super admin não dependem do carregamento (o papel vem da sessão).
 */
export interface AutomationActions {
  ready: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

function has(permissions: string[], key: string): boolean {
  return (
    permissions.includes(key) ||
    permissions.includes("*") ||
    permissions.includes("automation:*")
  );
}

export function automationActions(
  permissions: string[] | undefined,
  isManagerUp: boolean,
  fetched: boolean,
): AutomationActions {
  if (isManagerUp) return { ready: true, create: true, edit: true, delete: true };
  if (!fetched || !permissions) return { ready: false, create: false, edit: false, delete: false };
  return {
    ready: true,
    create: has(permissions, "automation:create"),
    edit: has(permissions, "automation:edit"),
    delete: has(permissions, "automation:delete"),
  };
}
