"use client";

/** Peças da ligação com dados fixos e funções vazias: aqui nada disca nem fala com o servidor. */
import * as React from "react";
import { toast } from "sonner";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { CallDockD4, type CallDockD4Props } from "@/features/softphone/components/call-dock-d4";
import { CallTabulationD4 } from "@/features/softphone/components/call-tabulation-d4";
import { DialerViewD4, type DialPerson } from "@/features/softphone/components/dialer-view-d4";

const person = (id: string, name: string, company: string, e164: string, display: string): DialPerson => ({ id, name, company, avatarUrl: null, number: { e164, display } });
const PEOPLE = [
  person("demo-1", "Mariana Rocha", "Clínica Vida Plena", "+5511900000001", "+55 (11) 90000-0001"),
  person("demo-2", "Rafael Nogueira", "Construtora Horizonte", "+5521900000002", "+55 (21) 90000-0002"),
  person("demo-3", "Camila Duarte", "Studio Aurora", "+5531900000003", "+55 (31) 90000-0003"),
];

const nothing = () => {};
const DOCK: CallDockD4Props = {
  state: "live",
  muted: false,
  durationMs: 83_000,
  number: "+55 (11) 90000-0001",
  person: PEOPLE[0],
  onAnswer: nothing,
  onHangup: nothing,
  onToggleMute: nothing,
  onToggleHold: nothing,
  onTone: nothing,
  onSaveContact: nothing,
  inline: true,
};

/** Os estados do painel; `float` mostra um deles flutuando, como na ligação de verdade. */
export function CallDockShowcase() {
  const [float, setFloat] = React.useState(false);
  return (
    <>
      <CallDockD4 {...DOCK} state="ringing" durationMs={0} />
      <CallDockD4 {...DOCK} />
      <CallDockD4 {...DOCK} state="hold" person={null} number="+55 (85) 90000-0004" />
      <CallDockD4 {...DOCK} state="incoming" durationMs={0} />
      <button type="button" className="d4-btn" aria-pressed={float} onClick={() => setFloat((v) => !v)}>
        {float ? "Fechar painel flutuante" : "Mostrar painel flutuante"}
      </button>
      {float ? <CallDockD4 {...DOCK} inline={false} onHangup={() => setFloat(false)} /> : null}
    </>
  );
}

export function CallWindowsShowcase() {
  const [open, setOpen] = React.useState<"dial" | "blocked" | "tab" | null>(null);
  const [query, setQuery] = React.useState("");
  const close = (next: boolean) => {
    if (!next) setOpen(null);
  };
  const q = query.trim().toLowerCase();
  return (
    <>
      <button type="button" className="d4-btn" onClick={() => setOpen("dial")}>
        Abrir discador
      </button>
      <button type="button" className="d4-btn" onClick={() => setOpen("blocked")}>
        Abrir discador sem ramal
      </button>
      <button type="button" className="d4-btn" onClick={() => setOpen("tab")}>
        Abrir tabulação
      </button>
      <Dialog open={open === "dial" || open === "blocked"} onOpenChange={close}>
        <DialogContent size="sm">
          <DialerViewD4
            extension={open === "blocked" ? null : "204"}
            blocked={open === "blocked" ? "Você ainda não tem um ramal. Peça a quem cuida da telefonia para ativar o seu em Widgets." : null}
            pending={false}
            recents={PEOPLE}
            matches={q ? PEOPLE.filter((p) => p.name.toLowerCase().includes(q)) : []}
            onQueryChange={setQuery}
            onDial={(n) => {
              setOpen(null);
              toast.info(`Demonstração: nenhuma ligação foi feita para ${n.display}`);
            }}
          />
        </DialogContent>
      </Dialog>
      <CallTabulationD4 open={open === "tab"} onOpenChange={close} who="Mariana Rocha" seconds={83} />
    </>
  );
}
