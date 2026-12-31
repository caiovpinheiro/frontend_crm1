"use client";

import * as React from "react";
import { IconAlertTriangle, IconTrash } from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";

/**
 * Confirmação da nova interface (D4). Só apresentação: quem decide, chama a
 * `action` e guarda a Promise são os hooks (`useConfirm` de confirm-dialog e de
 * hooks/use-confirm). Não busca, não grava e não conhece permissão.
 *
 * Dois modelos, como no protótipo:
 * - modelo 1, simples (sem `consequences` e sem `typeToConfirm`; d4-ag.js
 *   `confirmDlg`, "Excluir agente?"): X "Fechar" no canto, título, texto,
 *   Cancelar e Confirmar. Destrutivo: ícone no quadrado vermelho à esquerda.
 *   - não destrutivo: Cancelar sem fundo, Confirmar primário, clique fora fecha;
 *   - destrutivo: `role="alertdialog"`, Cancelar com fundo e foco inicial nele,
 *     botão vermelho, clique fora não fecha (Esc, X e Cancelar fecham).
 * - modelo 2, com lista do que acontece (`consequences`) ou com `typeToConfirm`
 *   (d4-s2.js `confirmDlg`): ícone de contexto no quadrado vermelho de 48px à
 *   esquerda do título, sem X, lista, foco inicial em Cancelar,
 *   `role="alertdialog"`, clique fora não fecha. Com `typeToConfirm`, o botão só
 *   libera quando o texto digitado é igual ao pedido.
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
  /** O que acontece ao confirmar (uma frase por item). Leva ao modelo 2. */
  consequences?: React.ReactNode[];
  /** Texto exato a digitar para liberar a confirmação (ação em massa). */
  typeToConfirm?: string;
  /** Ação em andamento: botões travados e a janela não fecha. */
  pending?: boolean;
  /** Erro da ação (texto). Fica dentro da janela; confirmar de novo tenta outra vez. */
  error?: string | null;
  /** Força o modelo 2 sem lista (ex.: "Sair de todas", quando não há a lista de sessões). */
  model2?: boolean;
  /** Ícones dos itens de `consequences`, na mesma ordem: o quadro da lista fica cinza (protótipo `.s2-affected`, "Excluir a tag?"). */
  consequenceIcons?: React.ReactNode[];
  /** Ícone do quadrado (padrão: lixeira quando o botão exclui, remove ou apaga; triângulo nos demais). Ex.: sair, escudo. */
  icon?: React.ReactNode;
  /** Modelo 2 com o X "Fechar" no canto (protótipo "Excluir o segmento?"). */
  closeButton?: boolean;
  /** Conteúdo extra entre a lista de consequências e o texto a digitar. */
  extra?: React.ReactNode;
  /** Botão extra no rodapé, entre Cancelar e Confirmar (ex.: "Arquivar"). */
  footerExtra?: React.ReactNode;
  /** Quadrado laranja no lugar do vermelho (protótipo d4-s1.js `dlg-s1-perm`). Em "Descartar…" já é o padrão. */
  tone?: "warning";
  /** Cancelar cinza em janela não destrutiva (protótipo d4-ag.js `confirmDlg`). O padrão é sem fundo. */
  softCancel?: boolean;
  /** Largura da janela: `sm` (padrão) ou `md`. */
  size?: "sm" | "md";
  /** Nome da lista para leitor de tela. */
  listLabel?: string;
  /** Muda a cada confirm() novo: zera o texto digitado quando um segundo confirm() troca o conteúdo. */
  turn?: number;
  /** Clique no fundo fecha? Padrão: só na janela não destrutiva e sem lista. */
  dismissOnOutside?: boolean;
  /** Com a ação em andamento, Esc e X ainda fecham (a ação segue). Padrão: não fecham. */
  closeWhilePending?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialogD4(props: ConfirmDialogD4Props) {
  const listed = (props.consequences?.length ?? 0) > 0 || !!props.typeToConfirm || !!props.model2;
  const strict = !!props.destructive || listed;
  return (
    <Dialog
      open={props.open}
      onOpenChange={(o) => {
        if (!o) props.onCancel();
      }}
      busy={props.pending && !props.closeWhilePending}
      dismissOnOutside={props.dismissOnOutside ?? !strict}
    >
      <DialogContent
        size={props.size ?? "sm"}
        role={strict ? "alertdialog" : undefined}
        data-d4-confirm={listed ? "list" : "simple"}
      >
        <ConfirmBody key={props.turn} {...props} strict={strict} listed={listed} />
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
  listed,
  consequenceIcons,
  icon,
  extra,
  closeButton,
  footerExtra,
  tone,
  softCancel,
  listLabel = "O que acontece ao confirmar",
  onCancel,
  onConfirm,
}: ConfirmDialogD4Props & { strict: boolean; listed: boolean }) {
  const [typed, setTyped] = React.useState("");
  const inputId = React.useId();
  const unlocked = !typeToConfirm || typed.trim() === typeToConfirm;
  const items = consequences ?? [];
  const mark = icon ?? (/exclu|remov|apag/i.test(confirmLabel) ? <IconTrash size={24} stroke={2} /> : <IconAlertTriangle size={24} stroke={2} />);

  // Descartar o que não foi salvo (protótipo "Sair sem salvar?"): quadrado laranja em todas as telas; o botão segue vermelho.
  const markTone = tone ?? (destructive && /^descartar/i.test(confirmLabel) ? "warning" : undefined);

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
        {strict ? (
          <div data-d4-part="confirm-stack">
            <span data-d4-part="confirm-ic" data-d4-tone={markTone} aria-hidden="true">
              {mark}
            </span>
            <div data-d4-part="confirm-text">{heading}</div>
          </div>
        ) : (
          heading
        )}
      </DialogHeader>

      {listed && !closeButton ? null : (
        // Modelo 1: X do protótipo. Fecha como Cancelar; travado enquanto a ação roda (busy).
        <DialogClose />
      )}

      {items.length > 0 ? (
        <ul data-d4-part="confirm-list" data-d4-tone={consequenceIcons ? "neutral" : undefined} aria-label={listLabel}>
          {items.map((item, i) => (
            // Protótipo: o triângulo fica só nos itens da lista (d4.html .confirm-list).
            <li key={i}>
              {consequenceIcons?.[i] ?? <IconAlertTriangle size={16} stroke={2} aria-hidden="true" />}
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
          className="d4-btn-p"
          // Destrutivo: Cancelar com fundo (não some ao lado do botão de perigo) e foco inicial nele.
          data-d4-role={strict ? undefined : softCancel ? "cancel-soft" : "cancel"}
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
          className="d4-btn-p"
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
