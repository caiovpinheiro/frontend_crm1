"use client";

import OldProfilePage from "@/features/legacy-v1/settings/profile";
import { ProfileSidebarCard } from "@/features/sidebar/profile-sidebar-card";
import { UiVariantCard } from "@/features/settings/ui-variant-card";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { SettingsV2Shell } from "../_v2-shell";

/**
 * Página padrão de Settings — sem botão Voltar. Navegação sai pela
 * sidebar de configurações ou pela NavRail.
 */
export default function ProfileV2ClientPage() {
  const d4 = useUiD4Active();
  return (
    <SettingsV2Shell
      title="Perfil"
      description="Dados pessoais e organização da NavRail"
    >
      {d4 ? (
        // Nova interface: uma pilha de cartões, como no protótipo (d4-s1 Perfil).
        <div className="d4-sprof">
          <OldProfilePage />
          <ProfileSidebarCard />
          {/* Âncora antiga do item "Aparência" (hoje em /settings/appearance): links guardados caem no cartão da nova interface. */}
          <div id="aparencia" className="d4-cj-anchor">
            <UiVariantCard />
          </div>
        </div>
      ) : (
        <>
          <OldProfilePage />
          <ProfileSidebarCard />
          <UiVariantCard />
        </>
      )}
    </SettingsV2Shell>
  );
}
