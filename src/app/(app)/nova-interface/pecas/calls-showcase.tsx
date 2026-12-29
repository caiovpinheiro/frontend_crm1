"use client";

/** Peças da ligação com dados fixos e funções vazias: aqui nada disca nem fala com o servidor. */
import * as React from "react";

import { CallDockD4, type CallDockD4Props } from "@/features/softphone/components/call-dock-d4";

const nothing = () => {};
const DOCK: CallDockD4Props = {
  state: "live",
  muted: false,
  durationMs: 83_000,
  number: "+5511900000001",
  onAnswer: nothing,
  onHangup: nothing,
  onToggleMute: nothing,
  onToggleHold: nothing,
  inline: true,
};

/** Os estados do painel; `float` mostra um deles flutuando, como na ligação de verdade. */
export function CallDockShowcase() {
  const [float, setFloat] = React.useState(false);
  return (
    <>
      <CallDockD4 {...DOCK} state="ringing" durationMs={0} />
      <CallDockD4 {...DOCK} />
      <CallDockD4 {...DOCK} state="hold" number="+5585900000004" />
      <CallDockD4 {...DOCK} state="incoming" inbound durationMs={0} />
      <button type="button" className="d4-btn" aria-pressed={float} onClick={() => setFloat((v) => !v)}>
        {float ? "Fechar painel flutuante" : "Mostrar painel flutuante"}
      </button>
      {float ? <CallDockD4 {...DOCK} inline={false} onHangup={() => setFloat(false)} /> : null}
    </>
  );
}
