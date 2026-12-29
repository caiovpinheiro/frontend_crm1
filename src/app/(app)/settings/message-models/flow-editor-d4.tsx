"use client";

/**
 * Editor de Flow na nova interface. O protótipo não tem esta tela: segue a janela
 * "Criar template" (edição à esquerda, prévia à direita, "Mais opções" no fim) e a
 * barra "Alterações não salvas" de Funis e etapas.
 *
 * Mesmas chamadas e mesmo conteúdo da clássica
 * (`features/legacy-v1/settings/message-models/flows-id.tsx`, de onde vêm as contas).
 * Três situações, como lá: rascunho do CRM (edita tudo), flow que já está na Meta (só
 * "Gravar em") e flow fora de uso (só o aviso).
 */
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconBrandWhatsapp,
  IconCalendar,
  IconChevronDown,
  IconChevronLeft,
  IconCircleCheck,
  IconHierarchy,
  IconInfoCircle,
  IconLoader2,
  IconLock,
  IconPaperclip,
  IconPencil,
  IconPhoto,
  IconPlus,
  IconRefresh,
  IconSend,
  IconTrash,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Callout, D4Checkbox, D4Field, D4Input, D4Section, D4Select, D4SettingsCard, D4State } from "@/components/crm/d4";
import { D4ErrorState } from "@/components/crm/d4/d4-error-state";
import { ConfirmDialogD4 } from "@/components/ui/confirm-d4";
import {
  DEFAULT_DEAL_NATIVE_FIELDS,
  coerceOptions,
  fieldTypeNeedsOptions,
  isFileFieldType,
  mappingSelectValue,
  newScreen,
  prepareDraftForPublish,
  resolveFlowFieldKey,
  toUpsertInput,
  type CustomFieldOpt,
  type FlowDefDetail,
  type FlowFieldRow,
  type FlowScreenRow,
  type MappingNativeOpt,
} from "@/features/legacy-v1/settings/message-models/flows-id";
import { useLeaveGuard } from "@/features/settings/use-leave-guard";
import { ApiError, apiUrl } from "@/lib/api";

import { SETTINGS_HUB_BACK, SettingsV2Shell } from "../_v2-shell";
import { WA_TEMPLATES_HREF } from "./d4-routes";
import {
  FLOW_CATEGORY_PT,
  categoryOptions,
  mappingOf,
  mappingOptions,
  newQuestion,
  payloadKey,
  publishProblem,
  publishedOrder,
  questionName,
  remapOpen,
  screenName,
  toDraft,
  typeLabel,
  typeOptions,
  validationText,
  type PublishProblem,
} from "./flow-editor-logic";

const FLOWS_HREF = `${WA_TEMPLATES_HREF}?tab=flows`;
const flowUrl = (id: string, rest = "") => apiUrl(`/api/whatsapp-flow-definitions/${encodeURIComponent(id)}${rest}`);

function plural(n: number, one: string, other: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : other}`;
}

async function readJson<T>(r: Response, fallback: string): Promise<T> {
  const j = (await r.json().catch(() => ({}))) as T & { message?: unknown };
  if (!r.ok) throw new Error(typeof j?.message === "string" ? j.message : fallback);
  return j;
}

/** Leva o foco a um controle que acabou de aparecer. */
function focusSoon(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

export function FlowEditorD4() {
  const params = useParams();
  const id = typeof params?.id === "string" ? params.id : "";
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ["whatsapp-flow-definition", id],
    queryFn: async () => {
      const r = await fetch(flowUrl(id));
      if (!r.ok) throw new ApiError(r.status === 404 ? "Flow não encontrado." : "Não foi possível abrir o flow.", r.status);
      return r.json() as Promise<FlowDefDetail>;
    },
    enabled: Boolean(id),
  });
  const status = error instanceof ApiError ? error.status : null;

  return (
    <SettingsV2Shell
      back={SETTINGS_HUB_BACK}
      title="Templates do WhatsApp › Flow"
      icon={<IconHierarchy size={22} />}
      // O mesmo voltar de "‹ Conversas" e "‹ Produtos". É link para a saída com mudança não salva pedir confirmação.
      tabs={
        <Link className="d4-btn" data-variant="ghost" href={FLOWS_HREF}>
          <IconChevronLeft aria-hidden />
          Flows
        </Link>
      }
    >
      {data ? (
        <Editor key={id} id={id} loaded={data} />
      ) : (
        <D4SettingsCard icon={IconHierarchy} title="Flow">
          {isLoading ? (
            <D4State kind="loading" title="Carregando o flow…" headingLevel={3} />
          ) : !id || status === 404 ? (
            <D4State
              kind="error"
              title="Flow não encontrado"
              text="Ele pode ter sido excluído. Volte à lista para escolher outro."
              headingLevel={3}
              actions={
                <Link className="d4-btn" href={FLOWS_HREF}>
                  Ver todos os flows
                </Link>
              }
            />
          ) : status === 403 ? (
            <D4State kind="denied" title="Sem acesso a este flow" text="Só administrador ou gestor abre o editor de flows." headingLevel={3} />
          ) : (
            <D4ErrorState error={error} onRetry={() => void refetch()} headingLevel={3} />
          )}
        </D4SettingsCard>
      )}
    </SettingsV2Shell>
  );
}

type MappingFields = { nativeFields: MappingNativeOpt[]; customFields: CustomFieldOpt[] };

/** Campos do negócio para "Gravar em": a mesma consulta e a mesma reserva da clássica. */
function useMappingFields() {
  const q = useQuery({
    queryKey: ["whatsapp-flow-deal-mapping-fields"],
    queryFn: async (): Promise<MappingFields> => {
      const r = await fetch(apiUrl("/api/whatsapp-flow-definitions/lead-mapping-fields"));
      if (r.ok) return r.json() as Promise<MappingFields>;
      const fallback = await fetch(apiUrl("/api/custom-fields?entity=deal"));
      if (!fallback.ok) throw new Error("Não foi possível carregar os campos do negócio.");
      const j: unknown = await fallback.json();
      return { nativeFields: DEFAULT_DEAL_NATIVE_FIELDS, customFields: Array.isArray(j) ? (j as CustomFieldOpt[]) : [] };
    },
    staleTime: 0,
  });
  return {
    native: q.data?.nativeFields ?? DEFAULT_DEAL_NATIVE_FIELDS,
    custom: q.data?.customFields ?? [],
    loading: q.isLoading,
    failed: q.isError && !q.data,
    retry: () => void q.refetch(),
  };
}
type Fields = ReturnType<typeof useMappingFields>;

function Editor({ id, loaded }: { id: string; loaded: FlowDefDetail }) {
  const qc = useQueryClient();
  const fields = useMappingFields();
  const [seen, setSeen] = React.useState(loaded);
  const [base, setBase] = React.useState(loaded);
  const [draft, setDraft] = React.useState(() => toDraft(loaded));
  const [screenIdx, setScreenIdx] = React.useState(0);
  const [open, setOpen] = React.useState<Record<string, boolean>>({});
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [problem, setProblem] = React.useState<PublishProblem | null>(null);
  const [asking, setAsking] = React.useState<"publish" | "sync" | "screen" | null>(null);
  const [publishError, setPublishError] = React.useState<string | null>(null);

  const dirty = React.useMemo(() => payloadKey(draft) !== payloadKey(toDraft(base)), [draft, base]);

  // O flow chegou de novo do CRM: sem mudança pendente, a tela acompanha; com mudança, o que foi escrito fica.
  if (loaded !== seen) {
    setSeen(loaded);
    if (loaded !== base) {
      setBase(loaded);
      if (!dirty) setDraft(toDraft(loaded));
    }
  }

  const current = Math.min(screenIdx, Math.max(0, draft.screens.length - 1));
  const screen = draft.screens[current] ?? null;
  const linked = Boolean(draft.metaFlowId?.trim());
  const editable = !linked && draft.status === "DRAFT";
  const total = draft.screens.reduce((n, s) => n + s.fields.length, 0);
  const name = draft.name.trim() || "Flow sem nome";

  function accept(row: FlowDefDetail, sent: FlowDefDetail) {
    const next = qc.setQueryData<FlowDefDetail>(["whatsapp-flow-definition", id], row) ?? row;
    setBase(next);
    setOpen((o) => ({ ...o, ...remapOpen(o, sent, next) }));
    const key = payloadKey(sent);
    setDraft((cur) => (payloadKey(cur) === key ? toDraft(next) : cur));
    return next;
  }

  const save = useMutation({
    mutationFn: async (d: FlowDefDetail) => {
      const r = await fetch(flowUrl(id), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toUpsertInput(d)),
      });
      return readJson<FlowDefDetail>(r, "Erro ao salvar.");
    },
    onSuccess: (row, sent) => {
      accept(row, sent);
      void qc.invalidateQueries({ queryKey: ["whatsapp-flow-definitions"] });
    },
  });

  const publish = useMutation({
    mutationFn: async () => {
      const r = await fetch(flowUrl(id, "/publish"), { method: "POST" });
      const text = await r.text();
      let j: { message?: unknown; validationErrors?: unknown; metaFlowId?: string } = {};
      try {
        j = text ? (JSON.parse(text) as typeof j) : {};
      } catch {
        throw new Error(`A resposta não chegou inteira (código ${r.status}). Confira na lista de Flows se ele foi publicado antes de tentar de novo.`);
      }
      if (!r.ok) {
        const extra = validationText(j.validationErrors);
        const message = typeof j.message === "string" ? j.message : `Erro ao publicar (código ${r.status}).`;
        throw new Error(extra ? `${message} (${extra})` : message);
      }
      return j;
    },
    onSuccess: async (out) => {
      toast.success(out.metaFlowId ? `Flow publicado. Código na Meta: ${out.metaFlowId}` : "Flow publicado.");
      void qc.invalidateQueries({ queryKey: ["whatsapp-flow-definitions"] });
      await qc.invalidateQueries({ queryKey: ["whatsapp-flow-definition", id] });
    },
  });

  const sync = useMutation({
    mutationFn: async () => readJson<FlowDefDetail>(await fetch(flowUrl(id, "/sync-from-meta"), { method: "POST" }), "Erro ao atualizar as perguntas."),
    onSuccess: (row) => {
      const next = qc.setQueryData<FlowDefDetail>(["whatsapp-flow-definition", id], row) ?? row;
      setBase(next);
      setDraft(toDraft(next));
      setAsking(null);
      toast.success("Perguntas atualizadas a partir da Meta.");
    },
    onError: (e: Error) => {
      setAsking(null);
      toast.error(e.message);
    },
  });
  const busy = save.isPending || publish.isPending || sync.isPending;
  const leave = useLeaveGuard(dirty && !busy, `“${name}”`);

  const edit = (fn: (d: FlowDefDetail) => FlowDefDetail) => {
    setProblem(null);
    setDraft(fn);
  };
  const patchScreen = (idx: number, fn: (s: FlowScreenRow) => FlowScreenRow) =>
    edit((d) => ({ ...d, screens: d.screens.map((s, i) => (i === idx ? fn(s) : s)) }));
  const patchField = (fieldId: string, patch: Partial<FlowFieldRow>) =>
    edit((d) => ({
      ...d,
      screens: d.screens.map((s) => ({ ...s, fields: s.fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f)) })),
    }));

  function onSave() {
    save.mutate(draft, {
      onSuccess: (row) => toast.success(row.status === "PUBLISHED" ? "Campos salvos." : "Rascunho salvo."),
      onError: (e) => toast.error(e.message),
    });
  }

  function askPublish() {
    const p = publishProblem(draft);
    setProblem(p);
    if (!p) {
      setPublishError(null);
      setAsking("publish");
      return;
    }
    toast.error(p.message);
    setScreenIdx(p.screen);
    if (!p.fieldId) return;
    if (p.at === "key") {
      setMoreOpen(true);
      focusSoon(`d4-fe-key-${p.fieldId}`);
    } else {
      setOpen((o) => ({ ...o, [p.fieldId as string]: true }));
      focusSoon(`d4-fe-opt-${p.fieldId}-0`);
    }
  }

  // Como na clássica: salva primeiro (com as chaves acertadas) e só depois publica.
  async function onPublish() {
    const prepared = prepareDraftForPublish(draft);
    setPublishError(null);
    setDraft(prepared);
    try {
      await save.mutateAsync(prepared);
      await publish.mutateAsync();
      setAsking(null);
    } catch (e) {
      setPublishError(e instanceof Error ? e.message : "Erro ao publicar.");
    }
  }

  function addScreen() {
    edit((d) => ({ ...d, screens: [...d.screens, newScreen(d.screens.length)] }));
    setScreenIdx(draft.screens.length);
    focusSoon("d4-fe-screen-title");
  }

  function removeScreen() {
    setAsking(null);
    edit((d) => ({ ...d, screens: d.screens.filter((_, i) => i !== current) }));
    setScreenIdx(Math.max(0, Math.min(current, draft.screens.length - 2)));
    focusSoon("d4-fe-screen-title");
  }

  function addQuestion() {
    if (!screen) return;
    const f = newQuestion(draft, screen);
    patchScreen(current, (s) => ({ ...s, fields: [...s.fields, f] }));
    setOpen((o) => ({ ...o, [f.id]: true }));
    focusSoon(`d4-fe-label-${f.id}`);
  }

  const unmapped = draft.screens.reduce((n, s) => n + s.fields.filter((f) => !mappingSelectValue(f)).length, 0);
  const published = draft.status === "PUBLISHED";

  return (
    <>
      <D4SettingsCard
        className="d4-fe"
        icon={IconHierarchy}
        title={name}
        meta={[
          plural(draft.screens.length, "tela", "telas"),
          plural(total, "pergunta", "perguntas"),
          linked ? `Código na Meta ${draft.metaFlowId}` : editable ? "Criado no CRM, ainda fora da Meta" : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <span className="d4-j2-badge" data-tone={published ? "success" : "neutral"}>
              {published ? <IconCircleCheck aria-hidden /> : <IconPencil aria-hidden />}
              {published ? "Publicado" : draft.status === "DRAFT" ? "Rascunho" : "Fora de uso"}
            </span>
            {linked ? (
              <button type="button" className="d4-btn d4-fe-act" onClick={() => (dirty ? setAsking("sync") : sync.mutate())} disabled={busy}>
                {sync.isPending ? <IconLoader2 aria-hidden className="animate-spin" /> : <IconRefresh aria-hidden />}
                {sync.isPending ? "Atualizando…" : "Atualizar perguntas da Meta"}
              </button>
            ) : editable ? (
              <button
                type="button"
                className="d4-btn d4-btn-primary d4-fe-act"
                onClick={askPublish}
                disabled={busy || total === 0}
                title={total === 0 ? "Adicione pelo menos uma pergunta antes de publicar" : undefined}
              >
                <IconSend aria-hidden />
                Publicar na Meta
              </button>
            ) : null}
          </>
        }
      >
        {!linked && !editable ? (
          <D4State
            icon={IconLock}
            title="Este flow não pode ser editado"
            text={
              published
                ? "Ele está publicado, mas o CRM não tem o código dele na Meta."
                : "Ele está fora de uso. Para usar as mesmas perguntas, crie um flow novo."
            }
            headingLevel={3}
          />
        ) : (
          <>
            {linked ? (
              <D4Callout tone="info" icon={IconInfoCircle} className="d4-j2-flat">
                Este flow já está na Meta, então as perguntas não mudam por aqui. Escolha em que campo do negócio cada resposta é gravada. Se
                faltar pergunta, use “Atualizar perguntas da Meta”.
              </D4Callout>
            ) : (
              <D4Field label="Nome do flow" className="d4-fe-name">
                <D4Input value={draft.name} autoComplete="off" onChange={(e) => edit((d) => ({ ...d, name: e.target.value }))} />
              </D4Field>
            )}
            <FieldsNotice fields={fields} />

            <ScreenTabs screens={draft.screens} current={current} onSelect={setScreenIdx} onAdd={editable ? addScreen : undefined} />

            <div className="d4-j2-tplgrid">
              <div
                className="d4-j2-tplstack"
                id="d4-fe-panel"
                role={screen ? "tabpanel" : undefined}
                aria-labelledby={screen ? `d4-fe-tab-${current}` : undefined}
              >
                {!screen ? (
                  <D4State
                    icon={IconHierarchy}
                    title="Nenhuma tela neste flow"
                    text={linked ? "Use “Atualizar perguntas da Meta” para trazer as telas." : "Adicione uma tela para começar a montar as perguntas."}
                    headingLevel={3}
                  />
                ) : (
                  <>
                    {editable ? (
                      <div className="d4-fe-screen">
                        <D4Field label="Título da tela" id="d4-fe-screen-title">
                          <D4Input
                            value={screen.title}
                            autoComplete="off"
                            onChange={(e) => {
                              const title = e.target.value;
                              patchScreen(current, (s) => ({ ...s, title }));
                            }}
                          />
                        </D4Field>
                        {draft.screens.length > 1 ? (
                          <button
                            type="button"
                            className="d4-btn"
                            data-variant="icon"
                            aria-label={`Remover a tela ${screenName(screen, current)}`}
                            title="Remover tela"
                            onClick={() => (screen.fields.length ? setAsking("screen") : removeScreen())}
                          >
                            <IconTrash aria-hidden />
                          </button>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="d4-fe-qhead">
                      <h3 className="d4-flabel">Perguntas</h3>
                      <p className="d4-fld-hint">Cada resposta é gravada no negócio aberto do contato, no campo escolhido em “Gravar em”.</p>
                    </div>

                    {screen.fields.length === 0 ? (
                      <D4State
                        icon={IconPencil}
                        title="Nenhuma pergunta nesta tela"
                        text={editable ? "O flow precisa de pelo menos uma pergunta para ser publicado." : undefined}
                        headingLevel={4}
                      />
                    ) : (
                      <ol className="d4-fe-qs" aria-label={`Perguntas de ${screenName(screen, current)}`}>
                        {screen.fields.map((f, i) => (
                          <li key={f.id}>
                            {editable ? (
                              <Question
                                field={f}
                                index={i}
                                fields={fields}
                                open={open[f.id] ?? i === 0}
                                onOpen={(v) => setOpen((o) => ({ ...o, [f.id]: v }))}
                                error={problem?.fieldId === f.id && problem.at === "options" ? problem.message : undefined}
                                onPatch={(patch) => patchField(f.id, patch)}
                                onRemove={() => {
                                  patchScreen(current, (s) => ({ ...s, fields: s.fields.filter((x) => x.id !== f.id) }));
                                  focusSoon("d4-fe-add");
                                }}
                              />
                            ) : (
                              <LinkedQuestion field={f} index={i} fields={fields} onPatch={(patch) => patchField(f.id, patch)} />
                            )}
                          </li>
                        ))}
                      </ol>
                    )}

                    {editable ? (
                      <div>
                        <button type="button" id="d4-fe-add" className="d4-btn d4-j2-add" onClick={addQuestion}>
                          <IconPlus aria-hidden />
                          Adicionar pergunta
                        </button>
                      </div>
                    ) : null}
                  </>
                )}

                {editable ? (
                  <MoreOptions draft={draft} open={moreOpen} onOpen={setMoreOpen} problem={problem} edit={edit} patchField={patchField} />
                ) : null}
              </div>

              <Preview draft={draft} current={current} asPublished={editable} />
            </div>
          </>
        )}
      </D4SettingsCard>

      {dirty ? (
        <>
          <div className="d4-selbar d4-j2-savebar" data-placement="fixed" role="region" aria-label="Alterações não salvas">
            <IconAlertCircle aria-hidden className="d4-j2-savebar-ic" />
            <span className="d4-j2-savebar-t">Alterações não salvas</span>
            <button
              type="button"
              className="d4-btn"
              data-variant="ghost"
              disabled={busy}
              onClick={() => {
                setProblem(null);
                setDraft(toDraft(base));
              }}
            >
              Descartar
            </button>
            <button type="button" className="d4-btn d4-btn-primary" onClick={onSave} disabled={busy}>
              {save.isPending ? <IconLoader2 aria-hidden className="animate-spin" /> : null}
              {save.isPending ? "Salvando…" : "Salvar"}
            </button>
          </div>
          <div className="d4-selbar-gap" aria-hidden />
        </>
      ) : null}

      <ConfirmDialogD4
        open={asking === "publish"}
        title={`Publicar “${name}” na Meta?`}
        description="Depois de publicado, o flow pode ser enviado aos contatos."
        icon={<IconAlertTriangle size={24} stroke={2} />}
        consequences={[
          "As telas, as perguntas e as opções não podem mais ser mudadas pelo CRM.",
          "O nome e a categoria também ficam como estão.",
          ...(unmapped
            ? [`${plural(unmapped, "resposta não é gravada", "respostas não são gravadas")} em nenhum campo. Isso ainda dá para mudar depois.`]
            : []),
          ...(dirty ? ["As alterações não salvas são salvas antes de publicar."] : []),
        ]}
        confirmLabel="Publicar na Meta"
        pendingLabel="Publicando…"
        pending={save.isPending || publish.isPending}
        error={publishError}
        onCancel={() => setAsking(null)}
        onConfirm={() => void onPublish()}
      />
      <ConfirmDialogD4
        open={asking === "sync"}
        destructive
        title="Descartar as alterações e atualizar?"
        description="Atualizar traz as perguntas da Meta de novo. Os campos escolhidos em “Gravar em” que ainda não foram salvos serão perdidos."
        confirmLabel="Descartar e atualizar"
        pendingLabel="Atualizando…"
        pending={sync.isPending}
        onCancel={() => setAsking(null)}
        onConfirm={() => sync.mutate()}
      />
      <ConfirmDialogD4
        open={asking === "screen"}
        destructive
        title={screen ? `Remover a tela “${screenName(screen, current)}”?` : ""}
        description={screen ? `Sai junto ${plural(screen.fields.length, "pergunta", "perguntas")}. A mudança só vale depois de salvar.` : undefined}
        confirmLabel="Remover tela"
        onCancel={() => setAsking(null)}
        onConfirm={removeScreen}
      />
      {leave}
    </>
  );
}

/* ───────── Campos do negócio: aviso único, em vez de um por pergunta ───────── */

function FieldsNotice({ fields }: { fields: Fields }) {
  if (fields.loading || fields.custom.length) return null;
  if (fields.failed) {
    return (
      <D4Callout
        tone="warning"
        className="d4-j2-flat"
        title="Os campos personalizados não carregaram"
        actions={
          <button type="button" className="d4-btn" onClick={fields.retry}>
            Tentar de novo
          </button>
        }
      >
        Por enquanto, “Gravar em” mostra só título, valor e previsão de fechamento.
      </D4Callout>
    );
  }
  return (
    <D4Callout
      tone="warning"
      className="d4-j2-flat"
      title="Nenhum campo personalizado de negócio"
      actions={
        <Link className="d4-btn" href="/settings/custom-fields?entity=deal">
          Criar campos
        </Link>
      }
    >
      “Gravar em” mostra só título, valor e previsão de fechamento.
    </D4Callout>
  );
}

/* ───────── Faixa de telas ───────── */

function ScreenTabs({
  screens,
  current,
  onSelect,
  onAdd,
}: {
  screens: FlowScreenRow[];
  current: number;
  onSelect: (i: number) => void;
  onAdd?: () => void;
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  function onKey(e: React.KeyboardEvent) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const last = screens.length - 1;
    const next = e.key === "Home" ? 0 : e.key === "End" ? last : e.key === "ArrowRight" ? (current === last ? 0 : current + 1) : current === 0 ? last : current - 1;
    onSelect(next);
    refs.current[next]?.focus();
  }
  if (!screens.length && !onAdd) return null;
  return (
    <div className="d4-fe-tabs">
      {screens.length ? (
        <div className="d4-j2-tabs" role="tablist" aria-label="Telas do flow" onKeyDown={onKey}>
          {screens.map((s, i) => (
            <button
              key={s.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`d4-fe-tab-${i}`}
              aria-selected={i === current}
              aria-controls="d4-fe-panel"
              tabIndex={i === current ? 0 : -1}
              className="d4-j2-tab"
              title={screenName(s, i)}
              onClick={() => onSelect(i)}
            >
              <span className="d4-fe-tabt">{screenName(s, i)}</span>
              <span className="d4-num" aria-hidden>
                {s.fields.length.toLocaleString("pt-BR")}
              </span>
              <span className="d4-sr">, {plural(s.fields.length, "pergunta", "perguntas")}</span>
            </button>
          ))}
        </div>
      ) : null}
      {onAdd ? (
        <button type="button" className="d4-btn d4-j2-add" onClick={onAdd}>
          <IconPlus aria-hidden />
          Adicionar tela
        </button>
      ) : null}
    </div>
  );
}

/* ───────── Pergunta ───────── */

type Patch = (patch: Partial<FlowFieldRow>) => void;

function MappingField({ field: f, fields, onPatch, name }: { field: FlowFieldRow; fields: Fields; onPatch: Patch; name: string }) {
  const value = mappingSelectValue(f);
  const ready = !fields.loading && !fields.failed;
  const file = isFileFieldType(f.fieldType);
  const noDocument = file && ready && !fields.custom.some((c) => (c.type ?? "").toUpperCase() === "DOCUMENT");
  return (
    <D4Field
      label={
        <>
          Gravar em{" "}
          <span className="d4-sr">(resposta de {name})</span>
        </>
      }
      hint={
        fields.loading
          ? "Carregando campos do negócio…"
          : noDocument
            ? "Para ver o arquivo no negócio, crie um campo personalizado do tipo Documento."
            : undefined
      }
    >
      <D4Select
        options={mappingOptions(fields.native, fields.custom, f.fieldType, value, ready)}
        value={value}
        onValueChange={(v) => {
          if (v !== value) onPatch({ mapping: mappingOf(v) });
        }}
        searchable
        searchPlaceholder="Buscar campo do negócio"
      />
    </D4Field>
  );
}

function mappedLabel(f: FlowFieldRow, fields: Fields): string {
  const v = mappingSelectValue(f);
  if (!v) return "não grava";
  const o = mappingOptions(fields.native, fields.custom, f.fieldType, v, !fields.loading && !fields.failed).find((x) => x.value === v);
  return `grava em ${typeof o?.label === "string" ? o.label : "campo escolhido"}`;
}

function Question({
  field: f,
  index,
  fields,
  open,
  onOpen,
  error,
  onPatch,
  onRemove,
}: {
  field: FlowFieldRow;
  index: number;
  fields: Fields;
  open: boolean;
  onOpen: (v: boolean) => void;
  error?: string;
  onPatch: Patch;
  onRemove: () => void;
}) {
  const name = questionName(f, index);
  return (
    <D4Section
      headingLevel={4}
      open={open}
      onOpenChange={onOpen}
      title={
        <span className="d4-fe-qt">
          <span>{name}</span>{" "}
          <span className="d4-meta">{[typeLabel(f.fieldType), f.required ? "obrigatória" : null, mappedLabel(f, fields)].filter(Boolean).join(" · ")}</span>
        </span>
      }
    >
      <div className="d4-j2-grid2">
        <D4Field label="Pergunta" id={`d4-fe-label-${f.id}`}>
          <D4Input value={f.label} autoComplete="off" onChange={(e) => onPatch({ label: e.target.value })} />
        </D4Field>
        <D4Field label="Tipo de resposta">
          <D4Select
            options={typeOptions(f.fieldType)}
            value={f.fieldType}
            onValueChange={(v) => {
              if (v === f.fieldType) return;
              const options = !fieldTypeNeedsOptions(v) ? [] : coerceOptions(f.options).length ? f.options : ["", ""];
              onPatch({ fieldType: v, options });
            }}
          />
        </D4Field>
      </div>
      {fieldTypeNeedsOptions(f.fieldType) ? <OptionsEditor id={f.id} options={f.options ?? []} error={error} onChange={(options) => onPatch({ options })} /> : null}
      <MappingField field={f} fields={fields} onPatch={onPatch} name={name} />
      <D4Checkbox
        label="Resposta obrigatória"
        description="O contato só conclui o formulário depois de responder."
        checked={f.required}
        onChange={(e) => onPatch({ required: e.target.checked })}
      />
      <div>
        <button type="button" className="d4-btn d4-fe-rm" aria-label={`Remover a pergunta ${name}`} onClick={onRemove}>
          <IconTrash aria-hidden />
          Remover pergunta
        </button>
      </div>
    </D4Section>
  );
}

function OptionsEditor({ id, options, error, onChange }: { id: string; options: string[]; error?: string; onChange: (v: string[]) => void }) {
  const rows = options.length ? options : [""];
  const errId = `d4-fe-opterr-${id}`;
  function add() {
    onChange([...rows, ""]);
    focusSoon(`d4-fe-opt-${id}-${rows.length}`);
  }
  return (
    <fieldset className="d4-j2-fs">
      <legend className="d4-flabel">Opções</legend>
      <div className="d4-fe-opts">
        {rows.map((o, i) => (
          <div key={i} className="d4-fe-opt">
            <D4Input
              id={`d4-fe-opt-${id}-${i}`}
              aria-label={`Opção ${i + 1}`}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errId : undefined}
              placeholder={`Opção ${i + 1}`}
              maxLength={80}
              autoComplete="off"
              value={o}
              onChange={(e) => onChange(rows.map((r, j) => (j === i ? e.target.value : r)))}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                e.preventDefault();
                add();
              }}
            />
            <button
              type="button"
              className="d4-btn"
              data-variant="icon"
              aria-label={`Remover a opção ${i + 1}`}
              title="Remover opção"
              disabled={rows.length <= 1}
              onClick={() => {
                onChange(rows.filter((_, j) => j !== i));
                focusSoon(`d4-fe-opt-${id}-${Math.max(0, i - 1)}`);
              }}
            >
              <IconTrash aria-hidden />
            </button>
          </div>
        ))}
        {error ? (
          <p className="d4-fld-err" id={errId}>
            <IconAlertCircle aria-hidden />
            <span>{error}</span>
          </p>
        ) : null}
        <div>
          <button type="button" className="d4-btn d4-j2-add" onClick={add}>
            <IconPlus aria-hidden />
            Adicionar opção
          </button>
        </div>
      </div>
    </fieldset>
  );
}

/** Flow que já está na Meta: a pergunta só para leitura e, ao lado, onde a resposta é gravada. */
function LinkedQuestion({ field: f, index, fields, onPatch }: { field: FlowFieldRow; index: number; fields: Fields; onPatch: Patch }) {
  const name = questionName(f, index);
  return (
    <div className="d4-fe-linked">
      <div className="d4-fe-qt">
        <h4 className="d4-fe-ln">{name}</h4>
        <span className="d4-meta">{[typeLabel(f.fieldType), f.required ? "obrigatória" : null].filter(Boolean).join(" · ")}</span>
      </div>
      <MappingField field={f} fields={fields} onPatch={onPatch} name={name} />
    </div>
  );
}

/* ───────── Mais opções: categoria e chaves ───────── */

function MoreOptions({
  draft,
  open,
  onOpen,
  problem,
  edit,
  patchField,
}: {
  draft: FlowDefDetail;
  open: boolean;
  onOpen: (v: boolean) => void;
  problem: PublishProblem | null;
  edit: (fn: (d: FlowDefDetail) => FlowDefDetail) => void;
  patchField: (fieldId: string, patch: Partial<FlowFieldRow>) => void;
}) {
  const category = draft.flowCategory || "LEAD_GENERATION";
  const many = draft.screens.length > 1;
  const rows = draft.screens.flatMap((s, si) => s.fields.map((f, fi) => ({ f, fi, where: screenName(s, si) })));
  return (
    <D4Section
      title="Mais opções"
      summary={(FLOW_CATEGORY_PT as Record<string, string>)[category] ?? category}
      headingLevel={3}
      open={open}
      onOpenChange={onOpen}
    >
      <D4Field label="Categoria" hint="A Meta pede a categoria ao publicar.">
        <D4Select
          options={categoryOptions(category)}
          value={category}
          onValueChange={(v) => {
            if (v !== category) edit((d) => ({ ...d, flowCategory: v }));
          }}
        />
      </D4Field>
      {rows.length ? (
        <fieldset className="d4-j2-fs">
          <legend className="d4-flabel">Chave de cada pergunta</legend>
          <div className="d4-j2-tplstack">
            <p className="d4-fld-hint">Nome curto que identifica a resposta. Use letras, números e _, sem repetir. Vazia, o CRM cria pela pergunta.</p>
            <div className="d4-j2-grid2">
              {rows.map(({ f, fi, where }) => (
                <D4Field
                  key={f.id}
                  id={`d4-fe-key-${f.id}`}
                  label={questionName(f, fi)}
                  hint={many ? where : undefined}
                  error={problem?.fieldId === f.id && problem.at === "key" ? problem.message : undefined}
                >
                  <D4Input
                    className="d4-j2-mono"
                    value={f.fieldKey}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(e) => patchField(f.id, { fieldKey: e.target.value.replace(/[^a-zA-Z0-9_]/g, "_") })}
                    onBlur={() => {
                      const next = resolveFlowFieldKey(f.fieldKey, f.label, fi + 1);
                      if (next !== f.fieldKey) patchField(f.id, { fieldKey: next });
                    }}
                  />
                </D4Field>
              ))}
            </div>
          </div>
        </fieldset>
      ) : null}
    </D4Section>
  );
}

/* ───────── Prévia do celular ───────── */

/**
 * Rascunho: na ordem em que o CRM publica (`publishedOrder`). Flow que já está na Meta: tela
 * por tela, porque um importado pode ter telas separadas e o CRM não diz de onde ele veio.
 */
function Preview({ draft, current, asPublished }: { draft: FlowDefDetail; current: number; asPublished: boolean }) {
  const many = draft.screens.length > 1;
  const on = (screen: number) => (many && screen === current ? "" : undefined);
  const { titles, questions } = publishedOrder(draft);
  return (
    <aside className="d4-j2-prev d4-fe-prev" aria-label="Prévia do formulário">
      <p className="d4-j2-prevl">Prévia</p>
      <div className="d4-fe-stage">
        <div className="d4-fxph">
          <div className="d4-fxph-bar">
            <span className="d4-fxph-av" aria-hidden>
              <IconBrandWhatsapp />
            </span>
            <span className="d4-fxph-id">
              <strong>{draft.name.trim() || "Flow sem nome"}</strong>
              <span>WhatsApp</span>
            </span>
          </div>
          <div className="d4-fe-form" tabIndex={0} role="group" aria-label="Formulário como o contato vê">
            {asPublished ? (
              <>
                {titles.length ? (
                  <div className="d4-fe-ptitles">
                    {titles.map((t) => (
                      <p key={t.screen} className="d4-fe-ph" data-on={on(t.screen)}>
                        {t.text}
                      </p>
                    ))}
                  </div>
                ) : null}
                {draft.screens.map((s, i) =>
                  s.fields.length ? (
                    <div key={s.id} className="d4-fe-pscreen" data-on={on(i)}>
                      {questions.filter((q) => q.screen === i).map((q) => <PreviewField key={q.field.id} field={q.field} index={q.index} />)}
                    </div>
                  ) : null,
                )}
                {draft.screens.length && !questions.length ? <p className="d4-meta d4-fe-pnone">Sem perguntas ainda</p> : null}
              </>
            ) : (
              draft.screens.map((s, i) => (
                <div key={s.id} className="d4-fe-pscreen" data-on={on(i)}>
                  {s.title.trim() ? <p className="d4-fe-ph">{s.title}</p> : null}
                  {s.fields.map((f, fi) => (
                    <PreviewField key={f.id} field={f} index={fi} />
                  ))}
                </div>
              ))
            )}
            <span className="d4-fe-done">Concluir</span>
          </div>
        </div>
      </div>
      <p className="d4-meta">
        {!many
          ? ""
          : asPublished
            ? "O contato vê os títulos das telas juntos no começo e depois todas as perguntas. A tela que você está editando aparece marcada. "
            : "A tela aberta aparece marcada. Se o flow foi criado neste CRM, o contato vê os títulos juntos no começo. "}
        O desenho exato é do WhatsApp do contato.
      </p>
    </aside>
  );
}

function PreviewField({ field: f, index }: { field: FlowFieldRow; index: number }) {
  const t = f.fieldType.toUpperCase();
  const label = questionName(f, index);
  const options = coerceOptions(f.options);
  if (t === "DOCUMENT" || t === "PHOTO") {
    return (
      <div className="d4-fe-pf">
        <span className="d4-fe-pl">{label}</span>
        <span className="d4-fe-pbox">
          {t === "PHOTO" ? <IconPhoto aria-hidden /> : <IconPaperclip aria-hidden />}
          {t === "PHOTO" ? "Enviar foto" : "Enviar arquivo"}
        </span>
      </div>
    );
  }
  if (fieldTypeNeedsOptions(t) || t === "CHECKBOX") {
    const drop = t === "DROPDOWN" || t === "SELECT";
    return (
      <div className="d4-fe-pf">
        <span className="d4-fe-pl">{label}</span>
        {drop ? (
          <span className="d4-fe-pbox" data-end="">
            Escolha uma opção
            <IconChevronDown aria-hidden />
          </span>
        ) : null}
        {options.length ? (
          <ul className="d4-fe-pops" data-kind={drop ? "list" : t === "RADIO" ? "radio" : "check"}>
            {options.map((o, i) => (
              <li key={i}>{o}</li>
            ))}
          </ul>
        ) : (
          <span className="d4-meta">Sem opções ainda</span>
        )}
      </div>
    );
  }
  return (
    <div className="d4-fe-pf">
      <span className="d4-fe-pbox" data-tall={t === "TEXTAREA" ? "" : undefined} data-end={t === "DATE" ? "" : undefined}>
        {label}
        {t === "DATE" ? <IconCalendar aria-hidden /> : null}
      </span>
    </div>
  );
}
