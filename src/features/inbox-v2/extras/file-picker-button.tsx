"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { ButtonGlass, buttonGlassClassName } from "@/components/crm/button-glass";
import { useSendAttachment } from "@/features/inbox-v2/hooks";

/**
 * Botão "Anexar arquivo": abre o file picker do SO, faz upload via
 * /api/conversations/:id/attachments e invalida a lista de mensagens.
 *
 * Aceita 1 arquivo por vez (suficiente para o fluxo principal). Para
 * múltiplos, o usuário repete a ação — o backend WhatsApp não
 * aceita anexos múltiplos numa mesma mensagem nativamente.
 */
export function FilePickerButton({
  conversationId,
  children,
  className,
  accept,
  capture,
  onOpen,
  disabled,
  beforeSend,
  onBlocked,
  onStageFiles,
  sendFile,
  tip,
}: {
  conversationId: string | null;
  children: React.ReactNode;
  className?: string;
  accept?: string;
  /** Passado ao `<input capture>` — "environment"/"user" abrem a câmera direto em vez do seletor de arquivos. */
  capture?: "user" | "environment";
  /** Chamado antes de abrir o picker (ex.: fechar o menu que contém o botão). */
  onOpen?: () => void;
  disabled?: boolean;
  /** Se retornar false, o upload é abortado (ex.: confirmação de canal). */
  beforeSend?: () => boolean | Promise<boolean>;
  /** Chamado quando o picker é bloqueado (sessão encerrada, etc.). */
  onBlocked?: () => void;
  /**
   * Quando informado, os arquivos escolhidos NÃO são enviados aqui: vão
   * para o composer (preview + legenda) e saem no próximo envio. Permite
   * vários arquivos de uma vez.
   */
  onStageFiles?: (files: File[]) => void;
  /**
   * Destino próprio (ex.: grupo WhatsApp). Com ele o arquivo não vai para a
   * conversa do inbox; sem ele, nada muda.
   */
  sendFile?: (file: File, fileName: string) => Promise<unknown>;
  /** Nova interface: nome do botão só com ícone, mostrado também na dica. */
  tip?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const sendAttachment = useSendAttachment(conversationId);
  const [customPending, setCustomPending] = useState(false);
  const sendPending = sendFile ? customPending : sendAttachment.isPending;
  const hasTarget = Boolean(conversationId) || Boolean(sendFile);

  function openPicker() {
    if (!hasTarget) {
      toast.error("Selecione uma conversa antes de anexar");
      return;
    }
    if (disabled) {
      onBlocked?.();
      return;
    }
    // Abre o picker antes de onOpen — se onOpen fechar o menu pai,
    // o <input> seria desmontado e o click não dispararia.
    ref.current?.click();
    queueMicrotask(() => onOpen?.());
  }

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    const file = files[0];
    if (!file) return;
    e.target.value = ""; // permite reanexar o mesmo arquivo depois
    if (disabled) {
      onBlocked?.();
      return;
    }
    if (onStageFiles) {
      // Confirmação de canal e envio acontecem no composer, ao enviar.
      onStageFiles(files);
      return;
    }
    if (beforeSend) {
      const ok = await beforeSend();
      if (!ok) return;
    }
    if (sendFile) {
      setCustomPending(true);
      try {
        await sendFile(file, file.name);
      } catch (err) {
        toast.error(err instanceof Error && err.message ? err.message : "Falha ao enviar anexo");
      } finally {
        setCustomPending(false);
      }
      return;
    }
    sendAttachment.mutate(
      { file, fileName: file.name },
      {
        onSuccess: () => toast.success("Anexo enviado"),
        onError: (err) => toast.error(err.message || "Falha ao enviar anexo"),
      },
    );
  }

  const off = sendPending || !hasTarget || !!disabled;

  return (
    <>
      <input
        ref={ref}
        type="file"
        accept={accept}
        capture={capture}
        multiple={!!onStageFiles && !capture}
        onChange={handleChange}
        className="hidden"
        aria-hidden
      />
      {tip ? (
        // Mesmo desenho do ButtonGlass, sem a dica própria dele: com o botão desligado seriam duas.
        <D4Tip label={tip}>
          <button
            type="button"
            data-d4-variant="icon"
            className={buttonGlassClassName({ variant: "icon", size: "icon", className })}
            aria-label={tip}
            onClick={openPicker}
            disabled={off}
          >
            {children}
          </button>
        </D4Tip>
      ) : (
        <ButtonGlass type="button" variant="icon" size="icon" className={className} onClick={openPicker} disabled={off}>
          {children}
        </ButtonGlass>
      )}
    </>
  );
}
