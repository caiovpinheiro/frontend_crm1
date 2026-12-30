"use client";

import { AuthHeadingD4, AuthScreenD4 } from "@/components/ui/auth-screen-d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { NETWORK_FAILURE_TEXT } from "@/lib/network-failure";

/** Convite que não abre: ausente, recusado pelo servidor ou sem conexão com ele. */
export function InviteProblem({
  title,
  message,
  failure,
}: {
  title: string;
  message: string;
  /** O texto não é uma frase do servidor para a pessoa (sem conexão ou outra falha): a nova interface não o mostra. */
  failure?: "network" | "other";
}) {
  const d4 = useUiD4Active();
  if (d4) {
    return (
      <AuthScreenD4>
        <AuthHeadingD4
          title={failure ? "Não foi possível abrir o convite" : title}
          text={failure === "network" ? NETWORK_FAILURE_TEXT : failure ? "Tente de novo." : message}
        />
      </AuthScreenD4>
    );
  }
  return (
    <div className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      <div className="max-w-md rounded-2xl border border-border bg-background p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}
