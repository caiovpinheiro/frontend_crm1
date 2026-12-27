"use client";

/**
 * "Configurar" da Distribuição Inteligente na central de widgets, na nova interface (D4).
 * Mesmo conteúdo e mesmas chamadas do painel clássico (`settings-panel.tsx`): ligar o motor,
 * respeitar departamento, departamento para leads sem roteamento e o liga/desliga de cada
 * departamento.
 */
import { IconLoader2 } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Select } from "@/components/crm/d4";
import { useDepartments, useUpdateDepartment } from "@/features/conversations-settings/hooks/use-departments";
import { useDistributionSettings, useUpdateDistributionSettings } from "@/features/distribution/hooks";

/** "Nenhum membro", "1 membro", "2 membros" (a clássica segue com "N membro(s)"). */
export function membersText(n: number): string {
  if (n === 0) return "Nenhum membro";
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? "membro" : "membros"}`;
}

const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export function DistributionWidgetConfigD4() {
  const settingsQuery = useDistributionSettings();
  const updateSettings = useUpdateDistributionSettings();
  const deptsQuery = useDepartments();
  const updateMut = useUpdateDepartment();
  const depts = deptsQuery.data ?? [];
  const busy = updateSettings.isPending || settingsQuery.isLoading;

  const pendingEnabled = updateSettings.isPending ? updateSettings.variables?.enabled : undefined;
  const enabled = pendingEnabled ?? settingsQuery.data?.enabled ?? true;
  const respectDepartment = settingsQuery.data?.respectDepartment ?? false;
  const fallbackOptions = depts.filter((d) => d.distributionEnabled && (d._count?.members ?? 0) > 0);
  const savedFallback = settingsQuery.data?.fallbackDepartmentId ?? null;
  const fallbackDepartmentId = fallbackOptions.some((d) => d.id === savedFallback) ? savedFallback! : "";
  const fallbackDepartmentName = fallbackOptions.find((d) => d.id === fallbackDepartmentId)?.name ?? null;

  const toggleEnabled = () =>
    updateSettings.mutate(
      { enabled: !enabled },
      {
        onSuccess: (data) => toast.success(data.enabled ? "Distribuição ligada." : "Distribuição desligada."),
        onError: (e) => toast.error(errText(e, "Erro ao salvar configuração.")),
      },
    );
  const toggleRespect = () =>
    updateSettings.mutate({ respectDepartment: !respectDepartment }, { onError: (e) => toast.error(errText(e, "Erro ao salvar configuração.")) });
  const setFallback = (next: string) => {
    if (next === fallbackDepartmentId) return;
    updateSettings.mutate(
      { fallbackDepartmentId: next || null },
      {
        onSuccess: () =>
          toast.success(
            next
              ? `Leads sem departamento vão para ${depts.find((d) => d.id === next)?.name ?? "o departamento escolhido"}.`
              : "Leads sem departamento voltam a ir para todos os elegíveis.",
          ),
        onError: (e) => toast.error(errText(e, "Erro ao salvar configuração.")),
      },
    );
  };
  const toggleDept = (id: string, next: boolean) =>
    updateMut.mutate({ id, distributionEnabled: next }, { onError: (e) => toast.error(errText(e, "Erro ao atualizar departamento.")) });

  return (
    <div className="d4-k1-dc">
      <div className="d4-k1-tel-swrow">
        <div>
          <p className="d4-k1-tel-swt">Distribuição {enabled ? "ligada" : "desligada"}</p>
          <p className="d4-k1-tel-hint">
            {enabled
              ? "Ligado: atribui só no bloco Executar distribuição da automação, ou na ferramenta Executar distribuição de um agente de IA que tenha isso ligado. Conversa nova não é sorteada sozinha."
              : "Desligado: ninguém é atribuído. Ligue para o bloco da automação e a ferramenta do agente funcionarem."}
          </p>
        </div>
        <button type="button" role="switch" className="d4-sw" data-size="lg" aria-checked={enabled} aria-label="Distribuição" disabled={busy} onClick={toggleEnabled} />
      </div>

      {deptsQuery.isLoading ? (
        <p className="d4-k1-tel-hint d4-k1-dc-load" role="status">
          <IconLoader2 className="animate-spin" aria-hidden />
          Carregando departamentos…
        </p>
      ) : depts.length === 0 ? (
        <p className="d4-k1-tel-hint">Nenhum departamento cadastrado. Crie em Configurações → Equipe → Departamentos.</p>
      ) : (
        <>
          <div className="d4-k1-dc-box">
            <div className="d4-k1-dc-row">
              <div>
                <p className="d4-k1-tel-swt">Respeitar departamento da conversa</p>
                <p className="d4-k1-tel-hint">
                  {respectDepartment
                    ? "Ligado: conversas com departamento vão só para os membros dele."
                    : "Desligado: distribuição clássica — todos os atendimentos vão para todos os elegíveis, ignorando departamento."}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                className="d4-sw"
                data-size="lg"
                aria-checked={respectDepartment}
                aria-label="Respeitar departamento da conversa"
                disabled={busy}
                onClick={toggleRespect}
              />
            </div>
            {respectDepartment ? (
              <div className="d4-k1-dc-fb">
                <span className="d4-k1-tel-lbl" id="d4-k1-dc-fb">
                  Sem departamento
                </span>
                <D4Select
                  aria-label="Departamento para leads sem departamento"
                  value={fallbackDepartmentId}
                  onValueChange={setFallback}
                  disabled={busy}
                  options={[
                    { value: "", label: "Todos os elegíveis (padrão)" },
                    ...fallbackOptions.map((d) => ({ value: d.id, label: `${d.name} · ${membersText(d._count?.members ?? 0)}` })),
                  ]}
                />
                <p className="d4-k1-tel-hint">
                  {fallbackDepartmentName
                    ? `Leads que chegam sem roteamento vão só para os membros de ${fallbackDepartmentName}. Se ninguém estiver disponível, esperam na fila desse departamento.`
                    : "Leads que chegam sem roteamento vão para todos os elegíveis, de qualquer departamento."}
                </p>
              </div>
            ) : null}
          </div>
          <p className="d4-k1-tel-hint">
            Ligue para o departamento distribuir automaticamente entre seus membros os leads roteados a ele. Desligado = leads desse departamento
            ficam na fila de espera.
          </p>
          <ul className="d4-k1-dc-depts" aria-label="Departamentos" data-off={respectDepartment ? undefined : ""}>
            {depts.map((d) => (
              <li key={d.id} className="d4-k1-dc-dept">
                <div className="d4-k1-dc-dtxt">
                  <span className="d4-k1-tel-uname">{d.name}</span>
                  <span className="d4-k1-tel-hint">{membersText(d._count?.members ?? 0)}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  className="d4-sw"
                  aria-checked={!!d.distributionEnabled}
                  aria-label={`Distribuir no departamento ${d.name}`}
                  disabled={updateMut.isPending || !respectDepartment}
                  onClick={() => toggleDept(d.id, !d.distributionEnabled)}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
