"use client";

import { IconCheck, IconCircleCheck, IconClock, IconLoader2, IconQrcode, IconRefresh } from "@tabler/icons-react";

import { D4Callout } from "@/components/crm/d4";
import { FormDialog } from "@/components/ui/form-dialog";
import { formatPhoneText } from "@/components/crm/d4";

import type { ApiChannel } from "./types";

/**
 * Reconectar WhatsApp por QR Code na nova interface (protótipo d4-s2.js `qrDialog`).
 * Só desenha: a busca do código, a conferência do status e o pedido de um código novo
 * são os do `WhatsappQrModal`.
 */
export function WhatsappQrD4({
  channel,
  open,
  onOpenChange,
  qrCode,
  error,
  expired,
  success,
  secondsLeft,
  regenerating,
  checking,
  notYet,
  onRegenerate,
  onRetry,
  onCheck,
}: {
  channel: ApiChannel | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  qrCode: string | null;
  error: string | null;
  expired: boolean;
  success: boolean;
  secondsLeft: number;
  regenerating: boolean;
  /** "Já li o código" em andamento. */
  checking: boolean;
  /** Conferiu e o servidor ainda não vê o canal conectado. */
  notYet: boolean;
  onRegenerate: () => void;
  onRetry: () => void;
  onCheck: () => void;
}) {
  const phone = channel?.phoneNumber ? (formatPhoneText(channel.phoneNumber) ?? channel.phoneNumber) : null;
  /** Canal que nunca conectou: não há o que "voltar" nem conversa antiga. */
  const first = !channel?.lastConnectedAt && !phone;
  const wait = regenerating || (!qrCode && !expired && !error) ? "Gerando o código…" : checking ? "Verificando a conexão…" : null;
  const showCode = Boolean(qrCode) && !expired && !error;

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={first ? `Conectar ${channel?.name ?? "WhatsApp"}` : `Reconectar ${channel?.name ?? ""}`}
      description={first ? "Leia o código com o celular para receber as mensagens na Inbox." : "Leia o código com o celular para voltar a receber mensagens."}
      footer={
        success ? undefined : (
          <>
            <button
              type="button"
              className="d4-btn d4-cj-qrbtn"
              data-variant="ghost"
              disabled={!expired || regenerating}
              title={expired ? undefined : "Disponível quando o código atual vencer"}
              onClick={onRegenerate}
            >
              <IconRefresh aria-hidden />
              Gerar novo código
            </button>
            <button type="button" className="d4-btn" data-variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="d4-btn d4-btn-primary d4-cj-qrbtn"
              data-autofocus
              disabled={!showCode || checking || regenerating}
              onClick={onCheck}
            >
              <IconCheck aria-hidden />
              Já li o código
            </button>
          </>
        )
      }
    >
      <div className="d4-cj-qr">
        {success ? (
          <D4Callout tone="success" icon={IconCircleCheck} title="WhatsApp conectado">
            Esta janela fecha sozinha em instantes.
          </D4Callout>
        ) : (
          <>
            {error ? (
              <D4Callout
                tone="danger"
                title="Não foi possível carregar o código"
                actions={
                  <button type="button" className="d4-btn" onClick={onRetry}>
                    Tentar de novo
                  </button>
                }
              >
                {error}
              </D4Callout>
            ) : expired ? (
              <D4Callout tone="warning" title="O código venceu">
                Gere um novo código e leia com o celular.
              </D4Callout>
            ) : notYet ? (
              <D4Callout tone="warning" title="Ainda não conectou">
                Se você já leu o código, aguarde alguns segundos. A janela avisa quando conectar.
              </D4Callout>
            ) : null}
            <div className="d4-cj-qrgrid">
              <div className="d4-cj-qrbox" data-busy={wait ? "" : undefined}>
                {showCode ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={qrCode ?? ""} alt={`QR Code para conectar ${channel?.name ?? "o WhatsApp"}`} width={184} height={184} />
                ) : null}
                {!showCode && !wait ? <IconQrcode className="d4-cj-qroff" aria-hidden /> : null}
                {wait ? (
                  <p className="d4-cj-qrwait" role="status">
                    <IconLoader2 className="animate-spin" aria-hidden />
                    <span>{wait}</span>
                  </p>
                ) : null}
              </div>
              <ol className="d4-cj-qrsteps">
                <li>
                  <span className="d4-cj-qrn" aria-hidden>
                    1
                  </span>
                  <span>
                    Abra o WhatsApp no celular{phone ? <> do número <strong>{phone}</strong></> : null}.
                  </span>
                </li>
                <li>
                  <span className="d4-cj-qrn" aria-hidden>
                    2
                  </span>
                  <span>
                    Toque em <strong>Mais opções</strong> e em <strong>Aparelhos conectados</strong>.
                  </span>
                </li>
                <li>
                  <span className="d4-cj-qrn" aria-hidden>
                    3
                  </span>
                  <span>
                    Toque em <strong>Conectar um aparelho</strong> e aponte a câmera para o código.
                  </span>
                </li>
              </ol>
            </div>
            {first && !showCode ? null : <p className="d4-cj-qrhint">
              <IconClock aria-hidden />
              <span>
                {showCode ? (
                  <>
                    O código vale <span className="d4-num">{secondsLeft}</span> segundos.{" "}
                  </>
                ) : null}
                {first ? "Se fechar sem ler, conecte depois pelo cartão do canal." : "As conversas antigas continuam aqui depois de reconectar."}
              </span>
            </p>}
          </>
        )}
      </div>
    </FormDialog>
  );
}
