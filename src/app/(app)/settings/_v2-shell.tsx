"use client";

import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4Hint } from "@/components/crm/d4/d4-hint";
import * as React from "react";
import { usePathname } from "next/navigation";
import { IconSettings } from "@tabler/icons-react";

import {
  PageChrome,
  PageHeader,
  type PageHeaderBack,
} from "@/components/crm/page-header";
import { useIsMobile } from "@/hooks/use-media-query";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

import { settingsGroupLabelFor } from "./_components/settings-nav-d4";

/**
 * Voltar ao hub `/settings`. No desktop o hub redireciona para Perfil;
 * no mobile permanece a lista do menu.
 */
export const SETTINGS_HUB_BACK: PageHeaderBack = {
  href: "/settings",
  label: "Configurações",
};

/**
 * Slots de header preenchidos por uma sub-página filha.
 *
 * Permite que o conteúdo (children) injete controles (ex.: barra de abas,
 * botão de ação) na MESMA linha do `PageHeader` — padrão Pipeline — sem
 * elevar estado/queries para fora do componente. Quando não há provider
 * (ex.: rota `/old` standalone), o hook devolve `null` e o filho renderiza
 * os controles inline.
 */
type SettingsHeaderSlotSetters = {
  setCenter: (node: React.ReactNode) => void;
  setActions: (node: React.ReactNode) => void;
  setTitleAccessory: (node: React.ReactNode) => void;
};

const SettingsHeaderSlotsContext =
  React.createContext<SettingsHeaderSlotSetters | null>(null);

export function useSettingsHeaderSlots(): SettingsHeaderSlotSetters | null {
  return React.useContext(SettingsHeaderSlotsContext);
}

/**
 * Shell glass que envolve sub-páginas de settings.
 *
 * A partir do layout master-detail (`settings/layout.tsx`), o NavRailV2 e
 * a sidebar são providos pelo próprio layout — este shell fica com o
 * PageHeader + a área rolável do painel direito. Preserva o Provider dos
 * slots de header para as sub-páginas continuarem injetando controles.
 *
 * Sub-páginas de `/settings/*` (exceto Perfil) podem passar
 * `back={SETTINGS_HUB_BACK}` para o hub. Perfil é a página padrão e
 * não exibe Voltar — saída pela sidebar ou NavRail.
 */
export function SettingsV2Shell({
  title,
  description,
  children,
  icon = <IconSettings size={22} />,
  back,
  center,
  actions,
  shrinkActions = false,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  /** Ícone do cabeçalho. Default: engrenagem (configurações). */
  icon?: React.ReactNode;
  /** Voltar ao hub ou seção pai (opcional). */
  back?: PageHeaderBack;
  /** Busca opcional, renderizada à direita no PageHeader (slot `center`). */
  center?: React.ReactNode;
  /** Controles/ações opcionais, renderizados à direita do PageHeader. */
  actions?: React.ReactNode;
  /** Ações no tamanho do conteúdo; a busca ocupa o resto da linha. */
  shrinkActions?: boolean;
}) {
  const [slotCenter, setSlotCenter] = React.useState<React.ReactNode>(null);
  const [slotActions, setSlotActions] = React.useState<React.ReactNode>(null);
  const [slotTitleAccessory, setSlotTitleAccessory] = React.useState<React.ReactNode>(null);

  const slotSetters = React.useMemo<SettingsHeaderSlotSetters>(
    () => ({
      setCenter: setSlotCenter,
      setActions: setSlotActions,
      setTitleAccessory: setSlotTitleAccessory,
    }),
    [],
  );

  const d4 = useUiD4Active();

  return (
    <SettingsHeaderSlotsContext.Provider value={slotSetters}>
      <PageChrome
        header={
          d4 ? (
            <SettingsHeaderD4
              title={title}
              back={back}
              center={center ?? slotCenter}
              actions={actions ?? slotActions}
              titleAccessory={slotTitleAccessory}
            />
          ) : (
          <PageHeader
            back={back}
            icon={icon}
            title={title}
            description={description ?? "Configurações"}
            center={center ?? slotCenter}
            actions={actions ?? slotActions}
            shrinkActions={shrinkActions}
            titleAccessory={slotTitleAccessory}
            titleAccessoryFills={Boolean(slotTitleAccessory)}
          />
          )
        }
        bodyClassName="gap-3 pr-1 sm:gap-3.5 [-webkit-overflow-scrolling:touch]"
      >
        {d4 ? (
          // Escopo da base D4 das Configurações (d4-settings.css): peças comuns
          // (GlassCard, KpiCard, InputGlass…) ganham o visual da D4 só aqui.
          <div data-d4-part="sbody" className="contents">
            {children}
          </div>
        ) : (
          children
        )}
      </PageChrome>
    </SettingsHeaderSlotsContext.Provider>
  );
}

/**
 * Cabeçalho da seção na nova interface (protótipo `.page-head` de
 * Configurações): título, a trilha "Configurações › Grupo" e, à direita,
 * a busca e as ações que a seção publica. "Voltar" quando a seção é filha.
 */
function SettingsHeaderD4({
  title,
  back,
  center,
  actions,
  titleAccessory,
}: {
  title: string;
  back?: PageHeaderBack;
  center?: React.ReactNode;
  actions?: React.ReactNode;
  titleAccessory?: React.ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const group = settingsGroupLabelFor(pathname);
  const isMobile = useIsMobile();
  // No computador o menu está sempre à vista: "Voltar" só para a seção pai. No
  // celular o menu é o índice (/settings), então toda seção volta para ele.
  const shownBack = isMobile
    ? (back ?? SETTINGS_HUB_BACK)
    : back && back.href !== SETTINGS_HUB_BACK.href
      ? back
      : undefined;
  return (
    <D4PageHeader
      className="d4-ph-roomy"
      back={shownBack}
      title={title}
      subtitle={<D4Hint text={`Configurações${group ? ` › ${group}` : ""}`} />}
      tabs={titleAccessory}
      center={center}
      primary={actions}
    />
  );
}
