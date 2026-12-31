"use client";

import * as React from "react";

import { D4ChoiceLayer, type D4ChoiceLayerProps } from "./d4-select";
import { D4TagList, type D4TagChoice } from "./d4-tag-select";

export interface D4TagPickerProps extends Pick<D4ChoiceLayerProps, "id" | "open" | "onClose" | "anchor" | "align"> {
  /** Nome da camada, da lista e título visível: "Tags do negócio". */
  label: string;
  tags: readonly D4TagChoice[];
  value: readonly string[];
  onValueChange: (value: string[]) => void;
  /** Gravação em andamento: ninguém marca nem desmarca até ela terminar. */
  busy?: boolean;
  loading?: boolean;
  failed?: boolean;
  onRetry?: () => void;
  searchPlaceholder?: string;
  /** Só passe quando a tela permite criar; a permissão é da tela. */
  onCreate?: (name: string) => void;
  /** Telas em que marcar é rascunho: rodapé Cancelar e Salvar. Sem ele, cada clique grava. */
  draft?: { dirty: boolean; saving: boolean; onCancel: () => void; onSave: () => void };
}

/**
 * Caixa de tags da nova interface: UMA peça para conversa, contato e negócio
 * (Inbox, Kanban, Lista, Flow e fichas). Busca, bolinha de cor, marcar, criar e
 * o rascunho com Salvar. Quem usa traz a lista e as chamadas que gravam.
 */
export function D4TagPicker({
  label,
  tags,
  value,
  onValueChange,
  busy = false,
  loading,
  failed,
  onRetry,
  onCreate,
  searchPlaceholder = onCreate ? "Buscar ou criar tag…" : "Buscar tag…",
  draft,
  ...layer
}: D4TagPickerProps) {
  return (
    <D4ChoiceLayer {...layer} width={260} label={label} title={label}>
      <D4TagList
        searchable
        searchPlaceholder={searchPlaceholder}
        label={label}
        tags={busy ? tags.map((t) => ({ ...t, disabled: true })) : tags}
        value={value}
        onValueChange={(next) => {
          if (!busy) onValueChange(next);
        }}
        loading={loading}
        error={failed ? "Não foi possível carregar as tags." : undefined}
        onRetry={onRetry}
        emptyText="Nenhuma tag encontrada."
        onCreate={onCreate ? (name) => !busy && onCreate(name) : undefined}
      />
      {draft ? (
        <div className="d4-choice-foot">
          <button type="button" className="d4-btn" data-variant="ghost" disabled={draft.saving} onClick={draft.onCancel}>
            Cancelar
          </button>
          <button
            type="button"
            className="d4-btn d4-btn-primary"
            disabled={busy || draft.saving || !draft.dirty}
            onClick={draft.onSave}
          >
            {draft.saving ? "Salvando…" : "Salvar"}
          </button>
        </div>
      ) : null}
    </D4ChoiceLayer>
  );
}
