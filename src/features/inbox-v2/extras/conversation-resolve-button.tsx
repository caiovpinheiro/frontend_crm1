"use client";

import { useEffect, useRef } from "react";
import { IconCircleCheck, IconCornerUpLeft, IconRotateClockwise } from "@tabler/icons-react";

import { cn } from "@/lib/utils";
import { RequirePermission } from "@/components/auth/require-permission";
import { TooltipGlass } from "@/components/crm/tooltip-glass";

import { useResolveConversationFlow } from "./use-resolve-conversation-flow";
import { D4Tip } from "@/components/crm/d4/d4-tip";

/**
 * Botão dedicado "Encerrar / Reabrir conversa" — usado na barra do composer.
 * Só ícone + TooltipGlass: Encerrar verde, Reabrir roxo.
 */
export function ConversationResolveButton({
  conversationId,
  isResolved,
  departmentId,
  assignedToId,
  requireTabulationOnClose,
  onReopenNewConversation,
  onResolved,
  onFollowedUp,
  contactId,
  contactName,
  dealId,
  disabled,
  variant,
  openRequest = 0,
}: {
  conversationId: string | null;
  isResolved?: boolean;
  departmentId?: string | null;
  assignedToId?: string | null;
  requireTabulationOnClose?: boolean;
  onReopenNewConversation?: (newConversationId: string) => void;
  /** Após Encerrar — atualiza sticky/status local sem refetch do id. */
  onResolved?: (conversationId: string) => void;
  onFollowedUp?: (conversationId: string) => void;
  contactId?: string | null;
  contactName?: string | null;
  dealId?: string | null;
  disabled?: boolean;
  /** Nova interface (D4): botão com rótulo do cabeçalho da conversa (protótipo `ix-resolve`). */
  variant?: "d4";
  /** D4: cada incremento faz o mesmo que o clique (item "Encerrar conversa" do "⋯"). */
  openRequest?: number;
}) {
  const { handleToggleResolve, toggleResolve, dialogs } =
    useResolveConversationFlow({
      conversationId,
      isResolved,
      departmentId,
      assignedToId,
      requireTabulationOnClose,
      contactId,
      contactName,
      dealId,
      onReopenNewConversation,
      onResolved,
      onFollowedUp,
    });

  const blocked = disabled || !conversationId || toggleResolve.isPending;
  const lastRequest = useRef(openRequest);
  useEffect(() => {
    if (openRequest === lastRequest.current) return;
    lastRequest.current = openRequest;
    if (!blocked) handleToggleResolve();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openRequest]);

  const label = isResolved ? "Reabrir conversa" : "Encerrar conversa";

  if (variant === "d4") {
    return (
      <RequirePermission permission="conversation:resolve">
        <>
          <D4Tip label={label}>
          <button
            type="button"
            className="d4-btn d4-ix-resolve"
            onClick={handleToggleResolve}
            disabled={disabled || !conversationId || toggleResolve.isPending}
          >
            {isResolved ? (
              <IconCornerUpLeft aria-hidden="true" />
            ) : (
              <IconCircleCheck aria-hidden="true" />
            )}
            <span className="d4-ix-resolve-x">{isResolved ? "Reabrir" : "Encerrar"}</span>
            <span className="d4-sr"> conversa</span>
          </button>
          </D4Tip>
          {dialogs}
        </>
      </RequirePermission>
    );
  }

  return (
    <RequirePermission permission="conversation:resolve">
      <>
        <TooltipGlass label={label} side="top">
          <button
            type="button"
            onClick={handleToggleResolve}
            disabled={disabled || !conversationId || toggleResolve.isPending}
            aria-label={label}
            className={cn(
              "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-white transition-all disabled:opacity-50",
              isResolved
                ? "bg-violet-600 shadow-[0_2px_8px_rgba(124,58,237,0.35)] hover:bg-violet-500"
                : "bg-[color-mix(in_srgb,var(--color-success)_92%,transparent)] shadow-[0_2px_8px_rgba(16,185,129,0.35)] hover:brightness-95",
            )}
          >
            {isResolved ? (
              <IconRotateClockwise size={15} stroke={2.2} />
            ) : (
              <IconCircleCheck size={15} stroke={2.2} />
            )}
          </button>
        </TooltipGlass>
        {dialogs}
      </>
    </RequirePermission>
  );
}
