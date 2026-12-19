"use client";

import * as React from "react";
import { IconLayoutSidebar, IconLoader2 as Loader2, IconRotate } from "@tabler/icons-react";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4SettingsCard } from "@/components/crm/d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { formDialogPrimaryClass } from "@/components/ui/form-dialog";
import {
  useResetSidebarPreferences,
  useSaveSidebarPreferences,
  useSidebarPreferences,
} from "@/features/sidebar/hooks";
import {
  SidebarItemsEditor,
  toPersistItems,
  toPersonalEditorItems,
  type SidebarEditorItem,
} from "@/features/sidebar/sidebar-customization";
import { hasOwnSidebarOrder, sortByRailOrder } from "@/lib/nav-rail-structure";

function itemsEqual(a: SidebarEditorItem[], b: SidebarEditorItem[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((it, idx) => it.key === b[idx]?.key && it.enabled === b[idx]?.enabled);
}

export function ProfileSidebarCard() {
  const { data: prefs, isLoading, isError } = useSidebarPreferences();
  const save = useSaveSidebarPreferences();
  const reset = useResetSidebarPreferences();
  const d4 = useUiD4Active();
  const [items, setItems] = React.useState<SidebarEditorItem[]>([]);
  // Na nova interface, quem nunca mexeu vê aqui a mesma ordem da barra.
  const baseline = React.useMemo(() => {
    const own = toPersonalEditorItems(prefs);
    return d4 && !hasOwnSidebarOrder(prefs?.sidebar?.items, prefs?.availableKeys) ? sortByRailOrder(own) : own;
  }, [prefs, d4]);
  const baselineKey = React.useMemo(() => JSON.stringify(baseline), [baseline]);

  React.useEffect(() => {
    setItems(JSON.parse(baselineKey) as SidebarEditorItem[]);
  }, [baselineKey]);

  const dirty = items.length > 0 && !itemsEqual(items, baseline);
  const busy = save.isPending || reset.isPending;

  function handleSave() {
    save.mutate(toPersistItems(items), {
      onSuccess: () => toast.success("Menu da barra lateral atualizado"),
      onError: (e: Error) => toast.error(e.message),
    });
  }

  function handleReset() {
    reset.mutate(undefined, {
      onSuccess: () => toast.success("Menu restaurado para o padrão do seu papel"),
      onError: (e: Error) => toast.error(e.message),
    });
  }

  if (d4) {
    return (
      <D4SettingsCard
        icon={IconLayoutSidebar}
        title="Menu lateral"
        meta="O que aparece na barra lateral. A ordem vale dentro de cada grupo. Campanhas, Agentes de IA e o que o papel desligou não entram nesta lista."
      >
        {isLoading ? (
          <div className="flex justify-center py-6" role="status" aria-label="Carregando o menu">
            <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden />
          </div>
        ) : isError ? (
          <p className="d4-meta">Não foi possível carregar os atalhos do menu.</p>
        ) : (
          <>
            <SidebarItemsEditor items={items} onChange={setItems} disabled={busy} d4 />
            <div className="d4-sacts">
              <button type="button" className="d4-btn" data-variant="ghost" disabled={busy} onClick={handleReset}>
                {reset.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <IconRotate aria-hidden />}
                <span>Restaurar padrão</span>
              </button>
              <button
                type="button"
                className="d4-btn d4-btn-primary"
                disabled={!dirty || busy}
                onClick={handleSave}
              >
                {save.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
                <span>Salvar menu</span>
              </button>
            </div>
          </>
        )}
      </D4SettingsCard>
    );
  }

  return (
    <section className="min-w-0 space-y-4">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-foreground">Menu lateral</h2>
        <p className="mt-0.5 max-w-xl text-sm text-muted-foreground">
          Organize a ordem e quais ícones aparecem na NavRail. O que o
          papel desligou não entra nesta lista e não volta para o menu.
        </p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden />
        </div>
      ) : isError ? (
        <p className="text-sm text-muted-foreground">
          Não foi possível carregar os atalhos do menu.
        </p>
      ) : (
        <div>
          <SidebarItemsEditor
            items={items}
            onChange={setItems}
            disabled={busy}
            onReset={handleReset}
          />
          <div className="mt-4 flex justify-end">
            <ButtonGlass
              type="button"
              variant="primary"
              disabled={!dirty || busy}
              onClick={handleSave}
              className={formDialogPrimaryClass}
            >
              {save.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : null}
              Salvar menu
            </ButtonGlass>
          </div>
        </div>
      )}
    </section>
  );
}
