"use client";

import * as React from "react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { FormDialog } from "@/components/ui/form-dialog";

/** "1 critério" / "3 critérios" (protótipo `plural`). */
function criteriosText(n: number): string {
  return `${n} ${n === 1 ? "critério" : "critérios"}`;
}

/**
 * Nova interface (D4): pede o nome do filtro a salvar (no lugar da pergunta do navegador).
 * Cópia do protótipo `openSave` (d4-b.js, `dlg-b-fsalvar`, janela "sm" de 440 px): título
 * "Salvar filtro", subtítulo "N critérios neste filtro.", campo "Nome", as duas caixas
 * e o rodapé Cancelar / Salvar.
 */
export function SaveFilterNameDialogD4({
  open,
  saving,
  canShare,
  criteria,
  existingNames,
  onCancel,
  onSubmit,
}: {
  open: boolean;
  saving: boolean;
  /** Compartilhar com a equipe: a API só aceita de administrador ou gestor. */
  canShare: boolean;
  /** Quantos critérios o filtro tem (subtítulo "N critérios neste filtro."). */
  criteria?: number;
  /** Nomes dos filtros já salvos, para avisar do nome repetido antes de enviar. */
  existingNames?: readonly string[];
  onCancel: () => void;
  onSubmit: (name: string, opts: { isShared: boolean; isDefault: boolean }) => void;
}) {
  const [name, setName] = React.useState("");
  const [isShared, setIsShared] = React.useState(false);
  const [isDefault, setIsDefault] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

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
    const low = trimmed.toLocaleLowerCase("pt-BR");
    const msg = !trimmed
      ? "Dê um nome ao filtro."
      : existingNames?.some((n) => n.trim().toLocaleLowerCase("pt-BR") === low)
        ? "Já existe um filtro salvo com esse nome."
        : null;
    if (msg) {
      setError(msg);
      inputRef.current?.focus();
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
      description={criteria != null ? `${criteriosText(criteria)} neste filtro.` : undefined}
      size="sm"
      busy={saving}
      footer={
        <>
          <ButtonGlass className="d4-btn-p" type="button" variant="glass" size="sm" onClick={onCancel} disabled={saving}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass className="d4-btn-p" type="button" variant="primary" size="sm" onClick={submit} disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </ButtonGlass>
        </>
      }
    >
      <form
        className="d4-save-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <D4Field label="Nome" error={error}>
          <D4Input
            ref={inputRef}
            name="name"
            value={name}
            placeholder="Ex.: Meus leads de hoje"
            autoComplete="off"
            maxLength={60}
            aria-required="true"
            autoFocus
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
          />
        </D4Field>
        <label
          className="d4-save-ck"
          title={canShare ? undefined : "Só administrador ou gestor compartilha filtros com a equipe."}
        >
          <input
            type="checkbox"
            name="shared"
            checked={canShare && isShared}
            disabled={!canShare || saving}
            onChange={(e) => setIsShared(e.target.checked)}
          />
          <span>Compartilhar com a equipe</span>
        </label>
        <label className="d4-save-ck">
          <input
            type="checkbox"
            name="def"
            checked={isDefault}
            disabled={saving}
            onChange={(e) => setIsDefault(e.target.checked)}
          />
          <span>Definir como filtro padrão do Kanban</span>
        </label>
      </form>
    </FormDialog>
  );
}
