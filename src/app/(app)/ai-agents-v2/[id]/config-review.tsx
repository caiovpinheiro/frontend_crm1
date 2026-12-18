"use client";

/**
 * "Revisar com IA": um modelo escolhido aqui lê a ficha do agente, a
 * configuração e (se marcado) os atendimentos recentes e devolve sugestões
 * com a alteração exata. Quem configura escolhe quais aplicar — sempre no
 * rascunho; a versão publicada só muda ao publicar.
 */

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IconAlertCircle, IconArrowBackUp, IconCheck, IconChevronDown, IconCircleCheck, IconLoader2, IconSparkles, IconWand, IconX } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiFetch, parseApiResponse } from "@/lib/api";
import { cn } from "@/lib/utils";

import { D4Seg, IconChip, Pill, SURFACE, Segmented, type Tone } from "./ui";
import { ProtectedFieldsNotice, ProtectedTag, isProtectedChangePath } from "./protected-fields";

type Model = { id: string; name: string; provider?: "openai" | "anthropic"; hint?: string };

type Change = { path: string; op: "set" | "add" | "remove"; value?: unknown; before?: unknown };

type Suggestion = {
  id: string;
  titulo: string;
  gravidade: "alta" | "media" | "baixa";
  area: string;
  problema: string;
  evidencia: string;
  correcao: string;
  alteracoes: Change[];
  aplicavel: boolean;
  erro?: string;
  aplicada?: boolean;
  recusada?: boolean;
  atendimentos?: string[];
  pontos?: string[];
  rebaixada?: string;
  /** Campos protegidos que a sugestão tocaria (E0.7d): ignorados, só mudam à mão com publicação. */
  protegidos?: string[];
};

type Run = {
  id: string;
  status: "running" | "done" | "error";
  params: { model: string; includeTurns: boolean; days: number; scope?: "problemas" | "texto" };
  resumo: string | null;
  suggestions: Suggestion[];
  error: string | null;
  costUsd: number;
  createdAt: string;
  finishedAt: string | null;
  configHash: string | null;
  descartadas: number;
};

/** Dimensões da revisão do texto. Outras áreas (revisão com prova) ficam neutras. */
const AREA_TONE: Record<string, Tone> = { Conflito: "rose", "Falta escrever": "violet", Direção: "sky", Qualidade: "slate" };

const SEVERITY: Record<Suggestion["gravidade"], { label: string; tone: Tone }> = {
  alta: { label: "Alta", tone: "rose" },
  media: { label: "Média", tone: "amber" },
  baixa: { label: "Baixa", tone: "slate" },
};

const OP_LABEL: Record<Change["op"], string> = { set: "trocar", add: "acrescentar", remove: "tirar" };

async function send<T>(url: string, body: unknown, fallback: string): Promise<T> {
  const res = await apiFetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return parseApiResponse<T>(res, fallback);
}

function dateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function show(v: unknown): string {
  if (v === undefined || v === null || v === "") return "(vazio)";
  const plainList = Array.isArray(v) && v.every((x) => typeof x === "string" || typeof x === "number");
  const s = typeof v === "string" ? v : plainList ? (v as unknown[]).map((x) => `• ${x}`).join("\n") : JSON.stringify(v, null, 1);
  return s.length > 600 ? `${s.slice(0, 600)}…` : s;
}

const SCOPE_OPTIONS = [
  { value: "problemas", label: "Problemas com prova" },
  { value: "texto", label: "Texto da configuração" },
] as const;
const DAY_OPTIONS = [
  { value: "7", label: "7 dias" },
  { value: "15", label: "15 dias" },
  { value: "30", label: "30 dias" },
] as const;

export function ConfigReviewCard({
  agentId,
  models,
  defaultModel,
  dirty,
  saving,
  onApplied,
  variant,
}: {
  agentId: string;
  models: Model[];
  defaultModel: string;
  /** Há alterações na tela ainda não salvas no rascunho. */
  dirty: boolean;
  saving: boolean;
  /** Recarrega a configuração do servidor depois de aplicar. */
  onApplied: () => void;
  variant?: "d4";
}) {
  const queryClient = useQueryClient();
  const { confirm, dialog } = useConfirm();
  const [model, setModel] = React.useState(() => (models.some((m) => m.id === defaultModel) ? defaultModel : models[0]?.id ?? ""));
  const [scope, setScope] = React.useState<"problemas" | "texto">("problemas");
  const [includeTurns, setIncludeTurns] = React.useState(true);
  const [days, setDays] = React.useState<"7" | "15" | "30">("7");
  const [runId, setRunId] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [open, setOpen] = React.useState<Set<string>>(new Set());

  const runs = useQuery({
    queryKey: ["ai-agents-v2-review", agentId],
    queryFn: () => apiFetch(`/api/ai-agents-v2/${agentId}/review`).then((res) => parseApiResponse<{ runs: Run[]; currentConfigHash: string | null }>(res, "Erro ao carregar as revisões.")),
    refetchInterval: (q) => ((q.state.data?.runs ?? []).some((r) => r.status === "running") ? 4000 : false),
  });
  const list = runs.data?.runs ?? [];
  const lastDone = list.find((r) => r.status === "done");
  const current = list.find((r) => r.id === runId) ?? list[0] ?? null;
  const running = list.some((r) => r.status === "running");

  // Ao trocar de revisão (ou ela terminar), limpa a seleção: nada vem marcado.
  const currentKey = current ? `${current.id}:${current.status}` : "";
  const [pickedFor, setPickedFor] = React.useState("");
  if (pickedFor !== currentKey) {
    setPickedFor(currentKey);
    setSelected(new Set());
  }

  const start = useMutation({
    mutationFn: () => send<{ runId: string }>(`/api/ai-agents-v2/${agentId}/review`, { model, includeTurns, days: Number(days), scope }, "Erro ao iniciar a revisão."),
    onSuccess: (r) => {
      setRunId(r.runId);
      queryClient.invalidateQueries({ queryKey: ["ai-agents-v2-review", agentId] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao iniciar a revisão."),
  });

  const apply = useMutation({
    mutationFn: (ids: string[]) =>
      send<{ applied: string[]; failed: Array<{ id: string; erro: string; protegidos?: string[] }> }>(`/api/ai-agents-v2/${agentId}/review/${current!.id}/apply`, { suggestionIds: ids }, "Erro ao aplicar."),
    onSuccess: (r) => {
      if (r.applied.length > 0) {
        toast.success(`${r.applied.length} ${r.applied.length === 1 ? "sugestão aplicada" : "sugestões aplicadas"} no rascunho. Teste antes de publicar.`);
        onApplied();
      }
      for (const f of r.failed) toast.error(`${f.id}: ${f.erro}`);
      setSelected(new Set());
      queryClient.invalidateQueries({ queryKey: ["ai-agents-v2-review", agentId] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao aplicar."),
  });

  const refuse = useMutation({
    mutationFn: (v: { suggestionId: string; refused: boolean }) =>
      send<{ ok: true }>(`/api/ai-agents-v2/${agentId}/review/${current!.id}/refuse`, v, "Erro ao recusar."),
    onSuccess: (_r, v) => {
      if (v.refused) setSelected((cur) => { const next = new Set(cur); next.delete(v.suggestionId); return next; });
      queryClient.invalidateQueries({ queryKey: ["ai-agents-v2-review", agentId] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao recusar."),
  });

  // Mesma configuração da última revisão: rodar de novo só traz variações.
  const runReview = async () => {
    const unchanged = !!lastDone?.configHash && lastDone.configHash === runs.data?.currentConfigHash && !dirty;
    if (unchanged) {
      const ok = await confirm({
        title: "Nada mudou desde a última revisão",
        description: "A configuração é a mesma da revisão de " + dateTime(lastDone!.createdAt) + ". Rodar de novo tende a trazer só outras formas de dizer as mesmas coisas. Aplique ou recuse as sugestões dela primeiro — a próxima revisão não repete o que foi recusado.",
        confirmLabel: "Revisar mesmo assim",
        cancelLabel: "Ver a última",
      });
      if (!ok) {
        setRunId(lastDone!.id);
        return;
      }
    }
    start.mutate();
  };

  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };

  const groups: Array<["openai" | "anthropic", string]> = [
    ["openai", "OpenAI"],
    ["anthropic", "Anthropic (Claude)"],
  ];
  const suggestions = current?.status === "done" ? current.suggestions : [];
  const applicable = suggestions.filter((s) => s.aplicavel && !s.aplicada && !s.recusada);
  const openHigh = suggestions.filter((s) => s.gravidade === "alta" && !s.aplicada && !s.recusada).length;
  const blockApply = dirty || saving;

  const intro = scope === "texto"
    ? "Um modelo lê o que está escrito — regras, assuntos, atalhos, mensagens — e aponta o que falta escrever, onde a direção não está clara, o que pode ficar mais enxuto e o que se contradiz. Não precisa de atendimentos. Você aplica ou recusa cada sugestão, só no rascunho."
    : "Um modelo lê as regras do agente e os atendimentos recentes e aponta problemas com prova. Você aplica ou recusa cada um — só no rascunho — e a próxima revisão não repete o que foi decidido.";
  const changeScope = (v: "problemas" | "texto") => {
    setScope(v);
    setIncludeTurns(v === "problemas");
  };

  const busy = running || start.isPending;
  const controls = variant === "d4" ? (
    <>
      <div className="d4-ag-chead">
        <span className="d4-scard-ic" aria-hidden>
          <IconSparkles />
        </span>
        <h3 className="d4-scard-title">Revisar com IA</h3>
      </div>
      <p className="d4-ag-desc">{intro}</p>
      <div className="d4-ag-row2">
        <div className="d4-ag-field">
          <span className="d4-ag-label">O que revisar</span>
          <D4Seg
            label="O que revisar"
            value={scope}
            onChange={changeScope}
            options={SCOPE_OPTIONS}
          />
        </div>
        <div className="d4-ag-field">
          <label className="d4-ag-label" htmlFor="ag-review-model">
            Modelo que revisa
          </label>
          <select id="ag-review-model" className="d4-ag-select" value={model} onChange={(e) => setModel(e.target.value)}>
            {groups.map(([provider, label]) => {
              const own = models.filter((m) => (m.provider ?? "openai") === provider);
              return own.length ? (
                <optgroup key={provider} label={label}>
                  {own.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              ) : null;
            })}
          </select>
        </div>
      </div>
      {scope === "texto" ? (
        <p className="d4-meta">
          Quatro dimensões: <strong>Falta escrever</strong> (situação sem instrução), <strong>Direção</strong> (não diz o que fazer), <strong>Qualidade</strong> (longo, repetido, jargão) e <strong>Conflito</strong> (regras que se contradizem). Avalia a escrita, não o negócio.
        </p>
      ) : null}
      <div className="d4-ag-row">
        <label className="d4-ag-chk">
          <input type="checkbox" className="d4-check" checked={includeTurns} onChange={(e) => setIncludeTurns(e.target.checked)} />
          Incluir atendimentos dos últimos
        </label>
        <D4Seg label="Período dos atendimentos" value={days} onChange={setDays} options={DAY_OPTIONS} disabled={!includeTurns} />
      </div>
      <div className="d4-ag-row">
        <button type="button" className="d4-btn d4-ag-hb" disabled={!model || busy} onClick={() => void runReview()}>
          {busy ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconSparkles aria-hidden />}
          <span>{running ? "Revisando…" : "Revisar com IA"}</span>
        </button>
      </div>
      <p className="d4-meta">
        Usa a chave do agente (a mesma de Publicação). Modelos maiores revisam melhor e custam mais; a revisão leva de 30 s a 3 min e lê até 80 atendimentos. Confira cada alteração antes de aplicar.
      </p>
    </>
  ) : (
    <>
      <div className="flex items-start gap-3">
        <IconChip icon={IconWand} tone="violet" />
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold leading-tight">Revisar com IA</h3>
          <p className="text-[13px] text-muted-foreground">
            {intro}
          </p>
        </div>
      </div>

      <div className="space-y-1">
        <span className="text-xs font-medium text-muted-foreground">O que revisar</span>
        <Segmented
          size="sm"
          value={scope}
          onChange={changeScope}
          options={SCOPE_OPTIONS}
        />
        {scope === "texto" && (
          <p className="text-xs text-muted-foreground">
            Quatro dimensões: <strong>Falta escrever</strong> (situação sem instrução), <strong>Direção</strong> (não diz o que fazer), <strong>Qualidade</strong> (longo, repetido, jargão) e <strong>Conflito</strong> (regras que se contradizem). Avalia a escrita, não o negócio.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1 space-y-1">
          <span className="text-xs font-medium text-muted-foreground">Modelo que revisa</span>
          <Select value={model} onValueChange={setModel}>
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Escolha o modelo" />
            </SelectTrigger>
            <SelectContent>
              {groups.flatMap(([provider, label]) =>
                models
                  .filter((m) => (m.provider ?? "openai") === provider)
                  .map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name} · {label}
                    </SelectItem>
                  )),
              )}
            </SelectContent>
          </Select>
        </div>
        <label className="flex h-9 items-center gap-2 text-sm">
          <input type="checkbox" checked={includeTurns} onChange={(e) => setIncludeTurns(e.target.checked)} className="size-4 accent-primary" />
          Incluir atendimentos dos últimos
        </label>
        <Segmented
          size="sm"
          value={days}
          onChange={setDays}
          options={DAY_OPTIONS}
          className={cn(!includeTurns && "pointer-events-none opacity-50")}
        />
        <Button size="sm" className="gap-1.5" disabled={!model || running || start.isPending} onClick={() => void runReview()}>
          {running || start.isPending ? <IconLoader2 className="size-4 animate-spin" /> : <IconWand className="size-4" />}
          {running ? "Revisando…" : "Revisar"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Usa a chave do agente (a mesma de Publicação). Modelos maiores revisam melhor e custam mais; a revisão leva de 30 s a 3 min e lê até 80 atendimentos. Confira cada alteração antes de aplicar.
      </p>
    </>
  );

  return (
    <section className={variant === "d4" ? "d4-scard d4-ag-c" : cn(SURFACE, "space-y-4 p-5")}>
      {dialog}
      {controls}

      {list.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {list.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRunId(r.id)}
              className={cn(
                "rounded-lg border px-2 py-1 text-xs",
                r.id === current?.id ? "border-primary bg-primary/5 font-medium" : "border-border text-muted-foreground hover:bg-muted/40",
              )}
            >
              {dateTime(r.createdAt)} · {models.find((m) => m.id === r.params.model)?.name ?? r.params.model}
              {r.status === "running" ? " · em andamento" : r.status === "error" ? " · falhou" : ""}
            </button>
          ))}
        </div>
      )}

      {current?.status === "running" && (
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          <IconLoader2 className="size-4 animate-spin" /> Revisando a configuração com {models.find((m) => m.id === current.params.model)?.name ?? current.params.model}…
        </div>
      )}
      {current?.status === "error" && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 v2-dark:border-rose-500/30 v2-dark:bg-rose-500/10 v2-dark:text-rose-300">
          <IconAlertCircle className="mt-0.5 size-4 shrink-0" /> {current.error ?? "A revisão falhou."}
        </div>
      )}

      {current?.status === "done" && (
        <div className="space-y-3">
          {openHigh === 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 v2-dark:border-emerald-500/30 v2-dark:bg-emerald-500/10 v2-dark:text-emerald-300">
              <IconCircleCheck className="mt-0.5 size-4 shrink-0" />
              <span>
                Nenhum problema grave comprovado{suggestions.length > 0 ? " em aberto" : ""}. {suggestions.length > 0 ? "O que sobrou é ajuste fino: aplique o que fizer sentido e recuse o resto." : "A configuração está coerente com os atendimentos lidos."}
              </span>
            </div>
          )}
          {current.resumo && <p className="rounded-xl bg-slate-50 p-3 text-sm v2-dark:bg-muted/40">{current.resumo}</p>}
          <p className="text-xs text-muted-foreground">
            {suggestions.length} {suggestions.length === 1 ? "sugestão" : "sugestões"} · {applicable.length} com alteração pronta para aplicar
            {current.descartadas > 0 && ` · ${current.descartadas} descartada(s) por já estarem na configuração ou terem sido recusadas antes`}
            {current.costUsd > 0 && ` · custo ~US$ ${current.costUsd.toFixed(3).replace(".", ",")}`}
          </p>
          <p className="text-xs text-muted-foreground">Gravidade alta só com um atendimento (T01…) ou ponto de atenção grave da ficha (G-001…) que prove o dano ao cliente.</p>

          <ul className="space-y-2">
            {suggestions.map((s) => {
              const sev = SEVERITY[s.gravidade];
              const expanded = open.has(s.id);
              const canPick = s.aplicavel && !s.aplicada && !s.recusada;
              const proofs = [...(s.atendimentos ?? []), ...(s.pontos ?? [])];
              return (
                <li key={s.id} className={cn("rounded-xl border border-border", s.recusada && "opacity-60")}>
                  <div className="flex items-start gap-3 p-3">
                    <input
                      type="checkbox"
                      aria-label={`Aplicar ${s.titulo}`}
                      disabled={!canPick}
                      checked={selected.has(s.id)}
                      onChange={() => setSelected((cur) => toggle(cur, s.id))}
                      className="mt-1 size-4 accent-primary disabled:opacity-40"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-muted-foreground">{s.id}</span>
                        <span className="text-sm font-medium">{s.titulo}</span>
                        <Pill tone={sev.tone}>{sev.label}</Pill>
                        {s.area && <Pill tone={AREA_TONE[s.area] ?? "slate"}>{s.area}</Pill>}
                        {s.aplicada && (
                          <Pill tone="emerald" icon={IconCheck}>
                            aplicada
                          </Pill>
                        )}
                        {s.recusada && <Pill tone="slate">recusada</Pill>}
                        {!s.aplicavel && s.alteracoes.length === 0 && <Pill tone="sky">fazer à mão</Pill>}
                        {!s.aplicavel && s.alteracoes.length > 0 && !s.protegidos?.length && <Pill tone="rose">não aplicável</Pill>}
                        {!!s.protegidos?.length && !s.aplicada && <ProtectedTag />}
                      </div>
                      {s.problema && <p className="text-[13px]">{s.problema}</p>}
                      {s.correcao && (
                        <p className="text-[13px] text-muted-foreground">
                          <span className="font-medium text-foreground">Correção: </span>
                          {s.correcao}
                        </p>
                      )}
                      {s.protegidos?.length && !s.aplicada ? (
                        <ProtectedFieldsNotice protegidos={s.protegidos} />
                      ) : (
                        s.erro && <p className="text-xs text-rose-600 v2-dark:text-rose-300">{s.erro}</p>
                      )}
                      {proofs.length > 0 && (
                        <p className="text-[11px] text-muted-foreground">
                          Prova: <span className="font-mono">{proofs.join(", ")}</span>
                        </p>
                      )}
                      {s.rebaixada && <p className="text-[11px] text-amber-700 v2-dark:text-amber-300">Era alta; ficou média: {s.rebaixada.toLowerCase()}</p>}
                      {s.alteracoes.length > 0 && (
                        <ul className="space-y-0.5">
                          {s.alteracoes.map((a, i) => (
                            <li key={i} className="truncate font-mono text-[11px] text-muted-foreground" title={a.path}>
                              {OP_LABEL[a.op]} · {a.path}
                              {!s.aplicada && isProtectedChangePath(a.path, s.protegidos) && (
                                <span className="ml-1.5 font-sans font-medium text-amber-700 v2-dark:text-amber-300">· protegido, ignorado</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    {!s.aplicada && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="shrink-0 gap-1 text-xs"
                        disabled={refuse.isPending}
                        onClick={() => refuse.mutate({ suggestionId: s.id, refused: !s.recusada })}
                        title={s.recusada ? "Volta a valer; pode ser sugerida de novo" : "Não faz sentido: a próxima revisão não sugere de novo"}
                      >
                        {s.recusada ? <IconArrowBackUp className="size-3.5" /> : <IconX className="size-3.5" />}
                        {s.recusada ? "Desfazer" : "Recusar"}
                      </Button>
                    )}
                    {(s.evidencia || s.alteracoes.length > 0) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="shrink-0 gap-1 text-xs"
                        onClick={() => setOpen((cur) => toggle(cur, s.id))}
                        aria-expanded={expanded}
                      >
                        Detalhes <IconChevronDown className={cn("size-3.5 transition-transform", expanded && "rotate-180")} />
                      </Button>
                    )}
                  </div>
                  {expanded && (
                    <div className="space-y-2 border-t border-border p-3 text-xs">
                      {s.evidencia && (
                        <p>
                          <span className="font-medium">Evidência: </span>
                          <span className="text-muted-foreground">{s.evidencia}</span>
                        </p>
                      )}
                      {s.alteracoes.map((a, i) => (
                        <div key={i} className="space-y-1 rounded-lg bg-slate-50 p-2 v2-dark:bg-muted/40">
                          <div className="grid gap-2 sm:grid-cols-2">
                            <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded bg-rose-50 p-1.5 text-[11px] v2-dark:bg-rose-500/10">
                              {show(a.before)}
                            </pre>
                            <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded bg-emerald-50 p-1.5 text-[11px] v2-dark:bg-emerald-500/10">
                              {a.op === "remove" && a.value === undefined ? "(remover o item)" : `${a.op === "set" ? "" : a.op === "add" ? "+ " : "− "}${show(a.value)}`}
                            </pre>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {applicable.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="sm"
                disabled={selected.size === 0 || blockApply || apply.isPending}
                onClick={() => apply.mutate([...selected])}
                className="gap-1.5"
              >
                {apply.isPending ? <IconLoader2 className="size-4 animate-spin" /> : <IconCheck className="size-4" />}
                Aplicar {selected.size > 0 ? `${selected.size} ` : ""}no rascunho
              </Button>
              <button
                type="button"
                className="text-xs text-muted-foreground underline-offset-2 hover:underline"
                onClick={() => setSelected(selected.size === applicable.length ? new Set() : new Set(applicable.map((s) => s.id)))}
              >
                {selected.size === applicable.length ? "Desmarcar todas" : "Marcar todas"}
              </button>
              <span className="text-xs text-muted-foreground">
                {blockApply ? "Aguarde salvar as alterações da tela." : "A versão publicada não muda; teste e publique depois."}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
