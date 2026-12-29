"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useState } from "react";

import { useD4BootHydrated } from "@/components/crm/d4/d4-boot-ready";
import { finishD4Boot, pageFinishesD4Boot } from "@/lib/d4-boot";

/**
 * Tira a capa da primeira pintura quando o layout assume. Em página que avisa
 * sozinha (`D4_BOOT_PAGES`), só se o usuário navegou antes do aviso.
 */
export function useD4BootExit(): void {
  const pathname = usePathname() ?? "";
  const hydrated = useD4BootHydrated();
  const [first] = useState({ pathname, hydrated });
  // `first.hydrated`: o layout nasceu no navegador (veio do login), sem HTML do servidor para cobrir.
  const done = hydrated && (first.hydrated || pathname !== first.pathname || !pageFinishesD4Boot(pathname));
  useLayoutEffect(() => {
    if (done) finishD4Boot();
  }, [done]);
}
