"use client";

import * as React from "react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { FormDialog } from "@/components/ui/form-dialog";

export type D4PromptOptions = {
  title: string;
  label: string;
  defaultValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  inputType?: "text" | "url";
  /** Devolve a mensagem de erro (ou null) antes de aceitar o valor. */
  validate?: (value: string) => string | null;
};

type PromptState = D4PromptOptions & { resolve: (value: string | null) => void; turn: number };

let turnSeq = 0;

/**
 * Nova interface (D4): troca o `window.prompt` por uma janela "sm" com um campo.
 * Uso: `const { prompt, dialog } = useD4Prompt()`; `const v = await prompt({...})` (null = cancelou);
 * renderize `{dialog}`. A clássica continua com a pergunta do navegador no próprio call site.
 */
export function useD4Prompt() {
  const [state, setState] = React.useState<PromptState | null>(null);
  const pendingRef = React.useRef<((value: string | null) => void) | null>(null);

  const prompt = React.useCallback((opts: D4PromptOptions) => {
    // Um segundo pedido com o primeiro aberto: o primeiro resolve como cancelado.
    pendingRef.current?.(null);
    return new Promise<string | null>((resolve) => {
      pendingRef.current = resolve;
      setState({ ...opts, resolve, turn: ++turnSeq });
    });
  }, []);

  const close = (value: string | null) => {
    state?.resolve(value);
    pendingRef.current = null;
    setState(null);
  };

  const dialog = state ? <PromptDialog key={state.turn} state={state} onDone={close} /> : null;
  return { prompt, dialog };
}

function PromptDialog({ state, onDone }: { state: PromptState; onDone: (value: string | null) => void }) {
  const [value, setValue] = React.useState(state.defaultValue ?? "");
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const submit = () => {
    const v = value.trim();
    const msg = state.validate ? state.validate(v) : null;
    if (msg) {
      setError(msg);
      inputRef.current?.focus();
      return;
    }
    onDone(v);
  };

  return (
    <FormDialog
      open
      onOpenChange={(next) => {
        if (!next) onDone(null);
      }}
      title={state.title}
      size="sm"
      footer={
        <>
          <ButtonGlass className="d4-btn-p" type="button" variant="glass" size="sm" onClick={() => onDone(null)}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass className="d4-btn-p" type="button" variant="primary" size="sm" onClick={submit}>
            {state.confirmLabel ?? "Salvar"}
          </ButtonGlass>
        </>
      }
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <D4Field label={state.label} error={error}>
          <D4Input
            ref={inputRef}
            name="value"
            type={state.inputType ?? "text"}
            value={value}
            placeholder={state.placeholder}
            autoComplete="off"
            autoFocus
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
          />
        </D4Field>
      </form>
    </FormDialog>
  );
}
