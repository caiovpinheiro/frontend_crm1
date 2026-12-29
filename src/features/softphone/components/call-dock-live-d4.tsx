"use client";

/** Liga o painel da ligação da nova interface ao softphone de sempre. Montado só durante a ligação. */
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import { fetchContacts } from "@/features/directory-v2/api";

import type { useSoftphone } from "../hooks/use-softphone";
import { recallCallTarget, type CallPerson } from "../lib/call-target";
import { parseSavedNumber } from "../lib/dial-number";
import { CallDockD4, type CallDockState } from "./call-dock-d4";

type Softphone = ReturnType<typeof useSoftphone>;

function dockState({ status, callDirection }: Softphone): CallDockState {
  if (status === "call_held") return "hold";
  if (status === "call_active") return "live";
  return callDirection === "inbound" ? "incoming" : "ringing";
}

export function CallDockLiveD4({ softphone }: { softphone: Softphone }) {
  const { remoteNumber } = softphone;
  const number = parseSavedNumber(remoteNumber);
  const known = recallCallTarget(number?.e164);
  const e164 = number?.e164 ?? "";
  // Ligação que não saiu do discador (recebida, card, lista): procura o contato pelo número.
  const found = useQuery({
    queryKey: ["softphone", "call-contact", e164],
    queryFn: async (): Promise<CallPerson | null> => {
      const digits = e164.replace(/^\+(55)?/, "");
      const { items } = await fetchContacts({ search: digits, perPage: 5 });
      const c = items.find((i) => parseSavedNumber(i.phone)?.e164 === e164);
      return c ? { id: c.id, name: c.name, avatarUrl: c.avatarUrl ?? null, company: c.company?.name ?? null } : null;
    },
    enabled: !!number && !known,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  return (
    <CallDockD4
      state={dockState(softphone)}
      muted={softphone.muted}
      durationMs={softphone.durationMs}
      number={number?.display ?? remoteNumber ?? "Desconhecido"}
      // Busca que falhou fica como "não se sabe": não dá para dizer que está fora da base.
      person={known ?? (number ? found.data : null)}
      personFailed={found.isError}
      onAnswer={softphone.answer}
      onHangup={softphone.hangup}
      onToggleMute={softphone.toggleMute}
      onToggleHold={softphone.toggleHold}
      onTone={softphone.sendDtmf}
      onSaveContact={() => toast.info("Depois de encerrar, crie o contato com este número em Contatos.")}
    />
  );
}

/**
 * Discagem que não completou: o softphone só guarda o erro, e o painel some sem dizer nada.
 * Na nova interface, avisa. O microfone negado já tem aviso próprio e nem chega a "chamando".
 */
export function useDialFailureNoticeD4({ status, callDirection, error }: Softphone, active: boolean) {
  const dialing = React.useRef(false);
  React.useEffect(() => {
    const was = dialing.current;
    dialing.current = status === "call_ringing" && callDirection === "outbound";
    if (active && was && !dialing.current && error) {
      toast.error("A ligação não foi completada. Tente de novo; se continuar, avise quem cuida da telefonia.");
    }
  }, [active, status, callDirection, error]);
}
