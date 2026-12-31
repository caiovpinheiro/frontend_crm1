"use client";

import * as React from "react";
import { IconX } from "@tabler/icons-react";
import { toast } from "sonner";

import { useTopDialogNode } from "@/components/ui/top-dialog";

export type D4NoticeTone = "info" | "success" | "warning" | "error" | "loading";

export interface D4NoticeProps {
  title: string;
  description?: React.ReactNode;
  /** Cor e ícone do aviso, os mesmos do `toast.*`. */
  tone: D4NoticeTone;
  /** Ícone próprio (ou avatar) no lugar do ícone do tom. Não vale em `loading`. */
  icon?: React.ReactNode;
  action?: { label: string; onClick: () => void; disabled?: boolean };
  /** O aviso inteiro abre algo (conversa, tarefa). */
  onOpen?: () => void;
  /** Nome do botão que cobre o aviso; padrão, o título. */
  openLabel?: string;
  openDisabled?: boolean;
  /** Com função, mostra o X. Quem usa tira o aviso da tela (ou não). */
  onClose?: () => void;
  closeLabel?: string;
  closeDisabled?: boolean;
  /** Mouse ou foco entrou (true) / saiu (false): para quem conta o próprio prazo. */
  onHold?: (holding: boolean) => void;
}

/**
 * Aviso que vive enquanto o componente estiver montado, no MESMO Toaster da D4 (`D4Toaster`):
 * mesma superfície, mesmo lugar e a mesma fila, então nunca cobre outro aviso. O prazo, o fechar
 * e a ação são de quem usa; aqui só há desenho. Para aviso simples continue com `toast.*`.
 *
 * Com uma janela aberta ele espera ela fechar: em produção esses avisos ficam atrás da janela, sem
 * clique, e na frente dela levariam a pessoa para outra tela com o formulário aberto.
 */
export function D4Notice(props: D4NoticeProps) {
  return useTopDialogNode() ? null : <PublishedNotice {...props} />;
}

let seq = 0;

function PublishedNotice(props: D4NoticeProps) {
  const latest = React.useRef(props);
  const shownId = React.useRef<string | null>(null);

  // Um id por montagem: reaproveitar o id de um aviso que está saindo faz o sonner apagar o novo.
  // No próximo tick, porque o Toaster pode estar montando agora e não recebe o que veio antes dele.
  React.useEffect(() => {
    const id = `d4-notice-${++seq}`;
    const timer = window.setTimeout(() => {
      shownId.current = id;
      publish(id, latest);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (shownId.current) toast.dismiss(shownId.current);
      shownId.current = null;
    };
  }, []);

  React.useEffect(() => {
    latest.current = props;
    if (shownId.current) publish(shownId.current, latest);
  });

  return null;
}

function publish(id: string, latest: React.RefObject<D4NoticeProps>) {
  const { title, description, tone, icon, action, onOpen, openLabel, openDisabled, onClose, closeLabel = "Fechar aviso", closeDisabled } = latest.current;
  toast[tone](<NoticeTitle latest={latest} title={title} opens={Boolean(onOpen)} openLabel={openLabel} openDisabled={openDisabled} />, {
    id,
    description,
    icon,
    duration: Infinity,
    // Quem fecha é o dono do aviso: sem arrastar para fora.
    dismissible: false,
    action:
      action || onClose ? (
        <>
          {action ? (
            <button type="button" data-button="" disabled={action.disabled} onClick={() => latest.current.action?.onClick()}>
              {action.label}
            </button>
          ) : null}
          {onClose ? (
            <button type="button" data-close-button="" aria-label={closeLabel} disabled={closeDisabled} onClick={() => latest.current.onClose?.()}>
              <IconX aria-hidden />
            </button>
          ) : null}
        </>
      ) : undefined,
  });
}

type NoticeTitleProps = Pick<D4NoticeProps, "title" | "openLabel" | "openDisabled"> & {
  latest: React.RefObject<D4NoticeProps>;
  opens: boolean;
};

function NoticeTitle({ latest, title, opens, openLabel, openDisabled }: NoticeTitleProps) {
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    const box = ref.current?.closest<HTMLElement>("[data-sonner-toast]");
    if (!box) return;
    let holding = false;
    const hold = (on: boolean) => {
      holding = on;
      latest.current.onHold?.(on);
    };
    const mouse = (on: boolean) => (e: PointerEvent) => {
      if (e.pointerType === "mouse") hold(on);
    };
    const enter = mouse(true);
    const leave = mouse(false);
    const focus = (on: boolean) => (e: FocusEvent) => {
      if (!box.contains(e.relatedTarget as Node | null)) hold(on);
    };
    const focusIn = focus(true);
    const focusOut = focus(false);
    box.addEventListener("pointerenter", enter);
    box.addEventListener("pointerleave", leave);
    box.addEventListener("focusin", focusIn);
    box.addEventListener("focusout", focusOut);
    return () => {
      box.removeEventListener("pointerenter", enter);
      box.removeEventListener("pointerleave", leave);
      box.removeEventListener("focusin", focusIn);
      box.removeEventListener("focusout", focusOut);
      // Saiu da tela com o mouse em cima (abriu uma janela): o prazo volta a correr.
      if (holding) latest.current.onHold?.(false);
    };
  }, [latest]);

  return (
    <span ref={ref} data-d4-part="notice">
      {opens ? (
        <button
          type="button"
          className="d4-notice-open"
          aria-label={openLabel}
          disabled={openDisabled}
          onClick={() => latest.current.onOpen?.()}
        >
          {title}
        </button>
      ) : (
        title
      )}
    </span>
  );
}
