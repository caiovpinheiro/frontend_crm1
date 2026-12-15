"use client";

import { toast } from "sonner";

import { SwitchGlass } from "@/components/crm/switch-glass";
import { useUiVariant } from "@/hooks/use-ui-variant";

/**
 * Liga/desliga a nova interface (D4) para o próprio usuário. Só aparece em
 * build com `NEXT_PUBLIC_UI_D4_TOGGLE=1` (hoje, só o DEV).
 */
export function UiVariantCard() {
  const { ui, available, setUi, saving, ready } = useUiVariant();
  if (!available) return null;

  const on = ui === "d4";

  function handleChange(next: boolean) {
    setUi(next ? "d4" : "classic").then(
      () =>
        toast.success(next ? "Nova interface ligada" : "Interface atual restaurada"),
      (e: Error) => toast.error(e.message),
    );
  }

  return (
    <section className="min-w-0 space-y-4">
      <div className="flex min-w-0 items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">
            Nova interface
          </h2>
          <p className="mt-0.5 max-w-xl text-sm text-muted-foreground">
            Experimente a nova interface do CRM. Vale em todos os seus aparelhos e
            dá para voltar à interface atual a qualquer momento.
          </p>
        </div>
        <SwitchGlass
          checked={on}
          onChange={handleChange}
          disabled={saving || !ready}
          aria-label="Usar a nova interface"
        />
      </div>
    </section>
  );
}
