"use client";

/** "Novo agente" na nova interface (D4) — protótipo d4-ag.js `DO["new"]`. */
import * as React from "react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function NewAgentDialogD4({
  open,
  onOpenChange,
  name,
  onNameChange,
  presets,
  presetsLoading,
  presetsError,
  preset,
  onPresetChange,
  onSubmit,
  pending,
  error,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  onNameChange: (v: string) => void;
  presets: { key: string; label: string; hint: string }[];
  presetsLoading: boolean;
  presetsError: boolean;
  preset: string;
  onPresetChange: (key: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  pending: boolean;
  error: string | null;
}) {
  // O <dialog> põe o foco no botão de fechar; o protótipo começa no nome.
  const nameRef = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => nameRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [open]);

  // Grupo de opções: uma só parada no Tab; as setas escolhem a próxima.
  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = (at + step + items.length) % items.length;
    items[next]?.focus();
    if (presets[next]) onPresetChange(presets[next].key);
  }
  const stop = Math.max(0, presets.findIndex((p) => p.key === preset));

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Novo agente"
      description="Escolha um ponto de partida. Você pode mudar tudo depois."
      className="d4-ag-dlg max-w-[560px]"
      footer={
        <>
          <ButtonGlass type="button" variant="glass" className={formDialogCancelClass} onClick={() => onOpenChange(false)}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass
            type="submit"
            form="new-agent-form"
            variant="primary"
            className={formDialogPrimaryClass}
            disabled={pending || !name.trim() || !preset}
          >
            Criar
          </ButtonGlass>
        </>
      }
    >
      <form id="new-agent-form" className="d4-ag-new" onSubmit={onSubmit}>
        <div className="d4-ag-field">
          <Label htmlFor="new-agent-name">Nome do agente</Label>
          <Input
            ref={nameRef}
            id="new-agent-name"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="Ex.: Ana, da central de atendimento"
            aria-describedby="new-agent-name-hint"
            autoComplete="off"
            required
          />
          <p id="new-agent-name-hint" className="d4-meta">
            É o nome que o cliente vê nas mensagens.
          </p>
        </div>
        <div className="d4-ag-field">
          <span id="new-agent-presets" className="d4-flabel">
            Comece a partir de um modelo
          </span>
          {presetsLoading ? (
            <p className="d4-meta" role="status">
              Carregando modelos…
            </p>
          ) : presetsError ? (
            <p className="d4-ag-err" role="alert">
              Não foi possível carregar os modelos. Feche e tente de novo.
            </p>
          ) : (
            <div className="d4-ag-presets" role="radiogroup" aria-labelledby="new-agent-presets" onKeyDown={onKeyDown}>
              {presets.map((p, i) => (
                <button
                  key={p.key}
                  type="button"
                  role="radio"
                  className="d4-ag-preset"
                  aria-checked={preset === p.key}
                  tabIndex={i === stop ? 0 : -1}
                  onClick={() => onPresetChange(p.key)}
                >
                  <span className="d4-ag-preset-t">{p.label}</span>
                  <span className="d4-meta">{p.hint}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {error ? (
          <p className="d4-ag-err" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </FormDialog>
  );
}
