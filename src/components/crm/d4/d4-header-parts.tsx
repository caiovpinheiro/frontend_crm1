"use client";

import * as React from "react";
import { IconChevronDown, IconFilter, type Icon as TablerIcon } from "@tabler/icons-react";

import { D4MenuPopup } from "@/components/crm/d4/d4-menu";
import { cn } from "@/lib/utils";

export interface D4SectionTab {
  id: string;
  label: string;
  icon?: TablerIcon;
  count?: React.ReactNode;
}

/**
 * Abas de seção da página (Relatórios, Analytics, Distribuição, Logs): faixa sublinhada, sempre no lugar
 * `standard.tabs` do cabeçalho. Setas, Home e End trocam de aba e levam o foco junto.
 */
export function D4SectionTabs({
  tabs,
  value,
  onChange,
  label,
  idPrefix,
  panelId,
  className,
}: {
  tabs: readonly D4SectionTab[];
  value: string;
  onChange: (id: string) => void;
  /** Nome da lista de abas para leitor de tela. */
  label: string;
  /** O `id` de cada aba é este prefixo mais o id dela (para o `aria-labelledby` do painel). */
  idPrefix?: string;
  /** `id` do painel da aba; sem painel na tela, não devolva nada. */
  panelId?: (id: string) => string | undefined;
  className?: string;
}) {
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.id === value);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const at = (to + tabs.length) % tabs.length;
    onChange(tabs[at]!.id);
    e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[at]?.focus();
  };
  return (
    <div className={cn("d4-stabs", className)} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={idPrefix ? `${idPrefix}${t.id}` : undefined}
            className="d4-stab"
            data-tab={t.id}
            aria-selected={on}
            aria-controls={panelId?.(t.id)}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.id)}
          >
            {t.icon ? <t.icon aria-hidden /> : null}
            {t.label}
            {t.count !== undefined && t.count !== null ? <span className="d4-count">{t.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export interface D4HeaderChip<T extends string> {
  id: T;
  label: string;
  icon?: TablerIcon;
  count?: number;
  /** Lido no lugar do número sozinho (ex.: "3 não lidos"). */
  countLabel?: string;
  /** Cor do ícone pelo tipo (`data-tc`, ex.: tipos de tarefa). */
  tone?: string;
  /** Filtro que a API ainda não tem: no menu fica desligado, com o selo e esta explicação. */
  pending?: string;
}

/**
 * Atalhos de escolha única do cabeçalho padrão (`standard.shortcuts`): pílulas lado a lado e, quando não cabem,
 * um botão só com o nome da escolha e a mesma lista em menu (quem decide é o `fitD4Header`). O primeiro é o "sem filtro".
 */
export function D4HeaderChips<T extends string>({
  label,
  options,
  value,
  onChange,
  tourId,
  pills,
}: {
  /** Nome do grupo para leitor de tela. */
  label: string;
  options: readonly D4HeaderChip<T>[];
  /** Sem opção correspondente, nenhuma fica marcada. */
  value: T | null;
  onChange: (id: T) => void;
  /** Alvo do passeio guiado (`data-tour`). */
  tourId?: string;
  /** Pílulas já montadas (`D4SegmentChips`), no lugar das daqui. */
  pills?: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLButtonElement>(null);
  const current = options.find((o) => o.id === value);
  const Icon = current?.icon ?? IconFilter;
  const n = (v: number) => v.toLocaleString("pt-BR");
  return (
    <div className="d4-hchips" data-tour={tourId}>
      {pills ?? (
        <div className="d4-ph-group" role="group" aria-label={label}>
          {options.map((o) => (
            <button key={o.id} type="button" className="d4-tchip" data-tc={o.tone} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
              {o.icon ? <o.icon aria-hidden /> : null}
              {o.label}
              {o.count === undefined ? null : (
                <>
                  {" "}
                  <span className="d4-ag-n" aria-label={o.countLabel}>{n(o.count)}</span>
                </>
              )}
            </button>
          ))}
        </div>
      )}
      <button
        ref={ref}
        type="button"
        className="d4-btn d4-fbtn d4-hchips-m"
        data-on={current && current !== options[0] ? "true" : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={current ? `${label}: ${current.label}` : label}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon aria-hidden />
        <span>{current?.label ?? label}</span>
        <IconChevronDown aria-hidden />
      </button>
      {open ? (
        <D4MenuPopup
          anchor={ref}
          label={label}
          items={options.map((o) => ({
            label: o.count === undefined ? o.label : `${o.label} (${n(o.count)})`,
            icon: o.icon,
            checked: o.id === value,
            radio: true,
            disabled: Boolean(o.pending),
            pending: o.pending,
            onSelect: () => onChange(o.id),
          }))}
          onClose={(refocus) => {
            setOpen(false);
            if (refocus) ref.current?.focus();
          }}
        />
      ) : null}
    </div>
  );
}
