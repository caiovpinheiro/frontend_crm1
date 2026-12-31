"use client";

import * as React from "react";
import { IconCheck, IconSearch, IconUserMinus } from "@tabler/icons-react";

import { D4Avatar } from "@/components/crm/d4/d4-avatar";
import { D4Layer, type D4LayerAlign, type D4LayerAnchor } from "@/components/crm/d4/d4-layer";
import { describeSystemPresence } from "@/components/crm/system-presence-indicator";

/**
 * Escolher responsável na nova interface (protótipo `ownerMenu`): UMA peça para a
 * Inbox, o Pipeline (cartão, lista e negócio) e a seleção em massa. A camada é a
 * `D4Layer` (folha no celular); quem usa traz a lista de pessoas e a gravação.
 */
export function D4OwnerLayer({
  open,
  onClose,
  anchor,
  align = "start",
  title = "Responsável",
  children,
}: {
  open: boolean;
  onClose: () => void;
  anchor: D4LayerAnchor;
  align?: D4LayerAlign;
  title?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <D4Layer
      open={open}
      onClose={onClose}
      anchor={anchor}
      align={align}
      offset={4}
      role="dialog"
      aria-label="Responsável"
      data-assignee-popover=""
      className="d4-menu d4-own"
      // O portal devolve eventos à árvore do React: o cartão em volta não abre nem arrasta.
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <p className="d4-pop-h">{title}</p>
      {children}
    </D4Layer>
  );
}

export function D4OwnerSearch({
  value,
  onChange,
  label = "Buscar pessoa",
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  return (
    <label className="d4-search d4-own-q">
      <IconSearch aria-hidden />
      <input
        data-d4-autofocus=""
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`${label}…`}
        aria-label={label}
      />
    </label>
  );
}

export interface D4OwnerPerson {
  id: string;
  name?: string | null;
  email?: string | null;
  type?: string | null;
  avatarUrl?: string | null;
  systemOnline?: boolean;
  lastSeenAt?: string | null;
}

export function D4OwnerList({
  people,
  loading,
  currentId,
  disabled,
  onSelect,
  onRemove,
  removeLabel = "Remover responsável",
}: {
  people: readonly D4OwnerPerson[];
  loading?: boolean;
  /** Quem está hoje: ganha o ✓. `undefined` = escolha sem um atual (seleção em massa). */
  currentId?: string | null;
  disabled?: boolean;
  onSelect: (id: string, name: string) => void;
  /** Sem ele, a ação de tirar não aparece. */
  onRemove?: () => void;
  removeLabel?: string;
}) {
  return (
    <div role="menu" aria-label="Pessoas" className="d4-own-menu">
      <div className="d4-own-list">
        {loading ? <p className="d4-own-empty">Carregando…</p> : null}
        {!loading && people.length === 0 ? <p className="d4-own-empty">Ninguém encontrado.</p> : null}
        {people.map((u) => {
          const current = currentId !== undefined ? u.id === currentId : undefined;
          const ai = (u.type ?? "").toUpperCase() === "AI";
          const name = u.name ?? u.email ?? "—";
          return (
            <button
              key={u.id}
              type="button"
              role={current === undefined ? "menuitem" : "menuitemradio"}
              aria-checked={current}
              className="d4-menu-item d4-own-item"
              disabled={disabled}
              onClick={() => onSelect(u.id, name)}
            >
              <D4Avatar
                name={name}
                imageUrl={u.avatarUrl ?? null}
                size="sm"
                bot={ai}
                presence={u.systemOnline ? "online" : null}
                srLabel={false}
              />
              <span className="d4-menu-t">
                <span>
                  {name}
                  {ai ? " (IA)" : ""}
                </span>
                <span className="d4-menu-d">
                  {describeSystemPresence({ systemOnline: u.systemOnline, lastSeenAt: u.lastSeenAt })}
                </span>
              </span>
              {current ? <IconCheck className="d4-own-ck" aria-hidden /> : null}
            </button>
          );
        })}
      </div>
      {onRemove ? (
        <>
          <div className="d4-menu-sep" role="separator" />
          <button type="button" role="menuitem" className="d4-menu-item" disabled={disabled} onClick={onRemove}>
            <IconUserMinus aria-hidden />
            <span>{removeLabel}</span>
          </button>
        </>
      ) : null}
    </div>
  );
}
