"use client";

import type { ReactNode } from "react";

import { D4Toaster } from "@/components/crm/d4/d4-toaster";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

/**
 * Qual Toaster fica montado: o da D4 (na frente de janela e painel) ou o clássico, que vem
 * como `children` exatamente como estava no layout (mesmo HTML, lugar e estilo). Só um de cada vez.
 */
export function ToasterSwitch({ children }: { children: ReactNode }) {
  return useUiD4Active() ? <D4Toaster /> : <>{children}</>;
}
