"use client";

import * as React from "react";
import { IconAlertTriangle } from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Confirmação da nova interface (D4). Só apresentação: quem decide, chama a
 * `action` e guarda a Promise são os hooks (`useConfirm` de confirm-dialog e de
 * hooks/use-confirm). Não busca, não grava e não conhece permissão.
 *
 * Modos:
 * - simples: janela `sm`, `[Cancelar sem fundo][Confirmar]`;
 * - destrutivo (`destructive`): `role="alertdialog"`, sem X, ícone de perigo,
 *   lista `consequences`, foco inicial em Cancelar, clique fora não fecha;
 * - em massa (`typeToConfirm`): como o destrutivo, e o botão só libera quando o
 *   texto digitado é igual ao pedido;
 * - `plain`: como o protótipo, sem ícone e com X no canto (o resto do modo fica igual).
 *
 * Atenção ao ciclo de import (dialog → dialog-discard → confirm-dialog → este →
 * dialog): nada daqui usa `Dialog*` na carga do módulo, só dentro de função.
 */
export type ConfirmDialogD4Props = {
  open: boolean;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Rótulo do botão de confirmar enquanto a ação roda. */
  pendingLabel?: string;
  destructive?: boolean;
  /** O que acontece ao confirmar (uma frase por item). Só aparece no modo destrutivo. */
  consequences?: React.ReactNode[];
  /** Texto exato a digitar para liberar a confirmação (ação em massa). */
  typeToConfirm?: string;
  /** Ação em andamento: botões travados e a janela não fecha. */
  pending?: boolean;
  /** Erro da ação (texto). Fica dentro da janela; confirmar de novo tenta outra vez. */
  error?: string | null;
  /** Como a confirmação do protótipo (`confirmDlg`): sem ícone de perigo e com X no canto. */
  plain?: boolean;
  /** Ícone do destaque no modo destrutivo (padrão: triângulo de perigo). */
  icon?: React.ReactNode;
  /** Conteúdo extra entre a lista de consequências e o texto a digitar. */
  extra?: React.ReactNode;
  /** Botão extra no rodapé, entre Cancelar e Confirmar (ex.: "Arquivar"). */
  footerExtra?: React.ReactNode;
  /** Muda a cada confirm() novo: zera o texto digitado quando um segundo confirm() troca o conteúdo. */
  turn?: number;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialogD4(props: ConfirmDialogD4Props) {
  const strict = !!props.destructive || !!props.typeToConfirm;
  return (
    <Dialog
      open={props.open}
      onOpenChange={(o) => {
        if (!o) props.onCancel();
      }}
      busy={props.pending}
      dismissOnOutside={!strict}
    >
      <DialogContent size="sm" role={strict ? "alertdialog" : undefined} data-d4-confirm={strict ? "strict" : "simple"}>
        <ConfirmBody key={props.turn} {...props} strict={strict} />
      </DialogContent>
    </Dialog>
  );
}

function ConfirmBody({
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  pendingLabel = "Aguarde…",
  destructive,
  consequences,
  typeToConfirm,
  pending = false,
  error,
  strict,
  plain,
  icon,
  extra,
  footerExtra,
  onCancel,
  onConfirm,
}: ConfirmDialogD4Props & { strict: boolean }) {
  const [typed, setTyped] = React.useState("");
  const inputId = React.useId();
  const unlocked = !typeToConfirm || typed.trim() === typeToConfirm;
  const items = strict ? (consequences ?? []) : [];

  const confirm = () => {
    if (pending || !unlocked) return;
    onConfirm();
  };

  const heading = (
    <>
      <DialogTitle>{title}</DialogTitle>
      {description ? <DialogDescription>{description}</DialogDescription> : null}
    </>
  );

  return (
    <>
      <DialogHeader>
        {strict && !plain ? (
          <div data-d4-part="confirm-stack">
            <span data-d4-part="confirm-ic" aria-hidden="true">
              {icon ?? <IconAlertTriangle size={24} stroke={2} />}
            </span>
            <div data-d4-part="confirm-text">{heading}</div>
          </div>
        ) : (
          heading
        )}
      </DialogHeader>
      {plain ? <DialogClose /> : null}

      {items.length > 0 ? (
        <ul data-d4-part="confirm-list" aria-label="O que acontece ao confirmar">
          {items.map((item, i) => (
            <li key={i}>
              <IconAlertTriangle size={16} stroke={2} aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {extra}

      {typeToConfirm ? (
        <div data-d4-part="confirm-type">
          <label htmlFor={inputId}>
            Para confirmar, digite <strong>{typeToConfirm}</strong>
          </label>
          <input
            id={inputId}
            type="text"
            value={typed}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            readOnly={pending}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                confirm();
              }
            }}
          />
        </div>
      ) : null}

      {error ? (
        <p data-d4-part="confirm-error" role="alert">
          <IconAlertTriangle size={16} stroke={2} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}

      <DialogFooter>
        <ButtonGlass
          type="button"
          variant="glass"
          // Destrutivo: Cancelar com fundo (não some ao lado do botão de perigo) e foco inicial nele.
          data-d4-role={strict ? undefined : "cancel"}
          data-autofocus={strict ? "" : undefined}
          aria-disabled={pending || undefined}
          onClick={() => {
            if (!pending) onCancel();
          }}
        >
          {cancelLabel}
        </ButtonGlass>
        {footerExtra}
        <ButtonGlass
          type="button"
          variant={destructive ? "danger" : "primary"}
          aria-disabled={pending || !unlocked || undefined}
          aria-busy={pending || undefined}
          onClick={confirm}
        >
          {pending ? pendingLabel : confirmLabel}
        </ButtonGlass>
      </DialogFooter>
    </>
  );
}
