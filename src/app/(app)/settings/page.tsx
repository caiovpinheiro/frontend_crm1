"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { RouteLoading } from "@/components/crm/page-loading";
import { useIsMobile } from "@/hooks/use-media-query";
import { UI_D4_CLASS } from "@/lib/ui-variant";

/**
 * `/settings` — no desktop redireciona para Perfil (página padrão).
 * No mobile permanece como hub: o layout master-detail mostra só a
 * lista da sidebar (`isHub`), para o operador escolher uma seção.
 */
export default function SettingsPageV2() {
  const isMobile = useIsMobile();
  const router = useRouter();

  useEffect(() => {
    if (isMobile) return;
    // Nova interface: no primeiro efeito (hidratação) nem o `useIsMobile` nem o
    // `useUiD4Active` acordaram; lê a classe e a largura direto para o índice do
    // celular não pular para o Perfil. A clássica segue como antes.
    const d4 = document.documentElement.classList.contains(UI_D4_CLASS);
    if (d4 && window.matchMedia("(max-width: 767px)").matches) return;
    router.replace("/settings/profile");
  }, [isMobile, router]);

  if (isMobile) return null;
  return <RouteLoading nested />;
}
