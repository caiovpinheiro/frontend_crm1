"use client";

import { SignatureControl } from "./signature-control";
import { useComposerSignature } from "./use-composer-signature";

/**
 * Nova interface (D4): a assinatura do agente sai da linha do composer e vai
 * para o ⋯ do cabeçalho da conversa (decisão do dono). Mesmo controle e mesmo
 * armazenamento do composer; as duas instâncias se sincronizam pelo evento
 * de `useComposerSignature`.
 */
export function SignatureMenuRow({
  agentName,
  signatureAllowed,
  signatureEditable,
}: {
  agentName: string;
  signatureAllowed: boolean;
  signatureEditable: boolean;
}) {
  const signature = useComposerSignature({ agentName, signatureAllowed });
  if (!signatureAllowed) return null;
  return (
    <div className="d4-ix-sig" role="group" aria-label="Assinatura">
      <span className="d4-ix-sig-l">Assinatura</span>
      <SignatureControl
        signature={signature}
        agentName={agentName}
        signatureEditable={signatureEditable}
      />
    </div>
  );
}
