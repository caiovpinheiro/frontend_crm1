"use client";

/**
 * InlineFieldEditor
 *
 * Editor inline para valores de campos personalizados.
 * Exibição: valor atual (clique para editar). Copiar fica na tooltip.
 * Edição: input adequado ao tipo do campo (text, number, date, select, boolean).
 * Salva via PUT /api/contacts/:id/custom-fields ou /api/deals/:id/custom-fields.
 */

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateQueryKey } from "@/features/inbox-v2/hooks/inbox-list-refresh";
import { toast } from "sonner";
import {
  IconCheck,
  IconX,
  IconLoader2,
  IconPencil,
  IconPlus,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { apiUrl } from "@/lib/api";
import { useCan } from "@/hooks/use-my-permissions";
import { CopyValueButton } from "@/components/crm/copy-value-button";
import { DelayedHoverLegend } from "@/components/crm/delayed-hover-legend";
import { CustomFieldValueView, resolveStoredFieldFile } from "@/components/crm/fields/custom-field-row";
import { DropdownGlass } from "@/components/crm/dropdown-glass";
import { TooltipGlass } from "@/components/crm/tooltip-glass";
import { D4Input } from "@/components/crm/d4/d4-field";
import { D4Select } from "@/components/crm/d4/d4-select";
import { DatePicker } from "@/components/ui/date-picker";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { D4EditActions, D4EditError, escapeCancelsEdit, useCommitOnLeave, useRestoreFocus } from "@/components/crm/fields/inline-editor-d4";

export type FieldEntityType = "contact" | "deal";

export interface InlineFieldEditorProps {
  fieldId: string;
  fieldType: string;
  fieldOptions?: string[];
  value: string | null;
  entityType: FieldEntityType;
  entityId: string;
  /** Invalidation keys adicionais do react-query após salvar. */
  invalidateKeys?: unknown[][];
  /** Callback chamado com o novo valor após salvar com sucesso. */
  onSaved?: (newValue: string) => void;
  /** Tamanho do texto de exibição */
  textClassName?: string;
  /** Placeholder quando não há valor */
  placeholder?: string;
  /** Quando true, o ícone ✏ fica sempre visível (seção em modo edição ativo) */
  editMode?: boolean;
  /** Grava neste caminho em vez do valor do card de cima. O corpo continua `{ values }`. */
  savePath?: string;
  /** Nome do campo para leitor de tela na nova interface (D4). Sem ele vale "Valor do campo". */
  label?: string;
  /**
   * Nova interface (D4), linhas de "Campos do negócio": lápis (ou "+" sem valor) à direita
   * do valor, que abre a mesma edição. Sem permissão de editar, não aparece.
   */
  d4Pencil?: boolean;
  /** Mostra isto no lugar do texto do valor (ex.: selo de destaque). Só com valor preenchido. */
  displayNode?: React.ReactNode;
  /** D4 com `d4Pencil`: mostra isto no lugar do `placeholder` quando não há valor (ex.: selo "Obrigatório"). */
  d4EmptyNode?: React.ReactNode;
  /**
   * D4 com `d4Pencil`: texto do botão Copiar (protótipo `D4C.btn(plain(f, v))`). `null` tira o Copiar
   * (Sim/Não não tem o que copiar). Sem a prop, copia o valor cru, como antes.
   */
  d4CopyText?: string | null;
  /** D4 com `d4Pencil`, sem valor: o botão vira "+ Adicionar valor" com texto (página do negócio, protótipo `.f1-add`). */
  d4AddText?: boolean;
}

async function saveFieldValue(
  entityType: FieldEntityType,
  entityId: string,
  fieldId: string,
  value: string,
  savePath?: string,
) {
  const path =
    savePath ??
    (entityType === "contact"
      ? `/api/contacts/${entityId}/custom-fields`
      : `/api/deals/${entityId}/custom-fields`);
  const res = await fetch(apiUrl(path), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      values: [{ fieldId, value }],
      ...(value.trim() === "" ? { allowBlank: true } : {}),
    }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message ?? "Erro ao salvar");
  }
  return res.json();
}

export function InlineFieldEditor({
  fieldId,
  fieldType,
  fieldOptions = [],
  value,
  entityType,
  entityId,
  invalidateKeys,
  onSaved,
  textClassName,
  placeholder = "Adicionar",
  editMode: _editMode = false,
  savePath,
  label,
  d4Pencil = false,
  displayNode,
  d4EmptyNode,
  d4CopyText,
  d4AddText = false,
}: InlineFieldEditorProps) {
  const qc = useQueryClient();
  const d4 = useUiD4Active();
  const [error, setError] = React.useState<string | null>(null);
  const errId = React.useId();
  const wrapRef = React.useRef<HTMLDivElement | null>(null);
  const canEditEntity = useCan(
    entityType === "contact" ? "contact:edit" : "deal:edit",
  );
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(value ?? "");
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  /** D4: cancelou — a saída do campo que vem junto não grava. */
  const cancelledRef = React.useRef(false);
  const { triggerRef, mark: markFocus, clear: clearFocus } = useRestoreFocus(editing);

  React.useEffect(() => {
    setDraft(value ?? "");
  }, [value]);

  React.useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select?.();
    } else if (editing && d4) {
      // Escolha, sim/não e data: o foco vai para o primeiro controle da edição.
      wrapRef.current?.querySelector<HTMLElement>("button, input")?.focus();
    }
  }, [editing, d4]);

  const fail = (message: string) => {
    clearFocus();
    if (d4) setError(message);
    else toast.error(message);
  };

  const mutation = useMutation({
    mutationFn: () => saveFieldValue(entityType, entityId, fieldId, draft, savePath),
    onSuccess: () => {
      onSaved?.(draft);
      if (invalidateKeys) {
        for (const key of invalidateKeys) {
          invalidateQueryKey(qc, key);
        }
      }
      setEditing(false);
    },
    onError: (e: Error) => {
      fail(e.message);
    },
  });

  const startEdit = () => {
    if (!canEditEntity) return;
    setDraft(value ?? "");
    setError(null);
    clearFocus();
    cancelledRef.current = false;
    setEditing(true);
  };

  const cancel = () => {
    cancelledRef.current = true;
    if (d4) markFocus();
    setDraft(value ?? "");
    setError(null);
    setEditing(false);
  };

  const save = () => {
    if (draft === (value ?? "")) {
      setEditing(false);
      return;
    }
    mutation.mutate();
  };

  /** Enter e o botão Salvar: na D4 o foco volta ao valor depois. */
  const saveByUser = () => {
    if (d4) markFocus();
    save();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (d4) saveByUser();
      else save();
    }
    if (e.key === "Escape" && !d4) cancel();
  };

  useCommitOnLeave(wrapRef, d4 && editing && fieldType === "DATE", () => {
    if (!mutation.isPending && !cancelledRef.current) save();
  });

  /** D4: grava a escolha na hora (lista e sim/não), com a mesma chamada de sempre. */
  const saveChoice = (v: string) => {
    setDraft(v);
    setError(null);
    markFocus();
    void saveFieldValue(entityType, entityId, fieldId, v, savePath)
      .then(() => {
        onSaved?.(v);
        if (invalidateKeys) {
          for (const key of invalidateKeys) {
            invalidateQueryKey(qc, key);
          }
        }
        setEditing(false);
      })
      .catch((e: Error) => fail(e.message));
  };

  /* ── Modo de exibição ── */
  if (!editing) {
    const file = resolveStoredFieldFile(value);
    if (file) {
      return (
        <div className="group flex w-full min-w-0 items-center gap-1.5">
          <CustomFieldValueView value={value ?? null} />
          {/* Documento (anexos do flow) não é editável à mão: o JSON não é texto. */}
          {canEditEntity && fieldType !== "DOCUMENT" ? (
            <button
              type="button"
              onClick={startEdit}
              className="shrink-0 text-[11px] text-[var(--text-muted)] opacity-0 transition-opacity group-hover:opacity-100"
            >
              Trocar
            </button>
          ) : null}
          <CopyValueButton text={file.href} />
        </div>
      );
    }
    const isEmpty = !value?.trim();
    // D4 com lápis: o lápis (ou "+") é o botão de editar e o valor é só texto, como no protótipo
    // (o valor pode ser um link, que não cabe dentro de outro botão).
    const d4Row = d4 && d4Pencil && canEditEntity;
    const displayValue = isEmpty
      ? (d4Row && d4EmptyNode) || placeholder
      : (displayNode ?? formatDisplayValue(value!, fieldType));
    const name = label ?? fieldId;

    const row = (
      <div
        className={cn(
          "group flex w-full min-w-0 max-w-full items-center gap-1 overflow-hidden transition-colors",
          isEmpty
            ? "font-display text-[11px] text-[var(--text-muted)] opacity-60 italic"
            : textClassName ??
                "font-display text-[13px] font-bold text-[var(--text-primary)]",
        )}
      >
        {canEditEntity && !d4Row ? (
          <button
            type="button"
            ref={triggerRef}
            onClick={startEdit}
            aria-label={`Editar ${fieldId}`}
            data-legend-measure
            className="min-w-0 flex-1 truncate text-left leading-snug"
          >
            {displayValue}
          </button>
        ) : (
          <span
            data-legend-measure
            className="min-w-0 flex-1 truncate text-left leading-snug"
          >
            {displayValue}
          </span>
        )}
        {!isEmpty && !(d4Row && d4CopyText === null) && <CopyValueButton text={d4Row && d4CopyText ? d4CopyText : value!} />}
        {d4Row ? (
          <button
            type="button"
            ref={triggerRef}
            className="d4-ficha-fld-edit"
            data-d4-add={isEmpty ? "" : undefined}
            data-d4-add-text={isEmpty && d4AddText ? "" : undefined}
            onClick={startEdit}
            aria-label={isEmpty ? `Adicionar valor em ${name}` : `Editar ${name}`}
            title={isEmpty ? (d4AddText ? undefined : "Adicionar valor") : "Editar"}
          >
            {isEmpty ? <IconPlus aria-hidden /> : <IconPencil aria-hidden />}
            {isEmpty && d4AddText ? <span>Adicionar valor</span> : null}
          </button>
        ) : null}
      </div>
    );

    if (isEmpty) return row;
    // Valor truncado: após 1,5s mostra o nome completo logo abaixo do cursor.
    return (
      <DelayedHoverLegend text={value ?? ""} className="block w-full min-w-0">
        {row}
      </DelayedHoverLegend>
    );
  }

  /* ── Modo de edição ── */
  if (d4) {
    const aria = label ? `Editar ${label}` : "Valor do campo";
    const bad = error ? { "aria-invalid": true, "aria-describedby": errId } : {};
    let control: React.ReactNode;
    let showSave = true;
    if (fieldType === "SELECT" && fieldOptions.length > 0) {
      showSave = false;
      control = (
        <D4Select
          className="d4-ed-ctl"
          aria-label={aria}
          options={[{ value: "", label: "— Limpar —" }, ...fieldOptions.map((o) => ({ value: o, label: o }))]}
          value={draft}
          onValueChange={saveChoice}
          {...bad}
        />
      );
    } else if (fieldType === "BOOLEAN") {
      showSave = false;
      control = (
        <D4Select
          className="d4-ed-ctl"
          aria-label={aria}
          options={[
            { value: "Sim", label: "Sim" },
            { value: "Não", label: "Não" },
          ]}
          value={draft}
          onValueChange={saveChoice}
          {...bad}
        />
      );
    } else if (fieldType === "DATE") {
      control = (
        <DatePicker
          className="d4-ed-ctl"
          value={toDateInputValue(draft) || null}
          onChange={(iso) => setDraft(fromDateInputValue(iso))}
          aria-label={draft ? `${aria}: ${formatDisplayValue(draft, "DATE")}` : aria}
          {...bad}
        />
      );
    } else {
      control = (
        <D4Input
          ref={inputRef}
          className="d4-ed-ctl"
          type={fieldType === "NUMBER" ? "number" : "text"}
          aria-label={aria}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            // Mesmo momento de gravar de hoje: ao sair do campo, depois que o clique nos botões passou.
            setTimeout(() => {
              if (editing && !mutation.isPending && !cancelledRef.current) save();
            }, 150);
          }}
          {...bad}
        />
      );
    }
    return (
      <div
        ref={wrapRef}
        className="d4-ed"
        data-d4-part="editor"
        onKeyDown={(e) => escapeCancelsEdit(e, cancel)}
      >
        <div className="d4-ed-row">
          {control}
          <D4EditActions onSave={saveByUser} onCancel={cancel} pending={mutation.isPending} showSave={showSave} />
        </div>
        {error ? <D4EditError id={errId} message={error} /> : null}
      </div>
    );
  }

  const inputBase =
    "h-7 rounded-[var(--radius-sm)] border border-[var(--brand-primary)] bg-[var(--glass-bg-strong)] px-2 font-display text-[12px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]";

  const actions = (
    <div className="flex shrink-0 items-center gap-0.5">
      <button
        type="button"
        onClick={save}
        disabled={mutation.isPending}
        aria-label="Salvar"
        className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--brand-primary)] transition-colors hover:bg-[color-mix(in_srgb,var(--brand-primary)_12%,transparent)] disabled:opacity-50"
      >
        {mutation.isPending ? (
          <IconLoader2 size={12} className="animate-spin" />
        ) : (
          <IconCheck size={12} />
        )}
      </button>
      <button
        type="button"
        onClick={cancel}
        aria-label="Cancelar"
        className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-strong)] hover:text-[var(--text-primary)]"
      >
        <IconX size={12} />
      </button>
    </div>
  );

  /* ── SELECT ── */
  if (fieldType === "SELECT" && fieldOptions.length > 0) {
    const saveSelect = (v: string) => {
      setDraft(v);
      void saveFieldValue(entityType, entityId, fieldId, v, savePath)
        .then(() => {
          onSaved?.(v);
          if (invalidateKeys) {
            for (const key of invalidateKeys) {
              invalidateQueryKey(qc, key);
            }
          }
          setEditing(false);
        })
        .catch((e: Error) => toast.error(e.message));
    };
    return (
      <div className="flex w-full items-center gap-1">
        <DropdownGlass
          options={[
            { value: "", label: "— Limpar —" },
            ...fieldOptions.map((o) => ({ value: o, label: o })),
          ]}
          value={draft}
          onValueChange={saveSelect}
          matchTriggerWidth
          triggerClassName="h-7 w-full rounded-[var(--radius-sm)] px-2 text-[12px]"
        />
        {actions}
      </div>
    );
  }

  /* ── BOOLEAN ── */
  if (fieldType === "BOOLEAN") {
    return (
      <div className="flex items-center gap-1.5">
        {["Sim", "Não"].map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => {
              setDraft(opt);
              void saveFieldValue(entityType, entityId, fieldId, opt, savePath)
                .then(() => {
                  onSaved?.(opt);
                  if (invalidateKeys) {
                    for (const key of invalidateKeys) {
                      invalidateQueryKey(qc, key);
                    }
                  }
                  setEditing(false);
                })
                .catch((e: Error) => toast.error(e.message));
            }}
            className={cn(
              "rounded-full px-3 py-0.5 font-display text-[11.5px] font-semibold transition-colors",
              draft === opt
                ? "bg-[var(--brand-primary)] text-white"
                : "bg-[var(--glass-bg-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            )}
          >
            {opt}
          </button>
        ))}
        <button
          type="button"
          onClick={cancel}
          className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <IconX size={11} />
        </button>
      </div>
    );
  }

  /* ── TEXT / NUMBER / DATE / EMAIL / URL / PHONE ── */
  const inputType = fieldType === "NUMBER"
    ? "number"
    : fieldType === "DATE"
      ? "date"
      : "text";

  const inputValue =
    fieldType === "DATE" ? toDateInputValue(draft) : draft;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = fieldType === "DATE"
      ? fromDateInputValue(e.target.value)
      : e.target.value;
    setDraft(v);
  };

  return (
    <div className="flex w-full items-center gap-1">
      <input
        ref={inputRef}
        type={inputType}
        value={inputValue}
        onChange={handleChange}
        onKeyDown={onKeyDown}
        onBlur={() => {
          // Delay para que o clique no botão de salvar/cancelar seja processado antes
          setTimeout(() => {
            if (editing && !mutation.isPending) save();
          }, 150);
        }}
        className={cn(inputBase, "flex-1 min-w-0")}
      />
      {actions}
    </div>
  );
}

/* ─── helpers de formatação ─── */

function formatDisplayValue(value: string, type: string): string {
  if (type === "DATE") {
    // tenta formatar YYYY-MM-DD → DD/MM/YYYY
    const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  }
  return value;
}

function toDateInputValue(v: string): string {
  if (!v) return "";
  // DD/MM/YYYY → YYYY-MM-DD
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  // já está em YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  return v;
}

function fromDateInputValue(v: string): string {
  if (!v) return "";
  // YYYY-MM-DD → DD/MM/YYYY
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return v;
}
