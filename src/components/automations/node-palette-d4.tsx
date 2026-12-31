"use client";

import { useEffect, useRef, type DragEvent } from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { IconPin, IconPinFilled, IconPlus, IconSearch, IconX } from "@tabler/icons-react";

import { stepTypeLabel, type ActionStepType } from "@/lib/automation-workflow";
import { nodeFamily } from "@/lib/flow-step-adapter";
import { stepIcon } from "./add-step-node";
import { D4_STEP_ICONS } from "./step-icon-d4";
import type { PaletteGroup, PaletteItem } from "./node-palette";

export type NodePaletteD4Props = {
  groups: PaletteGroup[];
  query: string;
  onQuery: (q: string) => void;
  pinned: boolean;
  onTogglePin?: () => void;
  onClose?: () => void;
  onAdd?: (type: ActionStepType, presetConfig?: Record<string, unknown>) => void;
  onDragStart: (e: DragEvent, item: PaletteItem) => void;
};

/** Gaveta de Blocos na nova interface (D4, protótipo `palHtml`). */
export function NodePaletteD4({ groups, query, onQuery, pinned, onTogglePin, onClose, onAdd, onDragStart }: NodePaletteD4Props) {
  const searchRef = useRef<HTMLInputElement>(null);

  // Aberta pela aba: já dá para digitar. Fixada, a tela abre sem roubar o foco.
  const openedByTab = useRef(!pinned);
  useEffect(() => {
    if (openedByTab.current) searchRef.current?.focus();
  }, []);

  return (
    <>
      <div className="d4-fx-pal-head">
        <div>
          <h2>Blocos</h2>
          <p>Arraste para o canvas</p>
        </div>
        {onTogglePin ? (
          <D4Tip>
            <button
              type="button"
              className="d4-btn d4-fx-pin"
              data-variant="icon"
              aria-pressed={pinned}
              aria-label="Fixar ao lado do canvas"
              title={pinned ? "Desafixar" : "Fixar ao lado do canvas"}
              onClick={onTogglePin}
            >
              {pinned ? <IconPinFilled aria-hidden /> : <IconPin aria-hidden />}
            </button>
          </D4Tip>
        ) : null}
        {pinned ? null : (
          <D4Tip>
            <button type="button" className="d4-btn" data-variant="icon" aria-label="Fechar blocos" title="Fechar" onClick={onClose}>
              <IconX aria-hidden />
            </button>
          </D4Tip>
        )}
      </div>
      <div className="d4-search d4-fx-pal-search">
        <IconSearch aria-hidden />
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Pesquisar bloco..."
          aria-label="Pesquisar bloco"
        />
        {query ? (
          <button type="button" className="d4-search-clear" aria-label="Limpar busca" onClick={() => onQuery("")}>
            <IconX aria-hidden />
          </button>
        ) : null}
      </div>
      <div className="d4-fx-pal-list">
        {groups.length === 0 ? <p className="d4-fx-pal-empty">Nenhum bloco para “{query.trim()}”.</p> : null}
        {groups.map((g) => (
          <section key={g.title} aria-label={g.title}>
            <h3>{g.title}</h3>
            <ul>
              {g.items.map((item) => {
                const Icon = D4_STEP_ICONS[item.type] ?? stepIcon[item.type] ?? IconPlus;
                const label = item.label ?? stepTypeLabel(item.type);
                return (
                  <li key={label}>
                    <button
                      type="button"
                      className="d4-fx-pal-item"
                      data-fam={nodeFamily(item.type)}
                      data-step-type={item.type}
                      draggable
                      onClick={() => onAdd?.(item.type, item.presetConfig)}
                      onDragStart={(e) => onDragStart(e, item)}
                    >
                      <span className="d4-fx-ti" aria-hidden>
                        <Icon />
                      </span>
                      {label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
