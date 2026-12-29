"use client";

import * as React from "react";
import { IconHandStop, IconLock } from "@tabler/icons-react";

import { AppLoading } from "@/components/crm/app-loading";
import { CARD_SURFACE_CLASS } from "@/components/crm/sortable-header";
import { ProactiveSendsPanel } from "@/features/proactive-sends/components/proactive-sends-panel";
import { PROACTIVE_SENDS_PERMISSION } from "@/features/proactive-sends/rules";
import { useMyPermissions } from "@/hooks/use-my-permissions";
import { useUserRole } from "@/hooks/use-user-role";
import { canSeeItem } from "@/lib/nav-visibility";
import { D4State } from "@/components/crm/d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";
import { SETTINGS_HUB_BACK, SettingsV2Shell } from "../_v2-shell";

export default function ProactiveSendsClientPage() {
  return (
    <SettingsV2Shell
      back={SETTINGS_HUB_BACK}
      title="Envios proativos"
      description="Parar e retomar todo envio automático da organização"
      icon={<IconHandStop size={22} />}
    >
      <ProactiveSendsGate />
    </SettingsV2Shell>
  );
}

/** Só quem tem `settings:proactive_sends` vê a tela (a API também exige). */
function ProactiveSendsGate() {
  const { role, isSuperAdmin } = useUserRole();
  const { data: myPerms, isLoading } = useMyPermissions();
  const d4 = useUiD4Active();
  const allowed = canSeeItem(
    { requiredPermission: PROACTIVE_SENDS_PERMISSION },
    { role: role ?? undefined, isSuperAdmin, permissions: myPerms?.permissions ?? [] },
  );
  if (!allowed && isLoading) return <AppLoading variant="inline" className="min-h-0 flex-1" />;
  if (!allowed && d4) {
    return (
      <D4State
        kind="denied"
        title="Sem acesso"
        text="Você não tem permissão para parar ou retomar os envios proativos. Peça a um administrador."
      />
    );
  }
  if (!allowed) {
    return (
      <div role="alert" className={cn(CARD_SURFACE_CLASS, "flex flex-col items-center gap-2 py-12 text-center")}>
        <IconLock size={28} className="text-muted-foreground opacity-50" />
        <p className="max-w-md text-sm text-muted-foreground">
          Você não tem permissão para parar ou retomar os envios proativos. Peça a um administrador.
        </p>
      </div>
    );
  }
  return <ProactiveSendsPanel />;
}
