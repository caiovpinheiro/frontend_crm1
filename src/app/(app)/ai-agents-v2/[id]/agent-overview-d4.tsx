"use client";

/**
 * Visão geral do agente na nova interface (D4) — protótipo d4-ag.js
 * `RENDER.inicio`: 4 indicadores e o que falta para ele atender. Os números
 * vêm das mesmas consultas da lista, do Relatório e de Comparar com a equipe,
 * feitas só com esta aba aberta e sem repetição automática.
 */
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { IconArrowForwardUp, IconBulb, IconCircleCheck, IconCircleDot, IconMessages, IconSettings, IconUsers } from "@tabler/icons-react";

import { D4Badge, D4Kpi } from "@/components/crm/d4";

import { fetchAgents, fetchModelNames } from "../agents-api";
import { formatUsdToday, handoffShare } from "../agents-list-meta";
import { lastComparison, replayRunsQuery } from "./compare-model";
import type { SectionId } from "./editor-tabs";
import { engineAuditWeekQuery } from "./engine-audit";

/** Abrir a aba lê uma vez; voltar a ela em até 1 minuto reaproveita o que já veio. */
const ONCE = { staleTime: 60_000, refetchInterval: false, refetchOnWindowFocus: false, refetchOnReconnect: false, retry: 1 } as const;

const num = (n: number) => n.toLocaleString("pt-BR");

/** Valor e rodapé de um indicador enquanto carrega ou quando a consulta falha. */
function kpiState(q: { isPending: boolean; isError: boolean }): { value: string; hint: string } | null {
  if (q.isPending) return { value: "—", hint: "carregando…" };
  if (q.isError) return { value: "—", hint: "não foi possível carregar" };
  return null;
}

export function AgentKpisD4({ agentId, onReport, onCompare }: { agentId: string; onReport: () => void; onCompare: () => void }) {
  const list = useQuery({ queryKey: ["ai-agents-v2"], queryFn: fetchAgents, ...ONCE });
  const audit = useQuery({ ...engineAuditWeekQuery(agentId), ...ONCE });
  const runs = useQuery({ ...replayRunsQuery(agentId), ...ONCE });

  const row = list.data?.find((a) => a.id === agentId);
  const conversations = row?.conversationsToday ?? 0;
  const share = handoffShare(row ?? {});
  const listState = kpiState(list);
  const auditState = kpiState(audit);
  const runsState = kpiState(runs);
  const index = audit.data && audit.data.conversations > 0 ? audit.data.engineIndex : null;
  const compared = lastComparison(runs.data?.runs ?? []);

  const link = (label: string, onClick: () => void) => (
    <button type="button" className="d4-ag-kl" onClick={onClick}>
      {label}
    </button>
  );

  return (
    <section className="d4-ag-kpis" aria-label="Indicadores">
      <D4Kpi
        icon={<IconMessages />}
        tone="ai"
        label="Conversas hoje"
        value={listState?.value ?? num(conversations)}
        hint={listState?.hint ?? "nos números que ele atende"}
      />
      <D4Kpi
        icon={<IconArrowForwardUp />}
        label="Passaram para a equipe hoje"
        value={listState?.value ?? num(row?.handoffsToday ?? 0)}
        hint={listState?.hint ?? (share === null ? "nenhuma conversa hoje" : `${share}% das conversas de hoje`)}
      />
      <D4Kpi
        icon={<IconSettings />}
        tone="success"
        label="Índice do motor"
        value={
          auditState?.value ??
          (index === null ? "—" : `${index.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`)
        }
        hint={auditState?.hint ?? link(index === null ? "nenhuma conversa em 7 dias · ver relatório" : "últimos 7 dias · ver relatório", onReport)}
      />
      <D4Kpi
        icon={<IconUsers />}
        tone="warning"
        label="Atende como a equipe"
        value={runsState?.value ?? (compared === null ? "—" : `${compared}%`)}
        hint={runsState?.hint ?? link(compared === null ? "comparar agora" : "última comparação", onCompare)}
      />
    </section>
  );
}

export type CheckItem = { title: string; detail?: string; done: boolean; required: boolean; go: SectionId };

/** Modelo em uso e gasto de hoje, que antes ficavam no cartão da lista; mesmas consultas da lista (sem repetir). */
function useModelLine(agentId: string | undefined): string | null {
  const list = useQuery({ queryKey: ["ai-agents-v2"], queryFn: fetchAgents, ...ONCE, enabled: Boolean(agentId) });
  const names = useQuery({ queryKey: ["ai-agents-v2-model-names"], queryFn: fetchModelNames, staleTime: 5 * 60_000, enabled: Boolean(agentId) });
  const row = list.data?.find((a) => a.id === agentId);
  if (!row) return null;
  const model = row.model ? (names.data?.get(row.model) ?? row.model) : null;
  const cost = row.costTodayUsd === undefined ? null : `${row.costPriceSource === "unknown" ? "até" : "≈"} ${formatUsdToday(row.costTodayUsd)} hoje`;
  return [model, cost].filter(Boolean).join(" · ") || null;
}

export function AgentHomeD4({
  agentId,
  active,
  lastVersion,
  changed,
  items,
  onGo,
  onTest,
}: {
  /** Com o id, a linha "Conta do modelo de IA" ganha o modelo e o gasto de hoje. */
  agentId?: string;
  active: boolean;
  lastVersion: number;
  changed: boolean;
  items: CheckItem[];
  onGo: (s: SectionId) => void;
  onTest: () => void;
}) {
  const modelLine = useModelLine(agentId);
  const missing = items.filter((i) => i.required && !i.done).length;
  const state =
    lastVersion === 0
      ? { tone: undefined, title: "Ainda não publicado", text: "Ele só responde no teste. Publique quando o checklist abaixo estiver completo." }
      : !active
        ? { tone: undefined, title: "Desligado", text: "As conversas dos números escolhidos vão para a distribuição normal." }
        : changed
          ? {
              tone: "warning",
              title: `Ligado com a versão ${lastVersion}, com alterações ainda não publicadas`,
              text: "O que você mudou depois disso só vale no teste até publicar.",
            }
          : { tone: "success", title: `Ligado com a versão ${lastVersion}`, text: "O WhatsApp usa exatamente o que está aqui." };

  return (
    <section className="d4-scard d4-ag-home" data-d4-tone={state.tone}>
      <div className="d4-ag-ht">
        <h3 className="d4-scard-title">
          {state.title}{" "}
          <span className="d4-meta">{missing > 0 ? `· falta${missing > 1 ? "m" : ""} ${missing}` : "· tudo pronto"}</span>
        </h3>
        <p className="d4-meta">{state.text}</p>
      </div>
      <ul className="d4-ag-cklist" aria-label="Para o agente funcionar">
        {items.map((it) => (
          <li key={it.title} className="d4-ag-ck" data-ok={it.done ? "" : undefined}>
            {it.done ? <IconCircleCheck aria-hidden /> : <IconCircleDot aria-hidden />}
            <div className="d4-ag-ckt">
              <p className="d4-ag-strong">
                <span className="d4-sr">{it.done ? "Pronto: " : "Falta: "}</span>
                {it.title} {it.required ? null : <D4Badge tone="info">recomendado</D4Badge>}
              </p>
              {it.detail ? (
                <p className="d4-meta">
                  {it.detail}
                  {it.title === "Conta do modelo de IA" && it.done && modelLine ? ` · ${modelLine}` : ""}
                </p>
              ) : null}
            </div>
            {it.done ? null : (
              <button type="button" className="d4-btn" aria-label={`Configurar ${it.title}`} onClick={() => onGo(it.go)}>
                Configurar
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="d4-callout d4-ag-callout" data-d4-tone="info">
        <IconBulb aria-hidden />
        <p className="d4-callout-text">
          Comece testando: mande um “oi” na conversa de teste. Cada resposta mostra por que ele respondeu assim e leva ao que ajustar.
        </p>
        <button type="button" className="d4-btn" onClick={onTest}>
          Testar
        </button>
      </div>
    </section>
  );
}
