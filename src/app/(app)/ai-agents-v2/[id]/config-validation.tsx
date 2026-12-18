"use client";

/**
 * Validação da configuração: achados determinísticos (sem IA) sobre a
 * configuração do agente e da organização — destinos de transferência,
 * gatilhos de assunto, calendário, campos nas mensagens, tabulação e fluxos
 * de automação no encerramento. Roda a cada salvamento; o que "bloqueia"
 * barra a publicação (o flexibilizável só passa por quebra de vidro). Também mostra o mapa de
 * roteamento da organização: agente → assunto → destino.
 */

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { IconAlertOctagon, IconAlertTriangle, IconArrowRight, IconArrowsSplit, IconChecklist, IconCircleCheck, IconLoader2, IconRefresh } from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch, parseApiResponse } from "@/lib/api";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";

import { FINDING_LABEL, pathTarget, type ValidationFinding, type ValidationSeverity, type ValidationTarget } from "./config-validation-target";
import { RadioCardsD4, FieldD4, Textarea as FormTextarea } from "./form";
import { AgentFormContext, useAgentFormD4 } from "./form-context";
import { BlockHeader, D4Seg, Pill, SURFACE, Segmented, type Tone } from "./ui";
import { ConfigValidationD4, FindingListD4, RoutingMapD4 } from "./validation-d4";

export type ValidationData = { findings: ValidationFinding[]; blocking: number };

const SEVERITY: Record<ValidationSeverity, { label: string; tone: Tone }> = {
  bloqueia: { label: "Bloqueia", tone: "rose" },
  avisa: { label: "Aviso", tone: "amber" },
};

export function useConfigValidation(agentId: string, refreshKey: number | null) {
  return useQuery({
    queryKey: ["ai-agents-v2-validate", agentId, refreshKey ?? 0],
    queryFn: async () => {
      const res = await apiFetch(`/api/ai-agents-v2/${agentId}/validate`);
      return parseApiResponse<ValidationData>(res, "Erro ao validar a configuração.");
    },
    placeholderData: (prev) => prev,
  });
}

export function FindingList({
  findings,
  config,
  onGoTo,
  compact,
}: {
  findings: ValidationFinding[];
  config: Record<string, unknown> | null | undefined;
  onGoTo?: (t: ValidationTarget) => void;
  compact?: boolean;
}) {
  return (
    <ul className="divide-y divide-border rounded-xl border border-border">
      {findings.map((f, i) => {
        const target = pathTarget(f.path, config);
        return (
          <li key={`${f.path}-${f.code}-${i}`} className={cn("space-y-1.5", compact ? "p-2.5" : "p-3")}>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Pill tone={SEVERITY[f.severity].tone}>{SEVERITY[f.severity].label}</Pill>
              <span className="font-medium text-foreground">{FINDING_LABEL[f.code] ?? f.code}</span>
              {onGoTo ? (
                <button type="button" onClick={() => onGoTo(target)} className="ml-auto inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline">
                  {target.label} <IconArrowRight className="size-3.5" />
                </button>
              ) : (
                <span className="ml-auto text-muted-foreground">{target.label}</span>
              )}
            </div>
            <p className="text-[13px] leading-relaxed text-foreground/85">{f.message}</p>
            <p className="font-mono text-[11px] text-muted-foreground">{f.path}{f.evidence ? ` · ${f.evidence}` : ""}</p>
          </li>
        );
      })}
    </ul>
  );
}

export function ConfigValidation({
  config,
  query,
  onGoTo,
}: {
  config: Record<string, unknown> | null;
  query: ReturnType<typeof useConfigValidation>;
  onGoTo: (t: ValidationTarget) => void;
}) {
  const [only, setOnly] = React.useState<ValidationSeverity | "all">("all");
  const data = query.data;
  const findings = data?.findings ?? [];
  const blocking = findings.filter((f) => f.severity === "bloqueia").length;
  const warnings = findings.length - blocking;
  const shown = findings.filter((f) => only === "all" || f.severity === only);

  if (useAgentFormD4()) {
    return (
      <ConfigValidationD4
        findings={data?.findings ?? null}
        error={query.isError ? (query.error as Error).message : null}
        busy={query.isFetching}
        config={config}
        onReload={() => void query.refetch()}
        onGoTo={onGoTo}
      />
    );
  }

  return (
    <section className={cn(SURFACE, "space-y-4 p-5 sm:p-6")}>
      <BlockHeader
        icon={IconChecklist}
        tone="emerald"
        title="Validação da configuração"
        description="Conferida a cada salvamento, sem IA: para quem ele transfere, gatilhos dos assuntos, calendário, campos nas mensagens, tabulação e fluxos de automação no encerramento. O que bloqueia impede publicar (dá para publicar mesmo assim)."
        actions={
          <Button variant="ghost" size="sm" onClick={() => query.refetch()} disabled={query.isFetching} className="gap-1">
            {query.isFetching ? <IconLoader2 className="size-4 animate-spin" /> : <IconRefresh className="size-4" />}
            Conferir agora
          </Button>
        }
      />

      {query.isError && <p className="text-sm text-destructive">{(query.error as Error).message}</p>}
      {!data && !query.isError && <Skeleton className="h-24 w-full" />}

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border p-4">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Bloqueiam a publicação</div>
              <div className={cn("mt-1 text-3xl font-semibold tabular-nums", blocking > 0 ? "text-rose-600" : "text-emerald-600")}>{blocking}</div>
              <div className="mt-1 text-xs text-muted-foreground">{blocking === 0 ? "nada impede publicar" : "corrija ou publique mesmo assim"}</div>
            </div>
            <div className="rounded-xl border border-border p-4">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Avisos</div>
              <div className={cn("mt-1 text-3xl font-semibold tabular-nums", warnings > 0 ? "text-amber-600" : "text-emerald-600")}>{warnings}</div>
              <div className="mt-1 text-xs text-muted-foreground">não impedem publicar</div>
            </div>
            <div className="rounded-xl border border-border p-4">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Resultado</div>
              <div className="mt-1 flex items-center gap-2 text-sm font-medium">
                {findings.length === 0 ? (
                  <>
                    <IconCircleCheck className="size-5 text-emerald-600" /> Nenhum achado
                  </>
                ) : blocking > 0 ? (
                  <>
                    <IconAlertOctagon className="size-5 text-rose-600" /> Publicação barrada
                  </>
                ) : (
                  <>
                    <IconAlertTriangle className="size-5 text-amber-600" /> Só avisos
                  </>
                )}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{findings.length} achado{findings.length === 1 ? "" : "s"} no rascunho salvo</div>
            </div>
          </div>

          {findings.length > 0 && (
            <Segmented
              value={only}
              onChange={setOnly}
              size="sm"
              options={[
                { value: "all", label: "Todos", count: findings.length },
                { value: "bloqueia", label: "Bloqueiam", count: blocking, tone: "danger" },
                { value: "avisa", label: "Avisos", count: warnings, tone: "warning" },
              ]}
            />
          )}

          {shown.length > 0 && <FindingList findings={shown} config={config} onGoTo={onGoTo} />}
        </>
      )}
    </section>
  );
}

/** Estado da quebra de vidro que o servidor devolve no 409 `CONFIG_BLOCKED`. */
export type BreakGlassState = { allowed: boolean; active?: boolean; expiresAt?: string };

/** Categorias do motivo — as mesmas do backend (`BREAK_GLASS_CATEGORIES`). */
export const BREAK_GLASS_CATEGORIES = [
  { value: "destino_removido", label: "Destino apagado ou desligado, conversas sem resposta" },
  { value: "falso_positivo", label: "O validador acusou um problema que não existe" },
  { value: "correcao_urgente", label: "Correção urgente que não espera o ajuste do problema" },
  { value: "outro", label: "Outro motivo (descreva)" },
] as const;
export type BreakGlassCategory = (typeof BREAK_GLASS_CATEGORIES)[number]["value"];
export const BREAK_GLASS_NOTE_MAX = 200;
export const BREAK_GLASS_NOTE_MIN_OTHER = 15;
export const BREAK_GLASS_MINUTES = [15, 30, 60] as const;

/** Mesmo critério do backend: e-mail ou 8+ dígitos (telefone, CPF). O servidor recusa de novo. */
export function looksLikePersonalData(text: string): boolean {
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text)) return true;
  return /\d(?:[\s.\-/()]*\d){7,}/.test(text);
}

export type BreakGlassInput = { category: BreakGlassCategory; note: string; minutes: number };

/** Texto para erro da publicação que não é a lista de achados (403, 409 do rascunho, 503…). */
export function publishErrorText(err: unknown): { title: string; description: string } {
  const code = (err as { code?: string } | null)?.code;
  const message = err instanceof Error ? err.message : "";
  switch (code) {
    case "VALIDATION_UNAVAILABLE":
      return { title: "Não deu para conferir agora", description: "A configuração não pôde ser conferida, então nada foi publicado. Tente de novo em instantes." };
    case "DRAFT_CHANGED":
      return { title: "O rascunho mudou", description: "O rascunho foi alterado enquanto a publicação era conferida (outra aba ou janela). Nada foi publicado: confira e publique de novo." };
    case "BREAK_GLASS_FORBIDDEN":
      return { title: "Sem permissão de quebra de vidro", description: "Publicar com problemas que bloqueiam exige a permissão de quebra de vidro, separada da de editar o agente. Corrija os problemas ou peça a um administrador." };
    case "BREAK_GLASS_REQUIRED":
      return { title: "Quebra de vidro vencida ou já usada", description: "A quebra de vidro vale para uma publicação e por pouco tempo. Abra outra, com o motivo, e publique de novo." };
    default:
      return { title: "Não foi publicado", description: message || "Erro ao publicar agente." };
  }
}

function formatTime(iso: string | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

/**
 * Publicação barrada: lista o que bloqueia. Achado crítico (outra
 * organização, formato inválido…) não tem contorno: só corrigir. Achado
 * flexibilizável pode ser publicado por quebra de vidro — motivo e validade
 * registrados, uma publicação só, e só para quem tem a permissão.
 */
export function PublishBlockedDialog({
  findings,
  critical,
  breakGlass,
  config,
  publishing,
  onCancel,
  onBreakGlassPublish,
  onGoTo,
}: {
  findings: ValidationFinding[];
  critical: ValidationFinding[];
  breakGlass: BreakGlassState;
  config: Record<string, unknown> | null;
  publishing: boolean;
  onCancel: () => void;
  /** Abre a quebra de vidro (sem `input` quando já há uma vigente) e publica. Lança a mensagem a mostrar. */
  onBreakGlassPublish: (input: BreakGlassInput | null) => Promise<void>;
  onGoTo: (t: ValidationTarget) => void;
}) {
  const [step, setStep] = React.useState<"list" | "form">("list");
  const [category, setCategory] = React.useState<BreakGlassCategory | null>(null);
  const [note, setNote] = React.useState("");
  const [minutes, setMinutes] = React.useState<string>("30");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const canBreakGlass = breakGlass.allowed && critical.length === 0;
  const activeUntil = breakGlass.active ? formatTime(breakGlass.expiresAt) : null;
  const trimmed = note.replace(/\s+/g, " ").trim();
  const personal = looksLikePersonalData(trimmed);
  const noteOk = trimmed.length <= BREAK_GLASS_NOTE_MAX && (category !== "outro" || trimmed.length >= BREAK_GLASS_NOTE_MIN_OTHER);
  const reasonOk = category !== null && noteOk && !personal;
  const working = busy || publishing;
  const d4 = useUiD4Active();

  const submit = async (input: BreakGlassInput | null) => {
    setBusy(true);
    setError(null);
    try {
      await onBreakGlassPublish(input);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não deu para publicar.");
    } finally {
      setBusy(false);
    }
  };

  const description = (
    <>
      {findings.length === 1 ? "Um ponto da configuração" : `${findings.length} pontos da configuração`} vão dar errado no atendimento.{" "}
      {critical.length > 0
        ? `${critical.length === 1 ? "Um deles não pode" : `${critical.length} deles não podem`} ser contornado${critical.length === 1 ? "" : "s"}: corrija e publique de novo.`
        : canBreakGlass
          ? "Corrija e publique de novo. Se for urgente, dá para publicar por quebra de vidro, com o motivo registrado."
          : "Corrija e publique de novo."}
    </>
  );
  const noteHint = personal
    ? "Não escreva telefone, e-mail ou CPF: o texto fica na trilha do agente."
    : `Sem dado de cliente. ${category === "outro" ? `Mínimo de ${BREAK_GLASS_NOTE_MIN_OTHER} caracteres. ` : ""}${trimmed.length}/${BREAK_GLASS_NOTE_MAX}.`;
  const confirmBreakGlass = () => category && void submit({ category, note: trimmed, minutes: Number(minutes) });
  const backToList = () => {
    setStep("list");
    setError(null);
  };

  if (d4) {
    const glass = (label: string, onClick: () => void, variant: "glass" | "primary" = "glass", disabled = working) => (
      <ButtonGlass type="button" variant={variant} className={variant === "primary" ? formDialogPrimaryClass : formDialogCancelClass} onClick={onClick} disabled={disabled}>
        {label}
      </ButtonGlass>
    );
    return (
      <FormDialog
        open
        onOpenChange={(o) => !o && onCancel()}
        busy={working}
        size="xl"
        className="d4-ag-dlg"
        title="A publicação foi barrada"
        description={description}
        footer={
          step === "list" ? (
            <>
              {canBreakGlass && activeUntil ? glass(`Publicar com a quebra de vidro aberta (até ${activeUntil})`, () => void submit(null)) : null}
              {canBreakGlass && !activeUntil ? glass("Publicar por quebra de vidro…", () => setStep("form")) : null}
              {glass("Corrigir", onCancel, "primary")}
            </>
          ) : (
            <>
              {glass("Voltar", backToList)}
              {glass(working ? "Publicando…" : "Abrir quebra de vidro e publicar", confirmBreakGlass, "primary", working || !reasonOk)}
            </>
          )
        }
      >
        <AgentFormContext.Provider value>
          <div className="d4-ag-flow" data-cols="1">
            {step === "list" ? (
              <FindingListD4
                findings={findings}
                config={config}
                onGoTo={(t) => {
                  onCancel();
                  onGoTo(t);
                }}
              />
            ) : (
              <>
                <div className="d4-callout d4-ag-callout" data-d4-tone="warning">
                  <IconAlertTriangle aria-hidden />
                  <p className="d4-callout-text">
                    A quebra de vidro vale para uma publicação deste agente, por você, até vencer. O motivo fica registrado na trilha do agente e gera alerta.
                  </p>
                </div>
                <FieldD4 label="Por que publicar com esses problemas agora?">
                  <RadioCardsD4<BreakGlassCategory | "">
                    label="Por que publicar com esses problemas agora?"
                    value={category ?? ""}
                    options={BREAK_GLASS_CATEGORIES}
                    onChange={(v) => v && setCategory(v)}
                  />
                </FieldD4>
                <FieldD4 label={category === "outro" ? "Descreva o motivo" : "Complemento (opcional)"} hint={personal ? <span className="d4-ag-err">{noteHint}</span> : noteHint}>
                  <FormTextarea value={note} maxLength={BREAK_GLASS_NOTE_MAX} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: destino apagado às 9h; corrijo amanhã cedo." rows={2} />
                </FieldD4>
                <FieldD4 label="Vale por">
                  <D4Seg label="Vale por" value={minutes} onChange={setMinutes} options={BREAK_GLASS_MINUTES.map((m) => ({ value: String(m), label: `${m} min` }))} />
                </FieldD4>
              </>
            )}
            {error ? (
              <p className="d4-ag-err" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        </AgentFormContext.Provider>
      </FormDialog>
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !working && onCancel()}>
      <DialogContent size="xl">
        <DialogHeader>
          <DialogTitle>A publicação foi barrada</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {step === "list" ? (
          <div className="space-y-4">
            <div className="max-h-[52vh] overflow-y-auto pr-1">
              <FindingList
                findings={findings}
                config={config}
                compact
                onGoTo={(t) => {
                  onCancel();
                  onGoTo(t);
                }}
              />
            </div>
            {error && <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              {canBreakGlass && activeUntil && (
                <Button variant="outline" onClick={() => void submit(null)} disabled={working} className="gap-1">
                  {working && <IconLoader2 className="size-4 animate-spin" />}
                  Publicar com a quebra de vidro aberta (até {activeUntil})
                </Button>
              )}
              {canBreakGlass && !activeUntil && (
                <Button variant="outline" onClick={() => setStep("form")} disabled={working} className="gap-1">
                  Publicar por quebra de vidro…
                </Button>
              )}
              <Button onClick={onCancel} disabled={working}>
                Corrigir
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning)]/10 p-3 text-sm text-foreground">
              A quebra de vidro vale para <b>uma</b> publicação deste agente, por você, até vencer. O motivo fica registrado na trilha do agente e gera alerta.
            </p>
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium">Por que publicar com esses problemas agora?</legend>
              <div className="space-y-1">
                {BREAK_GLASS_CATEGORIES.map((c) => (
                  <label key={c.value} className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-muted/60">
                    <input
                      type="radio"
                      name="break-glass-category"
                      value={c.value}
                      checked={category === c.value}
                      onChange={() => setCategory(c.value)}
                      className="mt-0.5"
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="space-y-1.5">
              <Label htmlFor="break-glass-note">{category === "outro" ? "Descreva o motivo" : "Complemento (opcional)"}</Label>
              <Textarea
                id="break-glass-note"
                value={note}
                maxLength={BREAK_GLASS_NOTE_MAX}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ex.: destino apagado às 9h; corrijo amanhã cedo."
                rows={2}
              />
              <p className={cn("text-xs", personal ? "text-destructive" : "text-muted-foreground")}>
                {noteHint}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Vale por</Label>
              <Segmented
                value={minutes}
                onChange={setMinutes}
                size="sm"
                options={BREAK_GLASS_MINUTES.map((m) => ({ value: String(m), label: `${m} min` }))}
              />
            </div>
            {error && <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={backToList} disabled={working}>
                Voltar
              </Button>
              <Button onClick={confirmBreakGlass} disabled={working || !reasonOk} className="gap-1">
                {working && <IconLoader2 className="size-4 animate-spin" />}
                Abrir quebra de vidro e publicar
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Mapa de roteamento ──────────────────────────────────────────────────

type RoutingNodeKind = "ai_agent" | "department" | "user" | "distribution_rule" | "queue";
type RoutingNode = { id: string; kind: RoutingNodeKind; name: string; active?: boolean; firstAttendance?: boolean; channelCount?: number; missing?: boolean };
type RoutingEdgeKind = "default" | "theme" | "rule" | "scope" | "onboarding" | "answer_by";
type RoutingEdge = { from: string; to: string; kind: RoutingEdgeKind; label: string; path: string; direct: boolean; themeId?: string };
type RoutingMapData = { nodes: RoutingNode[]; edges: RoutingEdge[] };

const EDGE_KIND: Record<RoutingEdgeKind, { label: string; tone: Tone }> = {
  default: { label: "Destino padrão", tone: "slate" },
  theme: { label: "Assunto", tone: "emerald" },
  rule: { label: "Atalho", tone: "violet" },
  scope: { label: "Fora do escopo", tone: "orange" },
  onboarding: { label: "Cadastro", tone: "sky" },
  answer_by: { label: "Quem responde", tone: "teal" },
};
const NODE_KIND: Record<RoutingNodeKind, string> = {
  ai_agent: "agente de IA",
  department: "departamento",
  user: "pessoa",
  distribution_rule: "regra de distribuição",
  queue: "fila",
};
const nodeKey = (n: { kind: string; id: string }) => `${n.kind}:${n.id}`;

export function RoutingMap({ currentAgentId }: { currentAgentId: string }) {
  const q = useQuery({
    queryKey: ["ai-agents-v2-routing-map"],
    queryFn: async () => {
      const res = await apiFetch("/api/ai-agents-v2/routing-map");
      return parseApiResponse<RoutingMapData>(res, "Erro ao montar o mapa de roteamento.");
    },
  });
  const data = q.data;
  const nodes = React.useMemo(() => new Map((data?.nodes ?? []).map((n) => [nodeKey(n), n])), [data]);
  const agents = (data?.nodes ?? [])
    .filter((n) => n.kind === "ai_agent" && !n.missing)
    .sort((a, b) => (a.id === currentAgentId ? -1 : b.id === currentAgentId ? 1 : a.name.localeCompare(b.name)));

  if (useAgentFormD4()) {
    return (
      <RoutingMapD4
        error={q.isError ? (q.error as Error).message : null}
        busy={q.isFetching}
        onReload={() => void q.refetch()}
        agents={
          data
            ? agents.map((a) => {
                const key = nodeKey(a);
                return {
                  id: a.id,
                  name: a.name,
                  current: a.id === currentAgentId,
                  off: a.active === false,
                  firstAttendance: Boolean(a.firstAttendance),
                  channels: a.channelCount ?? 0,
                  from: data.edges.filter((e) => e.to === key).map((e) => `${nodes.get(e.from)?.name ?? "?"} (${e.label})`),
                  rows: data.edges
                    .filter((e) => e.from === key)
                    .map((e) => {
                      const to = nodes.get(e.to);
                      const agent = to?.kind === "ai_agent";
                      return {
                        kind: EDGE_KIND[e.kind].label,
                        name: e.kind === "default" ? "—" : e.label,
                        direct: e.direct && e.kind === "theme",
                        to: to?.name ?? e.to,
                        toKind: to ? NODE_KIND[to.kind] : "",
                        problems: [to?.missing && "Não existe", agent && to.active === false && "Desligado", agent && to.id === a.id && "Ele mesmo"].filter((p): p is string => Boolean(p)),
                      };
                    }),
                };
              })
            : null
        }
      />
    );
  }

  return (
    <section className={cn(SURFACE, "space-y-4 p-5 sm:p-6")}>
      <BlockHeader
        icon={IconArrowsSplit}
        tone="indigo"
        title="Mapa de roteamento"
        description="Para onde cada agente da organização manda a conversa, por assunto e atalho, e quem recebe conversa nova. Vale a versão publicada de cada agente."
        actions={
          <Button variant="ghost" size="sm" onClick={() => q.refetch()} disabled={q.isFetching} className="gap-1">
            {q.isFetching ? <IconLoader2 className="size-4 animate-spin" /> : <IconRefresh className="size-4" />}
            Atualizar
          </Button>
        }
      />
      {q.isError && <p className="text-sm text-destructive">{(q.error as Error).message}</p>}
      {!data && !q.isError && <Skeleton className="h-24 w-full" />}
      {data && agents.length === 0 && <p className="text-sm text-muted-foreground">Nenhum agente publicado na organização.</p>}
      {data && agents.length > 0 && (
        <div className="space-y-3">
          {agents.map((a) => {
            const key = nodeKey(a);
            const out = data.edges.filter((e) => e.from === key);
            const incoming = data.edges.filter((e) => e.to === key).map((e) => ({ from: nodes.get(e.from), label: e.label }));
            const current = a.id === currentAgentId;
            return (
              <div key={key} className={cn("overflow-hidden rounded-xl border", current ? "border-foreground/30" : "border-border")}>
                <div className="flex flex-wrap items-center gap-2 border-b border-border/70 bg-slate-50 px-4 py-2.5 v2-dark:bg-muted/40">
                  <span className="text-[13.5px] font-semibold">{a.name}</span>
                  {current && <Pill tone="blue">este agente</Pill>}
                  {a.active === false && <Pill tone="rose">desligado</Pill>}
                  {a.firstAttendance && <Pill tone="emerald">recebe conversa nova</Pill>}
                  {(a.channelCount ?? 0) > 0 && <Pill tone="slate">{a.channelCount} número{a.channelCount === 1 ? "" : "s"}</Pill>}
                  {incoming.length > 0 && (
                    <span className="text-xs text-muted-foreground">
                      recebe de {incoming.map((i, idx) => `${i.from?.name ?? "?"} (${i.label})${idx < incoming.length - 1 ? ", " : ""}`).join("")}
                    </span>
                  )}
                </div>
                {out.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-muted-foreground">Nenhuma transferência configurada.</p>
                ) : (
                  <ul className="divide-y divide-border/60">
                    {out.map((e, i) => {
                      const to = nodes.get(e.to);
                      return (
                        <li key={`${e.path}-${i}`} className="flex flex-wrap items-center gap-2 px-4 py-2 text-[13px]">
                          <Pill tone={EDGE_KIND[e.kind].tone}>{EDGE_KIND[e.kind].label}</Pill>
                          <span className="font-medium">{e.label}</span>
                          {e.direct && e.kind === "theme" && <Pill tone="slate">direto</Pill>}
                          <IconArrowRight className="size-3.5 text-muted-foreground" />
                          <span>{to?.name ?? e.to}</span>
                          <span className="text-xs text-muted-foreground">{to ? NODE_KIND[to.kind] : ""}</span>
                          {to?.missing && <Pill tone="rose">não existe</Pill>}
                          {to?.kind === "ai_agent" && to.active === false && <Pill tone="rose">desligado</Pill>}
                          {to?.kind === "ai_agent" && to.id === a.id && <Pill tone="rose">ele mesmo</Pill>}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
