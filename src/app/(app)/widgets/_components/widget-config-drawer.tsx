"use client";

/**
 * Drawer de configuração do widget — porta de entrada única a partir do
 * card na Central (`/widgets`). Faz lookup no `WIDGET_CONFIG_REGISTRY` e
 * renderiza o painel de config do widget dentro de um FormDialog.
 *
 * O componente do painel é lazy (dynamic import no registry), então o
 * bundle da Central não cresce com configs pesadas.
 */

import { FormDialog } from "@/components/ui/form-dialog";
import { getWidgetConfig } from "@/features/widgets/config-registry";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

interface WidgetConfigDrawerProps {
  slug: string | null;
  onClose: () => void;
}

export function WidgetConfigDrawer({ slug, onClose }: WidgetConfigDrawerProps) {
  const entry = slug ? getWidgetConfig(slug) : null;
  const open = !!slug && !!entry;
  const Component = entry?.Component;
  const d4 = useUiD4Active();

  if (entry?.standalone && Component) {
    return open ? <Component onClose={onClose} /> : null;
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={entry?.title ?? ""}
      description={entry?.description}
      // D4: ícone no quadrado azul, como em Telefonia IP (protótipo `.ic-box` no cabeçalho da janela).
      icon={d4 && entry?.icon ? <span className="d4-scard-ic" aria-hidden="true">{entry.icon}</span> : entry?.icon}
      size={entry?.size ?? "lg"}
    >
      {Component ? <Component /> : null}
    </FormDialog>
  );
}
