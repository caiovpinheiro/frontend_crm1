"use client";

/** Liga o desenho do painel da ligação da nova interface ao softphone de sempre. Nenhuma chamada própria. */
import type { useSoftphone } from "../hooks/use-softphone";
import { CallDockD4, type CallDockState } from "./call-dock-d4";

type Softphone = ReturnType<typeof useSoftphone>;

function dockState({ status, callDirection }: Softphone): CallDockState {
  if (status === "call_held") return "hold";
  if (status === "call_active") return "live";
  return callDirection === "inbound" ? "incoming" : "ringing";
}

export function CallDockLiveD4({ softphone }: { softphone: Softphone }) {
  return (
    <CallDockD4
      state={dockState(softphone)}
      inbound={softphone.callDirection === "inbound"}
      muted={softphone.muted}
      durationMs={softphone.durationMs}
      number={softphone.remoteNumber ?? "Desconhecido"}
      onAnswer={softphone.answer}
      onHangup={softphone.hangup}
      onToggleMute={softphone.toggleMute}
      onToggleHold={softphone.toggleHold}
    />
  );
}
