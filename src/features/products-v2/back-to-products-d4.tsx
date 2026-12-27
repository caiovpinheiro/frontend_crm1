"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { IconChevronLeft } from "@tabler/icons-react";

import { useSettingsHeaderSlots } from "@/app/(app)/settings/_v2-shell";
import { useCan } from "@/hooks/use-my-permissions";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

/**
 * "‹ Produtos" de Catálogos, Cotas e Mensagens na nova interface (o mesmo voltar
 * de Expediente e Departamentos em Usuários). Vai no lugar das abas; na interface
 * clássica não faz nada. Só aparece para quem pode abrir Produtos.
 */
export function BackToProductsD4() {
  const d4 = useUiD4Active();
  const canView = useCan("product:view");
  const slots = useSettingsHeaderSlots();
  const router = useRouter();
  const show = d4 && canView;

  useEffect(() => {
    if (!slots || !show) return;
    slots.setTitleAccessory(
      <button type="button" className="d4-btn" data-variant="ghost" onClick={() => router.push("/settings/products")}>
        <IconChevronLeft aria-hidden />
        Produtos
      </button>,
    );
    return () => slots.setTitleAccessory(null);
  }, [slots, show, router]);

  return null;
}
