"use client";

import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";
import * as React from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { IconChevronLeft, IconSettings } from "@tabler/icons-react";

import {
  PageChrome,
  PageHeader,
  type PageHeaderBack,
} from "@/components/crm/page-header";
import { useIsMobile } from "@/hooks/use-media-query";
import { readCachedOrgBrand, useOrganization } from "@/hooks/use-organization";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

import { SettingsNavD4, settingsSectionFor } from "./_components/settings-nav-d4";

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
  tabs,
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
  /**
   * Abas da tela (com o próprio `role="tablist"`). Na D4 vão no começo da barra
   * da tela; na clássica, ao lado do título (o mesmo lugar do `setTitleAccessory`).
   */
  tabs?: React.ReactNode;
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
            <SettingsHeaderD4 title={title} back={back} mobileOnly />
          ) : (
          <PageHeader
            back={back}
            icon={icon}
            title={title}
            description={description ?? "Configurações"}
            center={center ?? slotCenter}
            actions={actions ?? slotActions}
            shrinkActions={shrinkActions}
            titleAccessory={tabs ?? slotTitleAccessory}
            titleAccessoryFills={Boolean(tabs ?? slotTitleAccessory)}
          />
          )
        }
        // Nova interface: sem o pr-1, a coluna da seção fica na medida do protótipo (d4-settings.css).
        bodyClassName={
          d4
            ? "gap-3 sm:gap-3.5 [-webkit-overflow-scrolling:touch]"
            : "gap-3 pr-1 sm:gap-3.5 [-webkit-overflow-scrolling:touch]"
        }
      >
        {d4 ? (
          // Escopo da base D4 das Configurações (d4-settings.css): peças comuns
          // (GlassCard, KpiCard, InputGlass…) ganham o visual da D4 só aqui.
          <div data-d4-part="sbody" className="contents">
            <SettingsPillsD4 />
            <SettingsBarD4
              back={back}
              tabs={tabs ?? slotTitleAccessory}
              search={center ?? slotCenter}
              actions={actions ?? slotActions}
            />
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
 * Cabeçalho de Configurações na nova interface (protótipo d4-s1.js `shell`):
 * título "Configurações", a linha "Org · Grupo › Seção" e, à direita, a busca
 * ⌘K. No computador fica no layout, por cima do menu e da seção (`SettingsTopD4`);
 * no celular, na seção, com "Voltar" para o índice. As abas, a busca e as ações
 * da tela vão na barra da tela (`SettingsBarD4`).
 */
function SettingsHeaderD4({
  title,
  back,
  mobileOnly = false,
}: {
  title?: string;
  back?: PageHeaderBack;
  mobileOnly?: boolean;
}) {
  const pathname = usePathname() ?? "";
  const section = settingsSectionFor(pathname);
  const { data: org } = useOrganization();
  const isMobile = useIsMobile();
  if (mobileOnly && !isMobile) return null;
  // O mesmo nome que a NavRail mostra: o da organização ou, enquanto ela carrega, o guardado.
  const orgName = org?.name?.trim() || readCachedOrgBrand(org?.id)?.name?.trim() || "";
  const where = section ? `${section.group} › ${section.label}` : (title ?? "");
  const trail = [orgName, where].filter(Boolean).join(" · ");
  return (
    <D4PageHeader
      as="header"
      className="d4-ph-roomy d4-set-ph"
      // Celular: a linha "Org · Grupo › Seção" embaixo do título, como no protótipo.
      detail={isMobile}
      // Celular: sem a seta para o índice (as pílulas trocam de seção e o voltar do
      // Android/navegador volta no histórico). Só fica a seta para a seção pai.
      back={isMobile && back && back.href !== SETTINGS_HUB_BACK.href ? back : undefined}
      title="Configurações"
      subtitle={trail || undefined}
      primary={isMobile ? undefined : <D4Cmdk />}
    />
  );
}

/** Cabeçalho do layout de Configurações no computador (D4), por cima do menu e da seção. */
export function SettingsTopD4() {
  return <SettingsHeaderD4 />;
}

/** Celular (D4): a fileira de pílulas das seções embaixo do título (protótipo, 412). */
function SettingsPillsD4() {
  const isMobile = useIsMobile();
  return isMobile ? <SettingsNavD4 variant="pills" /> : null;
}

/**
 * Barra da tela de Configurações (D4): abas no começo; busca e ações no fim.
 * Só existe com conteúdo. As telas usam as props `tabs`, `center` e `actions`
 * do `SettingsV2Shell`, ou os slots de `useSettingsHeaderSlots()`
 * (`setTitleAccessory` = abas, `setCenter` = busca, `setActions` = ações).
 */
function SettingsBarD4({
  back,
  tabs,
  search,
  actions,
}: {
  back?: PageHeaderBack;
  tabs?: React.ReactNode;
  search?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const isMobile = useIsMobile();
  const has = (n: React.ReactNode) => n !== null && n !== undefined && n !== false;
  // No computador o menu está à vista: "Voltar" só quando a seção é filha de outra.
  const parent = !isMobile && back && back.href !== SETTINGS_HUB_BACK.href ? back : null;
  if (!parent && !has(tabs) && !has(search) && !has(actions)) return null;
  return (
    <div className="d4-set-bar">
      {parent ? (
        <Link href={parent.href} className="d4-btn" data-variant="icon" aria-label={`Voltar para ${parent.label}`}>
          <IconChevronLeft aria-hidden />
        </Link>
      ) : null}
      {has(tabs) ? <div className="d4-set-bar-tabs">{tabs}</div> : null}
      {has(search) || has(actions) ? (
        <div className="d4-set-bar-end">
          {has(search) ? <div className="d4-set-bar-search">{search}</div> : null}
          {has(actions) ? <div className="d4-set-bar-do">{actions}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
