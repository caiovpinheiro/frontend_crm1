"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  IconChevronDown,
  IconChevronUp,
  IconCircleX,
  IconDots,
  IconGripVertical,
  IconKeyboard,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";

import { D4Field, D4Input, D4Menu, D4Select, D4SettingsCard, D4State, D4Switch } from "@/components/crm/d4";
import type { D4MenuItem } from "@/components/crm/d4";
import { D4CfgRefresh, pendingTitle } from "@/components/crm/d4/d4-config-j2";
import { usePipelines } from "@/features/pipeline-v2/hooks";

import { useLostStageReasons, type PipelineLossMeta } from "./lost-stage-reasons";

const USES_PENDING = pendingTitle("a API ainda não conta os negócios perdidos por motivo");
const SECTION = "Motivos de perda";

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}

/**
 * Tela Motivos de perda na nova interface (protótipo d4-s2.js · lossHtml, #/settings/motivos-de-perda).
 * Única diferença do protótipo: o seletor de funil no cabeçalho do cartão, porque o CRM guarda os motivos
 * por funil. Cada mudança grava na hora, com as mesmas chamadas da interface atual (`useLostStageReasons`).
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
  const { qc, metaQuery, meta, active, allowOther, reasons, saveMut, createMut, renameMut } = useLostStageReasons(pipelineId);
  const [newText, setNewText] = React.useState("");
  const [over, setOver] = React.useState<number | null>(null);
  const [dragFrom, setDragFrom] = React.useState<number | null>(null);
  const [say, setSay] = React.useState("");
  const adding = React.useRef(false);
  const listRef = React.useRef<HTMLOListElement>(null);

  // a prévia (e uma API antiga) pode mandar o funil sem `reasons`
  const list = Array.isArray(reasons) ? reasons : [];

  function move(from: number, to: number, focus = false) {
    if (!meta || !active || to < 0 || to >= list.length || from === to) return;
    const next = [...list];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    qc.setQueryData<PipelineLossMeta>(["pipeline-loss-reasons", pipelineId], {
      ...meta,
      reasons: next.map((r, i) => ({ ...r, position: i })),
    });
    saveMut.mutate({ reasonIds: next.map((r) => r.id) });
    setSay(`${moved.label}: posição ${to + 1} de ${next.length}.`);
    if (focus) requestAnimationFrame(() => (listRef.current?.children[to] as HTMLElement | undefined)?.focus());
  }

  function add() {
    const v = newText.trim();
    // sair do campo clicando em "Adicionar" chama duas vezes seguidas
    if (!v || adding.current || createMut.isPending) return;
    adding.current = true;
    createMut.mutate(v, {
      onSettled: () => {
        adding.current = false;
      },
      onSuccess: () => {
        setNewText("");
        setSay(`Motivo ${v} adicionado ao fim da lista.`);
      },
    });
  }

  const menu: D4MenuItem[] = [
    {
      label: "Aceitar motivo fora da lista",
      description: active ? "A equipe pode escrever outro motivo" : "Ligue Exigir motivo primeiro",
      checked: allowOther,
      disabled: !active || saveMut.isPending,
      onSelect: () => saveMut.mutate({ lossReasonAllowOther: !allowOther }),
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
        onValueChange={(v: string) => {
          if (v !== pipelineId) onPick(v);
        }}
        options={pipelines.map((p) => ({ value: p.id, label: p.name, description: p.isDefault ? "Padrão" : undefined }))}
      />
      <D4Menu label="Mais opções dos motivos" menuLabel="Opções dos motivos" icon={IconDots} align="end" items={menu} />
    </>
  );

  if (metaQuery.isLoading || !meta)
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
            checked={active}
            disabled={saveMut.isPending}
            onCheckedChange={(v) => saveMut.mutate({ lossReasonRequired: v })}
            label="Exigir motivo ao marcar como perdido"
            description="Sem isso, o relatório de perdas fica incompleto."
          />
        </div>

        {list.length ? (
          <>
            <ol ref={listRef} className="d4-j2-sort" data-d4-off={active ? undefined : ""} aria-label="Motivos de perda, na ordem em que aparecem">
              {list.map((r, i) => (
                <li
                  key={r.id}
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
                    draggable={active}
                    aria-hidden
                    title="Arraste para reordenar"
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", r.id);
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
                    <label className="sr-only" htmlFor={`d4-loss-${r.id}`}>
                      Nome do motivo {i + 1}
                    </label>
                    <ReasonName
                      id={`d4-loss-${r.id}`}
                      value={r.label}
                      disabled={!active}
                      onSave={(label) => renameMut.mutate({ id: r.id, label })}
                    />
                  </span>
                  <span className="d4-j2-use">
                    <span className="d4-j2-pending" title={USES_PENDING}>
                      Dado pendente
                    </span>
                    <span className="d4-progress" aria-hidden>
                      <span style={{ width: 0 }} />
                    </span>
                  </span>
                  <span className="d4-j2-sact">
                    <button type="button" className="d4-btn" data-variant="icon" aria-label={`Mover ${r.label} para cima`} disabled={!active || i === 0} onClick={() => move(i, i - 1)}>
                      <IconChevronUp aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="d4-btn"
                      data-variant="icon"
                      aria-label={`Mover ${r.label} para baixo`}
                      disabled={!active || i === list.length - 1}
                      onClick={() => move(i, i + 1)}
                    >
                      <IconChevronDown aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="d4-btn"
                      data-variant="icon"
                      aria-label={`Excluir motivo ${r.label}`}
                      disabled={!active}
                      onClick={() => {
                        saveMut.mutate({ reasonIds: list.filter((x) => x.id !== r.id).map((x) => x.id) });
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

        <form
          className="d4-j2-lossadd"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <D4Field label="Novo motivo">
            <D4Input
              value={newText}
              disabled={!active || createMut.isPending}
              placeholder="Ex.: Projeto adiado"
              autoComplete="off"
              onChange={(e) => setNewText(e.target.value)}
              onBlur={add}
            />
          </D4Field>
          <button type="submit" className="d4-btn" disabled={!active || createMut.isPending}>
            <IconPlus aria-hidden />
            Adicionar
          </button>
        </form>
        <p className="sr-only" role="status" aria-live="polite">
          {say}
        </p>
      </div>
    </D4SettingsCard>
  );
}

/** Nome do motivo: grava ao sair do campo ou no Enter; vazio volta ao nome anterior. */
function ReasonName({ id, value, disabled, onSave }: { id: string; value: string; disabled: boolean; onSave: (label: string) => void }) {
  const [draft, setDraft] = React.useState(value);
  const [base, setBase] = React.useState(value);
  if (base !== value) {
    setBase(value);
    setDraft(value);
  }
  return (
    <input
      id={id}
      className="d4-fld-ctl"
      value={draft}
      disabled={disabled}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const t = draft.trim();
        if (t && t !== value) onSave(t);
        else setDraft(value);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}
