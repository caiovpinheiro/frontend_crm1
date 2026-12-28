"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  IconAlertCircle,
  IconChevronDown,
  IconChevronUp,
  IconCircleX,
  IconDots,
  IconGripVertical,
  IconKeyboard,
  IconLoader2,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Field, D4Input, D4Menu, D4Select, D4SettingsCard, D4State, D4Switch } from "@/components/crm/d4";
import type { D4MenuItem } from "@/components/crm/d4";
import { D4CfgRefresh, pendingTitle } from "@/components/crm/d4/d4-config-j2";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useLeaveGuard } from "@/features/settings/use-leave-guard";
import { usePipelines } from "@/features/pipeline-v2/hooks";
import { apiUrl } from "@/lib/api";

import { useLostStageReasons, type PipelineLossMeta } from "./lost-stage-reasons";

const USES_PENDING = pendingTitle("a API ainda não conta os negócios perdidos por motivo");
const SECTION = "Motivos de perda";

type DraftItem = { key: string; id: string | null; label: string };
type Draft = { required: boolean; allowOther: boolean; list: DraftItem[] };

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}
const norm = (v: string) => v.trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function fromMeta(m: PipelineLossMeta): Draft {
  return {
    required: Boolean(m.lossReasonRequired),
    allowOther: m.lossReasonAllowOther !== false,
    // a prévia (e uma API antiga) pode mandar o funil sem `reasons`
    list: (Array.isArray(m.reasons) ? m.reasons : []).map((r) => ({ key: r.id, id: r.id, label: r.label })),
  };
}
function sameDraft(a: Draft, b: Draft) {
  return (
    a.required === b.required &&
    a.allowOther === b.allowOther &&
    a.list.length === b.list.length &&
    a.list.every((x, i) => x.id === b.list[i].id && x.label.trim() === b.list[i].label.trim())
  );
}

async function jsonOrThrow(res: Response, fallback: string) {
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(err.message || fallback);
  }
  return res.json();
}

/**
 * Tela Motivos de perda na nova interface (protótipo d4-s2.js · lossHtml, #/settings/motivos-de-perda).
 * Única diferença do protótipo: o seletor de funil no cabeçalho do cartão, porque o CRM guarda os motivos
 * por funil. Edita num rascunho e grava pela barra "Alterações não salvas", como o protótipo.
 */
export function LossReasonsScreenD4() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pipesQuery = usePipelines();
  const pipelines = Array.isArray(pipesQuery.data) ? pipesQuery.data : [];
  const asked = searchParams.get("pipeline");
  const pipelineId =
    (asked && pipelines.some((p) => p.id === asked) ? asked : null) ?? pipelines.find((p) => p.isDefault)?.id ?? pipelines[0]?.id ?? null;

  const goTo = (id: string) => {
    const q = new URLSearchParams(searchParams.toString());
    q.set("pipeline", id);
    router.replace(`${pathname}?${q}`, { scroll: false });
  };

  if (pipesQuery.isLoading)
    return (
      <D4SettingsCard className="d4-j2-losscard" icon={IconCircleX} title={SECTION} meta="Carregando…">
        <D4State kind="loading" icon={IconCircleX} title="Carregando funis" headingLevel={3} />
      </D4SettingsCard>
    );
  if (pipesQuery.isError)
    return (
      <D4SettingsCard className="d4-j2-losscard" icon={IconCircleX} title={SECTION}>
        <D4State
          kind="error"
          icon={IconCircleX}
          title="Não foi possível carregar os funis"
          text="Tente de novo em instantes."
          headingLevel={3}
          actions={
            <button type="button" className="d4-btn" onClick={() => void pipesQuery.refetch()}>
              Tentar de novo
            </button>
          }
        />
      </D4SettingsCard>
    );
  if (!pipelineId)
    return (
      <D4SettingsCard className="d4-j2-losscard" icon={IconCircleX} title={SECTION}>
        <D4State icon={IconCircleX} title="Nenhum funil ainda" text="Crie um funil em Funis e etapas para cadastrar os motivos de perda." headingLevel={3} />
      </D4SettingsCard>
    );
  return (
    <LossReasonsCard
      key={pipelineId}
      pipelineId={pipelineId}
      pipelines={pipelines.map((p) => ({ id: p.id, name: p.name, isDefault: Boolean(p.isDefault) }))}
      onPick={goTo}
    />
  );
}

function LossReasonsCard({
  pipelineId,
  pipelines,
  onPick,
}: {
  pipelineId: string;
  pipelines: { id: string; name: string; isDefault: boolean }[];
  onPick: (id: string) => void;
}) {
  const { confirm, dialog } = useConfirm();
  const { metaQuery, meta } = useLostStageReasons(pipelineId);
  const qc = useQueryClient();
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [base, setBase] = React.useState<PipelineLossMeta | null>(null);
  const [newText, setNewText] = React.useState("");
  const [err, setErr] = React.useState("");
  const [over, setOver] = React.useState<number | null>(null);
  const [dragFrom, setDragFrom] = React.useState<number | null>(null);
  const [say, setSay] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const listRef = React.useRef<HTMLOListElement>(null);
  const newId = React.useId();

  // Rascunho nasce dos dados do servidor e volta a eles quando chegam dados novos sem alteração pendente.
  if (meta && meta !== base) {
    setBase(meta);
    if (!draft || sameDraft(draft, fromMeta(base ?? meta))) setDraft(fromMeta(meta));
  }
  const saved = meta ? fromMeta(meta) : null;
  const dirty = Boolean(draft && saved && !sameDraft(draft, saved));
  const leave = useLeaveGuard(dirty, SECTION);

  async function pickPipeline(id: string) {
    if (id === pipelineId) return;
    if (dirty) {
      const ok = await confirm({
        title: "Trocar de funil sem salvar?",
        description: `As alterações em ${SECTION} deste funil ainda não foram salvas e serão perdidas.`,
        confirmLabel: "Descartar e trocar",
        cancelLabel: "Continuar editando",
        destructive: true,
      });
      if (!ok) return;
    }
    onPick(id);
  }

  const list = draft?.list ?? [];
  const invalid = list.some((r) => !r.label.trim());
  const patch = (fn: (d: Draft) => Draft) => setDraft((d) => (d ? fn(d) : d));

  function move(from: number, to: number, focus = false) {
    if (to < 0 || to >= list.length || from === to) return;
    const next = [...list];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    patch((d) => ({ ...d, list: next }));
    setSay(`${moved.label}: posição ${to + 1} de ${next.length}.`);
    if (focus) requestAnimationFrame(() => (listRef.current?.children[to] as HTMLElement | undefined)?.focus());
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    const v = newText.trim();
    const msg = !v ? "Escreva o motivo." : list.some((r) => norm(r.label) === norm(v)) ? "Este motivo já está na lista." : "";
    setErr(msg);
    if (msg) {
      document.getElementById(newId)?.focus();
      return;
    }
    patch((d) => ({ ...d, list: [...d.list, { key: `new-${Date.now()}`, id: null, label: v }] }));
    setNewText("");
    setSay(`Motivo ${v} adicionado ao fim da lista.`);
  }

  async function save() {
    if (!draft || !saved || saving || invalid) return;
    setSaving(true);
    try {
      const byId = new Map(saved.list.map((r) => [r.id, r.label]));
      const ids: string[] = [];
      for (const r of draft.list) {
        const label = r.label.trim();
        if (!r.id) {
          const created = (await jsonOrThrow(
            await fetch(apiUrl("/api/settings/loss-reasons"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ label }),
            }),
            "Não foi possível adicionar o motivo",
          )) as { id: string };
          ids.push(created.id);
        } else {
          if (byId.get(r.id)?.trim() !== label) {
            await jsonOrThrow(
              await fetch(apiUrl(`/api/settings/loss-reasons/${r.id}`), {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ label }),
              }),
              "Não foi possível renomear o motivo",
            );
          }
          ids.push(r.id);
        }
      }
      const data = (await jsonOrThrow(
        await fetch(apiUrl(`/api/pipelines/${pipelineId}/loss-reasons`), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lossReasonRequired: draft.required, lossReasonAllowOther: draft.allowOther, reasonIds: ids }),
        }),
        "Erro ao salvar",
      )) as PipelineLossMeta;
      setDraft(fromMeta(data));
      qc.setQueryData(["pipeline-loss-reasons", pipelineId], data);
      void qc.invalidateQueries({ queryKey: ["loss-reasons"] });
      toast.success("Motivos de perda salvos");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao salvar");
      void qc.invalidateQueries({ queryKey: ["pipeline-loss-reasons", pipelineId] });
    } finally {
      setSaving(false);
    }
  }

  const menu: D4MenuItem[] = [
    {
      label: "Aceitar motivo fora da lista",
      description: draft?.required ? "A equipe pode escrever outro motivo" : "Ligue Exigir motivo primeiro",
      checked: Boolean(draft?.allowOther),
      disabled: !draft?.required,
      onSelect: () => patch((d) => ({ ...d, allowOther: !d.allowOther })),
    },
  ];
  const actions = (
    <>
      <D4CfgRefresh label="Atualizar motivos" busy={metaQuery.isFetching} onClick={() => void metaQuery.refetch()} />
      <D4Select
        id="d4-loss-pipe"
        aria-label="Funil"
        className="d4-j2-pipesel"
        value={pipelineId}
        onValueChange={(v: string) => void pickPipeline(v)}
        options={pipelines.map((p) => ({ value: p.id, label: p.name, description: p.isDefault ? "Padrão" : undefined }))}
      />
      <D4Menu label="Mais opções dos motivos" menuLabel="Opções dos motivos" icon={IconDots} align="end" items={menu} />
    </>
  );

  if (metaQuery.isLoading || !draft)
    return (
      <D4SettingsCard className="d4-j2-losscard" icon={IconCircleX} title={SECTION} meta="Carregando…" actions={actions}>
        {metaQuery.isError ? (
          <D4State
            kind="error"
            icon={IconCircleX}
            title="Não foi possível carregar os motivos"
            text="Tente de novo em instantes."
            headingLevel={3}
            actions={
              <button type="button" className="d4-btn" onClick={() => void metaQuery.refetch()}>
                Tentar de novo
              </button>
            }
          />
        ) : (
          <D4State kind="loading" icon={IconCircleX} title="Carregando motivos" headingLevel={3} />
        )}
      </D4SettingsCard>
    );


  return (
    <>
      <D4SettingsCard
        className="d4-j2-losscard"
        icon={IconCircleX}
        title={SECTION}
        meta={
          <>
            {plural(list.length, "motivo", "motivos")} ·{" "}
            <span title={pendingTitle("a API ainda não conta os negócios perdidos classificados")}>Dado pendente</span>
          </>
        }
        actions={actions}
        foot={<p className="d4-j2-lossfoot">A ordem daqui é a que aparece ao marcar um negócio como perdido. Coloque os mais comuns no topo.</p>}
      >
        <div className="d4-j2-loss">
          <div className="d4-j2-setrow">
            <D4Switch
              checked={draft.required}
              onCheckedChange={(v) => patch((d) => ({ ...d, required: v }))}
              label="Exigir motivo ao marcar como perdido"
              description="Sem isso, o relatório de perdas fica incompleto."
            />
          </div>

          {list.length ? (
            <>
              <ol ref={listRef} className="d4-j2-sort" aria-label="Motivos de perda, na ordem em que aparecem">
                {list.map((r, i) => (
                  <li
                    key={r.key}
                    className="d4-j2-sitem d4-j2-lossi"
                    tabIndex={0}
                    data-over={over === i ? "" : undefined}
                    data-dragging={dragFrom === i ? "" : undefined}
                    aria-label={`${r.label}, posição ${i + 1} de ${list.length}. Alt e seta para cima ou para baixo muda a ordem.`}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget || !e.altKey) return;
                      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                        e.preventDefault();
                        move(i, e.key === "ArrowUp" ? i - 1 : i + 1, true);
                      }
                    }}
                    onDragOver={(e) => {
                      if (dragFrom === null) return;
                      e.preventDefault();
                      if (over !== i) setOver(i);
                    }}
                    onDragLeave={() => setOver((o) => (o === i ? null : o))}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragFrom !== null) move(dragFrom, i);
                      setOver(null);
                      setDragFrom(null);
                    }}
                  >
                    <span
                      className="d4-j2-grip"
                      draggable
                      aria-hidden
                      title="Arraste para reordenar"
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", r.key);
                        setDragFrom(i);
                      }}
                      onDragEnd={() => {
                        setDragFrom(null);
                        setOver(null);
                      }}
                    >
                      <IconGripVertical />
                    </span>
                    <span className="d4-j2-pos" aria-hidden>
                      {i + 1}
                    </span>
                    <span className="d4-j2-lossname">
                      <label className="sr-only" htmlFor={`d4-loss-${r.key}`}>
                        Nome do motivo {i + 1}
                      </label>
                      <input
                        id={`d4-loss-${r.key}`}
                        className="d4-fld-ctl"
                        value={r.label}
                        maxLength={60}
                        aria-invalid={!r.label.trim() || undefined}
                        onChange={(e) => {
                          const v = e.target.value;
                          patch((d) => ({ ...d, list: d.list.map((x) => (x.key === r.key ? { ...x, label: v } : x)) }));
                        }}
                      />
                    </span>
                    <span className="d4-j2-use">
                      <span className="d4-j2-pending" title={USES_PENDING}>
                        {r.id ? "Dado pendente" : "Ainda sem uso"}
                      </span>
                      <span className="d4-progress" aria-hidden>
                        <span style={{ width: 0 }} />
                      </span>
                    </span>
                    <span className="d4-j2-sact">
                      <button type="button" className="d4-btn" data-variant="icon" aria-label={`Mover ${r.label} para cima`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                        <IconChevronUp aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="d4-btn"
                        data-variant="icon"
                        aria-label={`Mover ${r.label} para baixo`}
                        disabled={i === list.length - 1}
                        onClick={() => move(i, i + 1)}
                      >
                        <IconChevronDown aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="d4-btn"
                        data-variant="icon"
                        aria-label={`Excluir motivo ${r.label}`}
                        onClick={() => {
                          patch((d) => ({ ...d, list: d.list.filter((x) => x.key !== r.key) }));
                          setSay(`Motivo ${r.label} excluído deste funil.`);
                        }}
                      >
                        <IconTrash aria-hidden />
                      </button>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="d4-j2-kbdhint">
                <IconKeyboard aria-hidden />
                Arraste pela alça ou use <kbd className="d4-ix-kbd">Alt</kbd> + <kbd className="d4-ix-kbd">↑</kbd> <kbd className="d4-ix-kbd">↓</kbd> com o motivo em foco.
              </p>
            </>
          ) : (
            <D4State
              kind="empty"
              icon={IconCircleX}
              title="Nenhum motivo de perda"
              text="Sem motivos, a equipe marca o negócio como perdido sem explicar por quê e o relatório fica vazio."
              headingLevel={3}
            />
          )}

          <form className="d4-j2-lossadd" onSubmit={add} noValidate>
            <D4Field label="Novo motivo" error={err || undefined} id={newId}>
              <D4Input
                value={newText}
                maxLength={60}
                placeholder="Ex.: Projeto adiado"
                autoComplete="off"
                onChange={(e) => {
                  setNewText(e.target.value);
                  if (err) setErr("");
                }}
              />
            </D4Field>
            <button type="submit" className="d4-btn">
              <IconPlus aria-hidden />
              Adicionar
            </button>
          </form>
          <p className="sr-only" role="status" aria-live="polite">
            {say}
          </p>
        </div>
      </D4SettingsCard>

      {dirty ? (
        <>
          <div className="d4-selbar d4-j2-savebar" data-placement="fixed" role="region" aria-label="Alterações não salvas">
            <IconAlertCircle aria-hidden className="d4-j2-savebar-ic" />
            <span className="d4-j2-savebar-t">Alterações não salvas</span>
            <button type="button" className="d4-btn" data-variant="ghost" onClick={() => saved && setDraft(saved)} disabled={saving}>
              Descartar
            </button>
            <button
              type="button"
              className="d4-btn d4-btn-primary"
              onClick={() => void save()}
              disabled={saving || invalid}
              title={invalid ? "Dê um nome a todos os motivos antes de salvar" : undefined}
            >
              {saving ? <IconLoader2 aria-hidden className="animate-spin" /> : null}
              {saving ? "Salvando…" : "Salvar"}
            </button>
          </div>
          <div className="d4-selbar-gap" aria-hidden />
        </>
      ) : null}
      {dialog}
      {leave}
    </>
  );
}
