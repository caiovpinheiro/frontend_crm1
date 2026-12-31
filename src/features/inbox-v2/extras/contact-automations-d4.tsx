"use client";

/**
 * Janela "Automações de {contato}" da nova interface (D4) — cópia do protótipo
 * (d4-jobs.js `auOpen`/`auBody`/`runHtml`): Rodando agora, Iniciar uma
 * automação e Histórico. Abre pelo "Executar automação" do campo de mensagem.
 *
 * Dados (rotas que já existem):
 * - GET  /api/contacts/:id/active-automations  → Rodando agora
 * - GET  /api/contacts/:id/automation-history  → Histórico
 * - GET  /api/automations/agent-runnable       → seletor do Iniciar
 * - POST /api/automations/:id/run              → Iniciar (mesma chamada da janela antiga)
 * - DELETE /api/contacts/:id/active-automations/:contextId → Interromper
 * - GET  /api/automations/:id                  → nomes dos passos (chips)
 * Reexecutar: no Histórico, na última execução de cada automação que não está
 * rodando, como no painel do robô (`active-bots-button.tsx`): um clique dispara.
 * No cartão "Rodando agora" ele fica desabilitado, como Pausar/Retomar.
 */
import * as React from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  IconCircleCheck,
  IconCircleX,
  IconClock,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
  IconRoute,
  IconSettingsAutomation,
} from "@tabler/icons-react";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4LoadError } from "@/components/crm/d4/d4-error-state";
import { D4State } from "@/components/crm/d4/d4-state";
import { blockKeyForStepType, getBlockMeta } from "@/components/crm/flow-block-icon";
import { fetchAgentAutomations } from "@/features/automations-v2/api";
import { useAutomation } from "@/features/automations-v2/hooks";
import {
  contactActiveAutomationsKey,
  contactAutomationHistoryKey,
  useCancelAutomation,
} from "@/features/inbox-v2/hooks";
import {
  getContactActiveAutomations,
  getContactAutomationHistory,
  type ActiveAutomationDto,
  type AutomationHistoryDto,
} from "@/features/inbox-v2/api/conversations";
import { D4FormSkeleton, D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";

const MIN = 60_000;
const SOON = "Dado pendente: esta ação ainda não está disponível.";

/**
 * Rótulo que o servidor manda em `stepLabel` para cada tipo de passo
 * (backend `automation-step-labels.ts`). Só para achar QUAL passo está
 * rodando enquanto a rota não devolve a posição (`stepIndex`).
 */
const SERVER_STEP_LABEL: Record<string, string> = {
  send_email: "Enviando e-mail",
  send_company_group: "Enviando para o grupo da empresa",
  move_stage: "Movendo estágio",
  assign_owner: "Atribuindo responsável",
  add_tag: "Adicionando tag",
  remove_tag: "Removendo tag",
  update_field: "Atualizando campo",
  create_activity: "Criando atividade",
  send_whatsapp_message: "Enviando mensagem",
  send_whatsapp_template: "Enviando template",
  send_whatsapp_media: "Enviando mídia",
  send_whatsapp_interactive: "Aguardando escolha do lead",
  send_whatsapp_list: "Aguardando escolha do lead",
  send_whatsapp_flow: "Aguardando formulário do lead",
  send_product: "Enviando produto",
  webhook: "Chamando webhook",
  delay: "Em espera (atraso)",
  condition: "Avaliando condição",
  update_lead_score: "Atualizando lead score",
  question: "Aguardando resposta do lead",
  wait_for_reply: "Aguardando resposta do lead",
  set_variable: "Definindo variável",
  goto: "Redirecionando fluxo",
  finish: "Finalizando",
  create_deal: "Criando negócio",
  finish_conversation: "Encerrando conversa",
  tabulate_conversation: "Tabulando conversa",
  business_hours: "Verificando horário",
  check_agent_status: "Verificando status do agente",
  execute_distribution: "Distribuindo lead",
};
const SEND_TYPES_THAT_PAUSE = new Set(["send_whatsapp_message", "send_whatsapp_template", "send_whatsapp_media"]);

function serverLabel(type: string, timeoutAt: string | null): string {
  if (timeoutAt && SEND_TYPES_THAT_PAUSE.has(type)) return "Aguardando resposta do lead";
  return SERVER_STEP_LABEL[type] ?? type;
}

/** Nome do passo no chip: o do editor; tipo sem bloco no editor usa o rótulo do servidor. */
function stepName(type: string): string {
  const key = blockKeyForStepType(type);
  const label = getBlockMeta(key).label;
  return label && label !== key && label !== type ? label : (SERVER_STEP_LABEL[type] ?? type);
}

/** Posição (1…n) do passo atual quando só UM passo casa com o rótulo; senão null. */
export function currentStepPosition(
  types: string[],
  stepLabel: string | null,
  timeoutAt: string | null,
): number | null {
  if (!stepLabel) return null;
  const hits = types.flatMap((t, i) => (serverLabel(t, timeoutAt) === stepLabel ? [i + 1] : []));
  return hits.length === 1 ? hits[0] : null;
}

/** "expira em 1 h 12 min" (protótipo `waitTxt`). */
export function waitText(timeoutAt: string | null, now: number): string {
  if (!timeoutAt) return "";
  const t = new Date(timeoutAt).getTime();
  if (Number.isNaN(t)) return "";
  const m = Math.max(0, Math.round((t - now) / MIN));
  if (m >= 60 * 24) return `expira em ${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h`;
  if (m >= 60) return `expira em ${Math.floor(m / 60)} h ${m % 60} min`;
  return `expira em ${Math.max(1, m)} min`;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "Hoje às 14:02" · "Ontem às 18:40" · "02/12 às 10:15" (protótipo). */
export function whenText(iso: string, now: number): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(new Date(now)) - day(d)) / 864e5);
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (diff === 0) return `Hoje às ${hm}`;
  if (diff === 1) return `Ontem às ${hm}`;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} às ${hm}`;
}

/** "2 min" · "3 h 10 min" · "3 dias" (protótipo `dur`). */
export function durationText(startIso: string, endIso: string): string {
  const ms = new Date(endIso).getTime() - new Date(startIso).getTime();
  if (Number.isNaN(ms) || ms < 0) return "";
  const m = Math.round(ms / MIN);
  if (m < 1) return "menos de 1 min";
  if (m < 60) return `${m} min`;
  if (m < 1440) {
    const h = Math.floor(m / 60);
    return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
  }
  const dd = Math.round(m / 1440);
  return `${dd} ${dd === 1 ? "dia" : "dias"}`;
}

function useNow(active: boolean) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [active]);
  return now;
}

export function ContactAutomationsDialogD4({
  open,
  onClose,
  contactId,
  contactName,
  conversationId,
  dealId,
  runRequest,
}: {
  open: boolean;
  onClose: () => void;
  contactId: string | null;
  contactName?: string | null;
  conversationId: string | null;
  dealId?: string | null;
  /** POST /api/automations/:id/run — a mesma função da janela antiga. */
  runRequest: (
    id: string,
    p: { contactId: string; conversationId?: string | null; dealId?: string | null },
  ) => Promise<{ automationName?: string }>;
}) {
  const qc = useQueryClient();
  const now = useNow(open);
  const id = open ? contactId : null;
  // Mesmas chaves dos hooks do contato (o SSE `automation_state` invalida as duas).
  // Sem o corte de modo preview dos hooks: lá os mocks respondem a /api/*.
  const active = useQuery({
    queryKey: contactActiveAutomationsKey(id),
    queryFn: () => getContactActiveAutomations(id as string),
    enabled: Boolean(id),
    staleTime: 15_000,
    select: (d): ActiveAutomationDto[] => d?.items ?? [],
  });
  const history = useQuery({
    queryKey: contactAutomationHistoryKey(id),
    queryFn: () => getContactAutomationHistory(id as string),
    enabled: Boolean(id),
    staleTime: 15_000,
    select: (d): AutomationHistoryDto[] => d?.items ?? [],
  });
  const runnable = useQuery({
    queryKey: ["agent-automations"],
    queryFn: fetchAgentAutomations,
    enabled: open,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const cancel = useCancelAutomation(contactId);
  const [confirmId, setConfirmId] = React.useState<string | null>(null);
  const [pick, setPick] = React.useState("");
  const [starting, setStarting] = React.useState(false);
  const [replayingId, setReplayingId] = React.useState<string | null>(null);

  const runs = React.useMemo(() => active.data ?? [], [active.data]);
  const done = history.data ?? [];
  const runningIds = React.useMemo(() => new Set(runs.map((r) => r.automationId)), [runs]);
  const all = runnable.data?.items ?? [];
  // Uma linha por automação que não está rodando: a execução mais recente (regra do painel do robô).
  const replayable = React.useMemo(() => {
    const latest = new Map<string, AutomationHistoryDto>();
    for (const h of history.data ?? []) {
      if (runningIds.has(h.automationId)) continue;
      const prev = latest.get(h.automationId);
      if (!prev || h.finishedAt > prev.finishedAt) latest.set(h.automationId, h);
    }
    return new Set([...latest.values()].map((h) => h.contextId));
  }, [history.data, runningIds]);
  const avail = all.filter((a) => !runningIds.has(a.id));
  const selected = avail.some((a) => a.id === pick) ? pick : (avail[0]?.id ?? "");

  async function start() {
    if (!contactId || !selected || starting) return;
    const a = avail.find((x) => x.id === selected);
    setStarting(true);
    try {
      const r = await runRequest(selected, { contactId, conversationId, dealId });
      toast.success(`${r.automationName ?? a?.name ?? "Automação"} começou para este contato`);
      void qc.invalidateQueries({ queryKey: contactActiveAutomationsKey(contactId) });
      void qc.invalidateQueries({ queryKey: contactAutomationHistoryKey(contactId) });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao executar automação");
    } finally {
      setStarting(false);
    }
  }

  async function replay(h: AutomationHistoryDto) {
    if (!contactId || replayingId) return;
    setReplayingId(h.automationId);
    try {
      const r = await runRequest(h.automationId, { contactId, conversationId, dealId });
      toast.success(`Automação disparada: ${r.automationName ?? h.name}`);
      void qc.invalidateQueries({ queryKey: contactActiveAutomationsKey(contactId) });
      void qc.invalidateQueries({ queryKey: contactAutomationHistoryKey(contactId) });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao executar automação");
    } finally {
      setReplayingId(null);
    }
  }

  function stop(run: ActiveAutomationDto) {
    cancel.mutate(run.contextId, {
      onSuccess: () => {
        setConfirmId(null);
        toast(`${run.name} interrompida para este contato`);
      },
      onError: (err) => toast.error(err.message || "Erro ao interromper a automação."),
    });
  }

  const close = () => {
    setConfirmId(null);
    onClose();
  };
  const title = contactName?.trim() ? `Automações de ${contactName.trim()}` : "Automações do contato";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <DialogContent size="lg" panelClassName="max-w-[680px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Valem para o contato em qualquer conversa ou negócio. A lista atualiza sozinha quando uma
            automação começa, pausa ou termina.
          </DialogDescription>
        </DialogHeader>
        <DialogClose />

        <section className="d4-cau-sec" aria-labelledby="d4-cau-now-t">
          <h3 className="d4-cau-label" id="d4-cau-now-t">
            Rodando agora <span className="d4-count">{runs.length}</span>
          </h3>
          {active.isLoading ? (
            <D4State kind="loading" title="Carregando automações…" headingLevel={4} />
          ) : active.isError ? (
            <D4State
              kind="error"
              title="Não deu para carregar as automações"
              headingLevel={4}
              actions={
                <button type="button" className="d4-btn" onClick={() => void active.refetch()}>
                  Tentar de novo
                </button>
              }
            />
          ) : runs.length ? (
            <ul className="d4-cau-runs">
              {runs.map((r) => (
                <RunCard
                  key={r.contextId}
                  run={r}
                  now={now}
                  confirming={confirmId === r.contextId}
                  stopping={cancel.isPending && confirmId === r.contextId}
                  onAskStop={() => setConfirmId(r.contextId)}
                  onKeep={() => setConfirmId(null)}
                  onStop={() => stop(r)}
                  onEdit={close}
                />
              ))}
            </ul>
          ) : (
            <D4State
              kind="empty"
              icon={IconRoute}
              title="Nenhuma automação rodando"
              text="Quando uma automação começar para este contato, ela aparece aqui na hora."
              headingLevel={4}
            />
          )}
        </section>

        <div className="d4-cau-add">
          {runnable.isLoading ? (
            <D4FormSkeleton fields={1} label="Carregando automações…" />
          ) : all.length === 0 ? (
            <p className="d4-cau-meta">Nenhuma automação habilitada para o agente.</p>
          ) : avail.length ? (
            <div className="d4-cau-field">
              <label className="d4-cau-label" htmlFor="d4-cau-add-sel">
                Iniciar uma automação para este contato
              </label>
              <div className="d4-cau-add-row">
                <D4Select
                  id="d4-cau-add-sel"
                  aria-label="Iniciar uma automação para este contato"
                  aria-describedby="d4-cau-add-sel-h"
                  className="d4-cau-pick"
                  options={avail.map((a) => ({ value: a.id, label: a.name }))}
                  value={selected}
                  onValueChange={setPick}
                />
                <button
                  type="button"
                  className="d4-cau-btn"
                  data-variant="secondary"
                  disabled={!contactId || starting}
                  aria-busy={starting || undefined}
                  onClick={() => void start()}
                >
                  <IconPlayerPlay aria-hidden />
                  <span>Iniciar</span>
                </button>
              </div>
              <p className="d4-cau-hint" id="d4-cau-add-sel-h">
                Só aparecem automações ativas que ainda não rodam para este contato.
              </p>
            </div>
          ) : (
            <p className="d4-cau-meta">Todas as automações ativas já rodam para este contato.</p>
          )}
        </div>

        <section className="d4-cau-sec" aria-labelledby="d4-cau-h-t">
          <h3 className="d4-cau-label" id="d4-cau-h-t">
            Histórico
          </h3>
          {history.isLoading ? (
            <D4ListSkeleton rows={2} label="Carregando histórico…" />
          ) : history.isLoadingError ? (
            <D4LoadError error={history.error} onRetry={() => void history.refetch()} headingLevel={4} />
          ) : done.length ? (
            <ul className="d4-cau-hist">
              {done.map((h) => (
                <HistoryRow
                  key={h.contextId}
                  item={h}
                  now={now}
                  busy={replayingId === h.automationId}
                  onReplay={replayable.has(h.contextId) ? () => void replay(h) : undefined}
                />
              ))}
            </ul>
          ) : (
            <p className="d4-cau-meta">Nenhuma automação terminou para este contato ainda.</p>
          )}
        </section>

        <DialogFooter>
          <button type="button" className="d4-cau-btn" data-variant="primary" onClick={close}>
            Fechar
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RunCard({
  run,
  now,
  confirming,
  stopping,
  onAskStop,
  onKeep,
  onStop,
  onEdit,
}: {
  run: ActiveAutomationDto;
  now: number;
  confirming: boolean;
  stopping: boolean;
  onAskStop: () => void;
  onKeep: () => void;
  onStop: () => void;
  onEdit: () => void;
}) {
  const paused = run.status === "PAUSED";
  const detail = useAutomation(run.automationId);
  const types = React.useMemo(
    () => detail.data?.steps?.map((s) => s.type) ?? detail.data?.stepTypes ?? [],
    [detail.data],
  );
  const pos = currentStepPosition(types, run.stepLabel, run.timeoutAt);
  const wait = paused ? "" : waitText(run.timeoutAt, now);
  const cfId = `d4-cau-cf-${run.contextId}`;
  const stepTxt =
    pos && types.length
      ? `Passo ${pos} de ${types.length}${run.stepLabel ? `: ${run.stepLabel}` : ""}`
      : run.stepLabel
        ? `Passo atual: ${run.stepLabel}`
        : types.length
          ? `${types.length} passos`
          : "";
  const parts = [stepTxt, wait, `última atividade ${whenText(run.updatedAt, now).toLowerCase()}`].filter(Boolean);

  return (
    <li className="d4-cau-run" data-paused={paused || undefined}>
      <div className="d4-cau-run-h">
        <span className="d4-cau-tile" data-d4-tone={paused ? "warning" : "info"} aria-hidden>
          {paused ? <IconPlayerPause /> : <IconSettingsAutomation />}
        </span>
        <div className="d4-cau-run-m">
          <p className="d4-cau-run-t">
            <strong>{run.name}</strong>
            <span className="d4-badge" data-d4-tone={paused ? "warning" : "info"}>
              <span>{paused ? "Pausada" : "Rodando"}</span>
            </span>
          </p>
          <p className="d4-cau-meta">{parts.join(" · ")}</p>
        </div>
      </div>
      {types.length ? (
        <ol className="d4-cau-steps" aria-label={`Passos de ${run.name}`}>
          {types.map((t, i) => {
            const k = i + 1;
            const st = pos == null ? "todo" : k < pos ? "done" : k === pos ? "current" : "todo";
            return (
              <li key={`${t}-${i}`} data-state={st} aria-current={st === "current" ? "step" : undefined}>
                <span className="d4-cau-sr">
                  {st === "done" ? "Feito: " : st === "current" ? "Agora: " : "Depois: "}
                </span>
                {stepName(t)}
              </li>
            );
          })}
        </ol>
      ) : null}
      <div className="d4-cau-run-a">
        {confirming ? (
          <>
            <span className="d4-cau-meta" id={cfId}>
              Interromper para este contato? Os passos seguintes não rodam.
            </span>
            <button
              type="button"
              className="d4-cau-btn" data-size="sm"
              data-variant="danger"
              aria-describedby={cfId}
              disabled={stopping}
              aria-busy={stopping || undefined}
              onClick={onStop}
            >
              Interromper
            </button>
            <button type="button" className="d4-cau-btn" data-size="sm" data-variant="ghost" disabled={stopping} onClick={onKeep}>
              Manter
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="d4-cau-btn" data-size="sm"
              data-variant="secondary"
              aria-disabled="true"
              title={SOON}
              onClick={(e) => e.preventDefault()}
            >
              {paused ? <IconPlayerPlay aria-hidden /> : <IconPlayerPause aria-hidden />}
              <span>{paused ? "Retomar" : "Pausar"}</span>
            </button>
            <button
              type="button"
              className="d4-cau-btn" data-size="sm"
              data-variant="ghost"
              aria-disabled="true"
              title="Para reexecutar, use o Histórico, abaixo."
              onClick={(e) => e.preventDefault()}
            >
              <IconRefresh aria-hidden />
              <span>Reexecutar</span>
            </button>
            <Link
              href={`/automations/${run.automationId}`}
              className="d4-cau-btn" data-size="sm"
              data-variant="ghost"
              onClick={onEdit}
            >
              <IconPencil aria-hidden />
              <span>Editar</span>
            </Link>
            <button type="button" className="d4-cau-btn d4-cau-danger" data-size="sm" data-variant="ghost" onClick={onAskStop}>
              <IconCircleX aria-hidden />
              <span>Interromper</span>
            </button>
          </>
        )}
      </div>
    </li>
  );
}

function HistoryRow({
  item,
  now,
  busy,
  onReplay,
}: {
  item: AutomationHistoryDto;
  now: number;
  busy: boolean;
  /** Sem ela, a linha é só leitura (execução antiga ou automação que está rodando). */
  onReplay?: () => void;
}) {
  const ok = item.status === "COMPLETED";
  return (
    <li data-replay={onReplay ? "" : undefined}>
      <span>{item.name}</span>
      <span className="d4-badge" data-d4-tone={ok ? "success" : "warning"}>
        {ok ? <IconCircleCheck aria-hidden /> : <IconClock aria-hidden />}
        <span>{ok ? "Concluída" : "Expirou"}</span>
      </span>
      <span className="d4-cau-meta">
        {[whenText(item.finishedAt, now), durationText(item.startedAt, item.finishedAt)].filter(Boolean).join(" · ")}
      </span>
      {onReplay ? (
        <button
          type="button"
          className="d4-cau-btn"
          data-size="sm"
          data-variant="ghost"
          aria-label={`Reexecutar ${item.name}`}
          disabled={busy}
          aria-busy={busy || undefined}
          onClick={onReplay}
        >
          <IconRefresh aria-hidden />
          <span>Reexecutar</span>
        </button>
      ) : null}
    </li>
  );
}
