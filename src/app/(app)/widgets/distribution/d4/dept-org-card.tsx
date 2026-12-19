"use client";

/**
 * Cartão "Como a conversa chega a um departamento": modo da organização
 * (Inteligente / Por Leads), respeitar o departamento e destino do que chega
 * sem departamento. Mesmos hooks, mesmas gravações e mesmos toasts da clássica
 * (`DistributionModeToggle` e `DepartmentsDistributionPanel`); o modo vale para a
 * organização inteira, não por departamento.
 */
import { IconRoute } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Badge, D4SettingsCard } from "@/components/crm/d4";
import { useUpdateDistributionSettings } from "@/features/distribution/hooks";

import { DistSwitch } from "./dist-parts";
import type { DistTabContext } from "./tabs";

export function DeptOrgCard({ ctx }: { ctx: DistTabContext }) {
  const update = useUpdateDistributionSettings();
  const busy = update.isPending || !ctx.settings;
  const pendingMode = update.isPending ? update.variables?.mode : undefined;
  const mode = pendingMode ?? ctx.mode;
  const respect = ctx.settings?.respectDepartment ?? false;

  const depts = ctx.departments;
  const fallbackOptions = depts.filter((d) => d.distributionEnabled && (d._count?.members ?? 0) > 0);
  const saved = ctx.settings?.fallbackDepartmentId ?? null;
  const fallbackId = fallbackOptions.some((d) => d.id === saved) ? saved! : "";
  const fallbackName = fallbackOptions.find((d) => d.id === fallbackId)?.name ?? null;

  const saveError = (e: unknown) => toast.error(e instanceof Error ? e.message : "Erro ao salvar configuração.");

  const setMode = (next: "smart" | "leads") => {
    if (busy || mode === next) return;
    update.mutate(
      { mode: next },
      {
        onSuccess: (data) => toast.success(data.mode === "leads" ? "Modo: Por Leads." : "Modo: Inteligente."),
        onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao salvar o modo."),
      },
    );
  };
  const toggleRespect = () => {
    if (busy) return;
    update.mutate({ respectDepartment: !respect }, { onError: saveError });
  };
  const setFallback = (next: string) => {
    if (busy || next === fallbackId) return;
    update.mutate(
      { fallbackDepartmentId: next || null },
      {
        onSuccess: () =>
          toast.success(
            next
              ? `Leads sem departamento vão para ${depts.find((d) => d.id === next)?.name ?? "o departamento escolhido"}.`
              : "Leads sem departamento voltam a ir para todos os elegíveis.",
          ),
        onError: saveError,
      },
    );
  };

  return (
    <D4SettingsCard icon={IconRoute} title="Como a conversa chega a um departamento" meta="Vale para a organização inteira">
      <div className="d4-sopt d4-dist-opt" data-d4-wrap>
        <div className="d4-sopt-t">
          <span className="d4-sopt-title" id="d4-dist-mode-l">
            Modo de distribuição
          </span>
          <span className="d4-meta">
            {mode === "leads"
              ? "Por Leads: o bloco Executar distribuição usa peso 0–5, sem fila de espera."
              : "Inteligente: o bloco Executar distribuição usa a regra atual (peso, presença, fila)."}
          </span>
          <span className="d4-meta">O modo vale para a organização inteira, não por departamento.</span>
        </div>
        <div className="d4-sopt-c">
          {ctx.canManage ? (
            <div className="d4-seg" role="group" aria-labelledby="d4-dist-mode-l">
              {(
                [
                  { id: "smart", label: "Inteligente" },
                  { id: "leads", label: "Por Leads" },
                ] as const
              ).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className="d4-seg-item"
                  aria-pressed={mode === o.id}
                  aria-disabled={busy || undefined}
                  onClick={() => setMode(o.id)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          ) : (
            <D4Badge>{mode === "leads" ? "Por Leads" : "Inteligente"}</D4Badge>
          )}
        </div>
      </div>

      {mode === "smart" ? (
        <>
          <div className="d4-sopt d4-dist-opt">
            <div className="d4-sopt-t">
              <span className="d4-sopt-title" id="d4-dist-respect-l">
                Respeitar o departamento da conversa
              </span>
              <span className="d4-meta">
                {respect
                  ? "Ligado: conversas com departamento vão só para os membros dele."
                  : "Desligado: distribuição clássica — todos os atendimentos vão para todos os elegíveis, ignorando departamento."}
              </span>
            </div>
            <div className="d4-sopt-c">
              {ctx.canManage ? (
                <DistSwitch checked={respect} busy={busy} labelledBy="d4-dist-respect-l" onToggle={toggleRespect} />
              ) : (
                <D4Badge tone={respect ? "success" : "neutral"}>{respect ? "Ligado" : "Desligado"}</D4Badge>
              )}
            </div>
          </div>
          {respect ? (
            <div className="d4-sopt d4-dist-opt" data-d4-wrap>
              <div className="d4-sopt-t">
                <label className="d4-sopt-title" htmlFor="d4-dist-fallback">
                  Conversa sem departamento vai para
                </label>
                <span className="d4-meta">
                  {fallbackName
                    ? `Leads que chegam sem roteamento vão só para os membros de ${fallbackName}. Se ninguém estiver disponível, esperam na fila desse departamento.`
                    : "Leads que chegam sem roteamento vão para todos os elegíveis, de qualquer departamento."}
                </span>
              </div>
              <div className="d4-sopt-c">
                <select
                  id="d4-dist-fallback"
                  className="d4-lp-select"
                  value={fallbackId}
                  disabled={!ctx.canManage || busy}
                  onChange={(e) => setFallback(e.target.value)}
                >
                  <option value="">Todos os elegíveis (padrão)</option>
                  {fallbackOptions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} · {d._count?.members ?? 0} membro(s)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </D4SettingsCard>
  );
}
