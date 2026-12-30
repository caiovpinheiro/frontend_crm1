"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { IconPalette } from "@tabler/icons-react";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { SETTINGS_HUB_BACK, SettingsV2Shell } from "../_v2-shell";
import { AppearanceD4 } from "./appearance-d4";

const isD4Dom = () => typeof document !== "undefined" && document.documentElement.classList.contains("ui-d4");

/** Aparência (nova interface, protótipo #/settings/aparencia). A clássica não tem esta tela: vai para o Perfil. */
export default function AppearanceClientPage() {
  const d4 = useUiD4Active();
  const router = useRouter();
  React.useEffect(() => {
    if (!d4 && !isD4Dom()) router.replace("/settings/profile");
  }, [d4, router]);
  // Fora da nova interface não desenha nada: a moldura "Aparência" não pisca antes de ir para o Perfil.
  if (!d4) return null;
  return (
    <SettingsV2Shell back={SETTINGS_HUB_BACK} title="Aparência" icon={<IconPalette size={22} />}>
      <AppearanceD4 />
    </SettingsV2Shell>
  );
}
