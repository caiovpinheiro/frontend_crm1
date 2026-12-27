"use client";

/**
 * Pedaços de "Encerrar conversa" da nova interface (protótipo d4-c2.js `dlg-c2-encerrar`).
 * Nota de encerramento e pesquisa de satisfação não têm campo no encerramento do CRM:
 * aparecem desligadas. "Como encerrar" e "sem automações" são do CRM e vêm depois.
 */

import { D4Field, D4Textarea } from "@/components/crm/d4/d4-field";
import { D4Switch } from "@/components/crm/d4/d4-field-controls";

import type { ResolveMode } from "./resolve-mode-toggle";

export function ResolvePendingD4() {
  return (
    <>
      <div title="Dado pendente: o CRM ainda não grava nota no encerramento.">
        <D4Field label="Nota de encerramento" optional disabled hint="Dado pendente: o CRM ainda não grava nota no encerramento.">
          <D4Textarea placeholder="O que ficou combinado? Ajuda quem atender da próxima vez." rows={3} />
        </D4Field>
      </div>
      <div title="Dado pendente: o encerramento ainda não envia pesquisa de satisfação.">
        <D4Switch
          label="Enviar pesquisa de satisfação"
          description="Dado pendente: o encerramento ainda não envia a pesquisa."
          checked={false}
          onCheckedChange={() => {}}
          disabled
        />
      </div>
    </>
  );
}

export function ResolveOptionsD4({
  mode,
  onMode,
  allowSkipAutomations,
  skipAutomations,
  onSkipAutomations,
}: {
  mode: ResolveMode;
  onMode: (mode: ResolveMode) => void;
  allowSkipAutomations?: boolean;
  skipAutomations: boolean;
  onSkipAutomations: (checked: boolean) => void;
}) {
  return (
    <>
      <div className="d4-jan-stack">
        <p className="d4-jan-label">Como encerrar</p>
        <div className="d4-seg d4-jan-seg" role="group" aria-label="Como encerrar">
          <button type="button" className="d4-seg-item" aria-pressed={mode === "finalize"} onClick={() => onMode("finalize")}>
            Finalizar
          </button>
          <button type="button" className="d4-seg-item" aria-pressed={mode === "follow_up"} onClick={() => onMode("follow_up")}>
            Acompanhar
          </button>
        </div>
        <p className="d4-meta">
          {mode === "follow_up" ? "Fica em Resolvendo e abre uma tarefa." : "Vai para Encerradas."}
        </p>
      </div>
      {allowSkipAutomations && mode !== "follow_up" ? (
        <D4Switch
          label="Encerrar sem executar nenhuma automação"
          description={
            skipAutomations
              ? "Nenhum fluxo ligado ao encerramento será disparado."
              : "Os fluxos ligados ao encerramento serão disparados normalmente."
          }
          checked={skipAutomations}
          onCheckedChange={onSkipAutomations}
        />
      ) : null}
    </>
  );
}
