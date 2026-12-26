"use client";

import * as React from "react";
import { IconDots, IconX, type Icon as TablerIcon } from "@tabler/icons-react";

import { D4Layer, anyLayerOpen } from "@/components/crm/d4/d4-layer";
import { D4MenuPopup, type D4MenuItem } from "@/components/crm/d4/d4-menu";
import { D4Tip } from "@/components/crm/d4/d4-tip";

/** Dica D4 da ação (ex.: "Dado pendente"); desligada, a dica fica no span em volta. */
function HintTip({ hint, disabled, children }: { hint?: string; disabled?: boolean; children: React.ReactElement<{ title?: string }> }) {
  return hint ? <D4Tip label={hint} side="top" hold={Boolean(disabled)}>{children}</D4Tip> : children;
}
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";

export interface D4SelectionAction {
  key: string;
  label: string;
  icon?: TablerIcon;
  iconNode?: React.ReactNode;
  /** Ação direta. */
  onSelect?: () => void;
  /** Abre um menu de itens ao clicar. */
  items?: D4MenuItem[];
  /** Abre um painel livre (ex.: escolher etapa) numa camada; `close` fecha e devolve o foco. */
  panel?: (close: () => void) => React.ReactNode;
  disabled?: boolean;
  /** Dica do botão (ex.: "Dado pendente" quando está desligado). */
  hint?: string;
  /** `danger` vai sempre para o fim da lista. */
  tone?: "danger" | "success";
}

export interface D4SelectionBarProps {
  count: number;
  onClear: () => void;
  actions: D4SelectionAction[];
  /** Nome da barra para leitor de tela. */
  label?: string;
  /** Texto do contador: padrão "selecionado(s)". */
  noun?: { one: string; other: string };
  /** "Selecionar todos": só aparece se vier a função e ainda houver o que selecionar. */
  onSelectAll?: () => void;
  selectAllLabel?: string;
  allSelected?: boolean;
  /** Fixa embaixo da janela (padrão), gruda no fim da área que rola, ou fica no fluxo. */
  placement?: "fixed" | "sticky" | "inline";
  /** Com `fixed`: deixa um vão no fluxo para a barra não cobrir a última linha. */
  reserveSpace?: boolean;
  /** Esc limpa a seleção (só sem camada aberta nem campo em foco). Padrão: sim. */
  escapeClears?: boolean;
  /** Quantas ações ficam à vista no celular; as outras vão para o ⋯. */
  phoneInline?: number;
  className?: string;
}

function modalOpen(): boolean {
  return Boolean(document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"]'));
}

function typing(el: EventTarget | null): boolean {
  const n = el as HTMLElement | null;
  if (!n || !n.tagName) return false;
  return n.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName);
}

/**
 * Barra de seleção em massa da nova interface (protótipo `.bulkbar`): "N selecionados",
 * ações (ícone + texto; no celular as que não cabem vão para o ⋯), "Selecionar todos" e
 * Limpar. Perigo por último. Não grava nem busca nada: só chama o que a tela passa.
 *
 * Receita (Contatos / Empresas): `<D4SelectionBar count={ids.size} onClear={clear}
 * onSelectAll={…} allSelected={…} actions={[{ key: "tag", label: "Tags", icon: IconTag, onSelect }, …,
 * { key: "del", label: "Excluir", icon: IconTrash, tone: "danger", onSelect: abrirConfirmacao }]} />`
 * dentro de `useUiD4Active()`; a confirmação de excluir continua sendo da tela.
 */
export function D4SelectionBar({
  count,
  onClear,
  actions,
  label = "Ações em massa",
  noun = { one: "selecionado", other: "selecionados" },
  onSelectAll,
  selectAllLabel = "Selecionar todos",
  allSelected = false,
  placement = "fixed",
  reserveSpace = true,
  escapeClears = true,
  phoneInline = 2,
  className,
}: D4SelectionBarProps) {
  const phone = useMediaQuery("(max-width: 760px)");
  const [open, setOpen] = React.useState<string | null>(null);
  const refs = React.useRef(new Map<string, HTMLButtonElement | null>());
  const moreRef = React.useRef<HTMLButtonElement>(null);
  const active = count > 0;

  const onClearRef = React.useRef(onClear);
  React.useLayoutEffect(() => {
    onClearRef.current = onClear;
  });
  React.useEffect(() => {
    if (!active || !escapeClears) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (anyLayerOpen() || modalOpen() || typing(e.target)) return;
      onClearRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active, escapeClears]);

  if (!active) return null;

  const sorted = [...actions.filter((a) => a.tone !== "danger"), ...actions.filter((a) => a.tone === "danger")];
  const inlineCount = phone ? Math.max(0, phoneInline) : sorted.length;
  // No celular, ações com painel livre não cabem num menu: ficam à vista.
  const overflow = phone ? sorted.slice(inlineCount).filter((a) => !a.panel) : [];
  const visible = sorted.filter((a) => !overflow.includes(a));
  const selectAllInMenu = phone && onSelectAll && !allSelected;
  const overflowItems: D4MenuItem[] = ([
    ...(selectAllInMenu ? [{ label: selectAllLabel, onSelect: onSelectAll }] : []),
    ...overflow.map((a) => ({
    label: a.label,
    icon: a.icon,
    iconNode: a.iconNode,
    disabled: a.disabled,
    description: a.hint,
    tone: a.tone === "danger" ? ("danger" as const) : undefined,
    separated: a.tone === "danger" ? true : undefined,
    ...(a.items ? { children: a.items } : { onSelect: a.onSelect }),
  })),
  ] as D4MenuItem[]);
  const close = () => {
    const k = open;
    setOpen(null);
    if (k) (k === "__more" ? moreRef.current : refs.current.get(k))?.focus();
  };
  const word = count === 1 ? noun.one : noun.other;

  const bar = (
    <div role="toolbar" aria-label={label} className={cn("d4-selbar", className)} data-placement={placement}>
      <span className="d4-selbar-count" role="status">
        {count} {word}
      </span>
      <div className="d4-selbar-acts">
        {visible.map((a) => {
          const Icon = a.icon;
          const hasPop = Boolean(a.items || a.panel);
          return (
            <React.Fragment key={a.key}>
              <HintTip hint={a.hint} disabled={a.disabled}>
              <button
                ref={(el) => {
                  refs.current.set(a.key, el);
                }}
                type="button"
                className="d4-btn d4-selbar-btn"
                data-tone={a.tone}
                disabled={a.disabled}
                aria-haspopup={hasPop ? (a.panel ? "dialog" : "menu") : undefined}
                aria-expanded={hasPop ? open === a.key : undefined}
                aria-label={phone ? a.label : undefined}
                onClick={() => (hasPop ? setOpen(open === a.key ? null : a.key) : a.onSelect?.())}
              >
                {Icon ? <Icon aria-hidden /> : a.iconNode}
                <span>{a.label}</span>
              </button>
              </HintTip>
              {open === a.key && a.items ? (
                <D4MenuPopup
                  anchor={{ current: refs.current.get(a.key) ?? null }}
                  side="top"
                  label={a.label}
                  items={a.items}
                  onClose={(refocus) => {
                    setOpen(null);
                    if (refocus) refs.current.get(a.key)?.focus();
                  }}
                />
              ) : null}
              {open === a.key && a.panel ? (
                <D4Layer
                  open
                  side="top"
                  anchor={{ current: refs.current.get(a.key) ?? null }}
                  role="dialog"
                  aria-label={a.label}
                  className="d4-selbar-panel"
                  onClose={() => close()}
                >
                  {a.panel(close)}
                </D4Layer>
              ) : null}
            </React.Fragment>
          );
        })}
        {overflowItems.length > 0 ? (
          <>
            <button
              ref={moreRef}
              type="button"
              className="d4-btn d4-selbar-btn"
              data-variant="icon"
              aria-haspopup="menu"
              aria-expanded={open === "__more"}
              aria-label="Mais ações"
              onClick={() => setOpen(open === "__more" ? null : "__more")}
            >
              <IconDots aria-hidden />
            </button>
            {open === "__more" ? (
              <D4MenuPopup
                anchor={moreRef}
                side="top"
                align="end"
                label="Mais ações"
                items={overflowItems}
                onClose={(refocus) => {
                  setOpen(null);
                  if (refocus) moreRef.current?.focus();
                }}
              />
            ) : null}
          </>
        ) : null}
      </div>
      {onSelectAll && !allSelected && !phone ? (
        <button type="button" className="d4-btn d4-selbar-all" onClick={onSelectAll}>
          <span>{selectAllLabel}</span>
        </button>
      ) : null}
      <button type="button" className="d4-btn d4-selbar-x" data-variant="icon" aria-label="Limpar seleção" onClick={onClear}>
        <IconX aria-hidden />
      </button>
    </div>
  );

  return (
    <>
      {placement === "fixed" && reserveSpace ? <div className="d4-selbar-gap" aria-hidden /> : null}
      {bar}
    </>
  );
}
