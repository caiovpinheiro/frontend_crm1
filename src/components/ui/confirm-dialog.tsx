"use client";

import * as React from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ConfirmDialogD4 } from "@/components/ui/confirm-d4";
import { formDialogCancelClass } from "@/components/ui/form-dialog";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

/**
 * Hook que devolve uma função `confirm()` Promise-based, equivalente
 * a `window.confirm` mas renderizado com o DS v2 (AlertDialog).
 *
 * Uso:
 *   const { confirm, dialog } = useConfirm();
 *   ...
 *   if (await confirm({ title: "Excluir?", description: "..." })) { ... }
 *   ...
 *   return <>{...} {dialog}</>;
 *
 * Com `action`, o dialog permanece aberto com botões disabled e
 * `pendingLabel` até a Promise resolver. Erro: dialog fica aberto
 * (o caller mostra o toast). Sucesso: resolve true e fecha.
 *
 * Só D4: o erro da `action` aparece em texto dentro da janela (e dá para tentar
 * de novo), e um segundo `confirm()` com o primeiro aberto resolve o primeiro
 * com `false` em vez de deixá-lo pendurado.
 */
export type ConfirmOptions = {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Rótulo do botão enquanto `action` está pendente. */
  pendingLabel?: string;
  /** Quando true, o botão de confirmação fica em vermelho (ação destrutiva). */
  destructive?: boolean;
  /**
   * Se informado, o dialog não fecha no clique — espera esta Promise.
   * Re-throw para manter o dialog aberto após falha.
   */
  action?: () => void | Promise<void>;
  /** Só D4: o que acontece ao confirmar (lista no modo destrutivo). */
  consequences?: React.ReactNode[];
  /** Só D4: texto exato a digitar para liberar o botão (ação em massa). */
  typeToConfirm?: string;
  /** Só D4: modelo 2 sem lista (ícone de 48px, sem X, foco em Cancelar). */
  model2?: boolean;
  /** Só D4: texto depois da lista de consequências (ex.: "Não dá para desfazer."). */
  extra?: React.ReactNode;
  /** Só D4: ícone de contexto do modelo 2 (padrão: lixeira). */
  icon?: React.ReactNode;
  /** Só D4: X "Fechar" também no modelo 2. */
  closeButton?: boolean;
  /** Só D4: `warning` deixa o quadrado do ícone laranja (protótipo "Sair sem salvar?"); o botão segue vermelho. */
  tone?: "warning";
  /** Só D4: Cancelar cinza em janela não destrutiva (o padrão é sem fundo). */
  softCancel?: boolean;
};

type ConfirmState = ConfirmOptions & {
  resolve: (value: boolean) => void;
  turn: number;
};

let turnSeq = 0;

/** Texto do erro da action para a janela D4 (nunca vazio). */
function errorText(e: unknown): string {
  const m = e instanceof Error ? e.message.trim() : "";
  return m || "Não foi possível concluir. Tente de novo.";
}

export function useConfirm() {
  const d4 = useUiD4Active();
  const [state, setState] = React.useState<ConfirmState | null>(null);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const stateRef = React.useRef(state);
  const pendingRef = React.useRef(pending);
  stateRef.current = state;
  pendingRef.current = pending;

  const confirm = React.useCallback(
    (opts: ConfirmOptions): Promise<boolean> =>
      new Promise<boolean>((resolve) => {
        // D4: o confirm anterior ainda aberto não fica pendurado.
        if (d4) stateRef.current?.resolve(false);
        setPending(false);
        setError(null);
        setState({ ...opts, resolve, turn: ++turnSeq });
      }),
    [d4],
  );

  function handleClose(value: boolean) {
    if (pendingRef.current) return;
    const cur = stateRef.current;
    if (!cur) return;
    cur.resolve(value);
    setState(null);
  }

  async function handleConfirm() {
    const cur = stateRef.current;
    if (!cur || pendingRef.current) return;
    if (cur.action) {
      setPending(true);
      setError(null);
      let replaced = false;
      try {
        await cur.action();
        // D4: um confirm() novo entrou durante a action; o estado já é dele.
        replaced = d4 && stateRef.current !== cur;
        cur.resolve(true);
        if (!replaced) setState(null);
      } catch (e) {
        /* caller toasts; dialog stays open for retry or cancel */
        replaced = d4 && stateRef.current !== cur;
        if (d4 && !replaced) setError(errorText(e));
      } finally {
        if (!replaced) setPending(false);
      }
      return;
    }
    cur.resolve(true);
    setState(null);
  }

  const dialog = d4 ? (
    <ConfirmDialogD4
      open={!!state}
      title={state?.title ?? ""}
      description={state?.description}
      confirmLabel={state?.confirmLabel}
      cancelLabel={state?.cancelLabel}
      pendingLabel={state?.pendingLabel}
      destructive={state?.destructive}
      consequences={state?.consequences}
      typeToConfirm={state?.typeToConfirm}
      model2={state?.model2}
      extra={state?.extra}
      icon={state?.icon}
      closeButton={state?.closeButton}
      tone={state?.tone}
      softCancel={state?.softCancel}
      turn={state?.turn}
      pending={pending}
      error={error}
      onCancel={() => handleClose(false)}
      onConfirm={() => void handleConfirm()}
    />
  ) : (
    <AlertDialog
      open={!!state}
      onOpenChange={(o) => {
        if (!o) handleClose(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{state?.title}</AlertDialogTitle>
          {state?.description && (
            <AlertDialogDescription>{state.description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            disabled={pending}
            className={formDialogCancelClass}
            onClick={() => handleClose(false)}
          >
            {state?.cancelLabel ?? "Cancelar"}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={pending}
            onClick={() => void handleConfirm()}
            variant={state?.destructive ? "destructive" : "default"}
            className="rounded-full"
          >
            {pending
              ? (state?.pendingLabel ?? "Aguarde…")
              : (state?.confirmLabel ?? "Confirmar")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { confirm, dialog };
}
