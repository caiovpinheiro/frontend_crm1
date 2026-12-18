"use client";

import { IconSparkles } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4SettingsCard } from "@/components/crm/d4";

import { SwitchGlass } from "@/components/crm/switch-glass";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { useUiVariant } from "@/hooks/use-ui-variant";

/**
 * Liga/desliga a nova interface (D4) para o próprio usuário. Só aparece em
 * build com `NEXT_PUBLIC_UI_D4_TOGGLE=1` (hoje, só o DEV).
 */
export function UiVariantCard() {
  const { ui, available, setUi, saving, ready } = useUiVariant();
  const d4 = useUiD4Active();
  if (!available) return null;

  const on = ui === "d4";

  function handleChange(next: boolean) {
    setUi(next ? "d4" : "classic").then(
      () =>
        toast.success(next ? "Nova interface ligada" : "Interface atual restaurada"),
      (e: Error) => toast.error(e.message),
    );
  }

  // Com a D4 aplicada, a chave vira o cartão da nova interface.
  if (d4) {
    return (
      <D4SettingsCard icon={IconSparkles} title="Nova interface">
        <div className="d4-sopt">
          <div className="d4-sopt-t">
            <span className="d4-sopt-title" id="d4-ui-l">Usar a nova interface</span>
            <span className="d4-meta">
              Vale em todos os seus aparelhos e dá para voltar à interface atual a qualquer momento.
            </span>
          </div>
          <div className="d4-sopt-c">
            <button
              type="button"
              role="switch"
              className="d4-sw"
              aria-checked={on}
              aria-labelledby="d4-ui-l"
              disabled={saving || !ready}
              onClick={() => handleChange(!on)}
            />
          </div>
        </div>
      </D4SettingsCard>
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
