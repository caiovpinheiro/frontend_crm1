import { useDistributionAccess } from "@/features/distribution/access";
import { useMyPermissions } from "@/hooks/use-my-permissions";
import { useUserRole } from "@/hooks/use-user-role";
import { canSeeItem } from "@/lib/nav-visibility";
import { SETTINGS_NAV } from "@/lib/settings-nav";

const TEAM = SETTINGS_NAV.flatMap((g) => g.items).find((i) => i.id === "team");

export const TEAM_DEPARTMENTS_HREF = "/settings/team?tab=departamentos";

/**
 * Pode abrir Configurações › Equipe › Departamentos: vê "Equipe" no menu de
 * Configurações (mesma regra do menu) e é administrador ou gestor, que é a
 * condição da aba Departamentos naquela tela.
 */
export function useCanOpenTeamDepartments(): boolean {
  const { canManage } = useDistributionAccess();
  const { role, isSuperAdmin } = useUserRole();
  const { data } = useMyPermissions();
  return canManage && !!TEAM && canSeeItem(TEAM, { role: role ?? undefined, isSuperAdmin, permissions: data?.permissions ?? [] });
}
