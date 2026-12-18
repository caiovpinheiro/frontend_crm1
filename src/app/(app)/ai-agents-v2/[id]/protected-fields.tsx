/**
 * E0.7d — campos protegidos contra sugestão automática (revisão com IA e
 * escuta da equipe). A API devolve, em cada sugestão/proposta, os campos
 * protegidos que ela tocaria (`protegidos`); a tela marca esses campos como
 * ignorados e explica que eles só mudam por edição manual, com publicação.
 */

import { IconLock } from "@tabler/icons-react";

import { D4Badge } from "@/components/crm/d4";

import { useAgentFormD4 } from "./form-context";
import { Pill } from "./ui";

export const PROTECTED_FIELDS_EXPLANATION =
  "Sugestão automática não muda estes campos (publicação, conferência, domínios, política de produto, teto de custo e listas de ação). Eles só mudam por edição manual na configuração do agente, com publicação.";

/**
 * A alteração (pelo caminho) toca um campo protegido devolvido pela API:
 * o próprio caminho, um filho dele (`costCap.maxUsdPerDay` → `costCap`) ou o
 * pai que o substitui inteiro (`themes[id=t1]` → `themes[id=t1].allowedTools`).
 */
export function isProtectedChangePath(path: string, protegidos: readonly string[] | undefined): boolean {
  if (!protegidos?.length) return false;
  const p = path.trim();
  return protegidos.some((g) => g === p || p.startsWith(`${g}.`) || p.startsWith(`${g}[`) || g.startsWith(`${p}.`) || g.startsWith(`${p}[`));
}

export function ProtectedTag() {
  if (useAgentFormD4()) {
    return (
      <D4Badge tone="warning" icon={<IconLock aria-hidden />}>
        campo protegido
      </D4Badge>
    );
  }
  return (
    <Pill tone="amber" icon={IconLock} title={PROTECTED_FIELDS_EXPLANATION}>
      campo protegido
    </Pill>
  );
}

/** Aviso com os campos ignorados. Nada aparece se não houver campo protegido. */
export function ProtectedFieldsNotice({ protegidos }: { protegidos: readonly string[] | undefined }) {
  const d4 = useAgentFormD4();
  if (!protegidos?.length) return null;
  if (d4) {
    return (
      <div role="note" aria-label="Campos protegidos ignorados" className="d4-callout d4-ag-callout" data-d4-tone="warning">
        <IconLock aria-hidden />
        <div className="d4-callout-text">
          <strong>Ignorado {protegidos.length === 1 ? "o campo protegido" : "os campos protegidos"}:</strong> {protegidos.join(", ")}
          <p className="d4-ag-hint">{PROTECTED_FIELDS_EXPLANATION}</p>
        </div>
      </div>
    );
  }
  return (
    <div
      role="note"
      aria-label="Campos protegidos ignorados"
      className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 v2-dark:border-amber-500/30 v2-dark:bg-amber-500/10 v2-dark:text-amber-200"
    >
      <IconLock className="mt-0.5 size-3.5 shrink-0" />
      <div className="space-y-0.5">
        <p>
          <span className="font-medium">Ignorado {protegidos.length === 1 ? "o campo protegido" : "os campos protegidos"}: </span>
          <span className="font-mono">{protegidos.join(", ")}</span>
        </p>
        <p>{PROTECTED_FIELDS_EXPLANATION}</p>
      </div>
    </div>
  );
}
