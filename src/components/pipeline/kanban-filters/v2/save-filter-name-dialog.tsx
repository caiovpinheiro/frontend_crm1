"use client";

import * as React from "react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { InputGlass } from "@/components/crm/input-glass";
import { FormDialog, formControlClass, formLabelClass } from "@/components/ui/form-dialog";

/** Nova interface (D4): pede o nome do filtro a salvar (no lugar da pergunta do navegador). */
export function SaveFilterNameDialogD4({
  open,
  saving,
  canShare,
  onCancel,
  onSubmit,
}: {
  open: boolean;
  saving: boolean;
  /** Compartilhar com a equipe: a API só aceita de administrador ou gestor. */
  canShare: boolean;
  onCancel: () => void;
  onSubmit: (name: string, opts: { isShared: boolean; isDefault: boolean }) => void;
}) {
  const [name, setName] = React.useState("");
  const [isShared, setIsShared] = React.useState(false);
  const [isDefault, setIsDefault] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputId = React.useId();
  const errorId = `${inputId}-err`;

  // Ao abrir, começa vazio (ajuste durante o render, sem efeito em cascata).
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setName("");
      setError(null);
      setIsShared(false);
      setIsDefault(false);
    }
  }

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Informe o nome do filtro.");
      return;
    }
    onSubmit(trimmed, { isShared: canShare && isShared, isDefault });
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
      title="Salvar filtro"
      description="Os critérios escolhidos ficam guardados para você usar de novo."
      size="sm"
      busy={saving}
      footer={
        <>
          <ButtonGlass type="button" variant="glass" size="sm" onClick={onCancel} disabled={saving}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass type="button" variant="primary" size="sm" onClick={submit} disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </ButtonGlass>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor={inputId} className={formLabelClass}>
          Nome do filtro <span aria-hidden="true">*</span>
        </label>
        <InputGlass
          id={inputId}
          className={formControlClass}
          value={name}
          required
          aria-required="true"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          autoFocus
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
        />
        {error ? (
          <p id={errorId} role="alert" className="mt-1.5 text-[13px] text-destructive">
            {error}
          </p>
        ) : null}
        <div className="mt-3 grid gap-1">
          {canShare ? (
            <label className="d4-pop-ck d4-save-ck">
              <input type="checkbox" checked={isShared} onChange={(e) => setIsShared(e.target.checked)} />
              <span>Compartilhar com a equipe</span>
            </label>
          ) : null}
          <label className="d4-pop-ck d4-save-ck">
            <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
            <span>Definir como filtro padrão do Kanban</span>
          </label>
        </div>
      </form>
    </FormDialog>
  );
}
