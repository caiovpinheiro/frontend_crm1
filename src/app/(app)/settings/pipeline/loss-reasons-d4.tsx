"use client";

import * as React from "react";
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

import { D4Field, D4Input, D4Menu, D4State, D4Switch } from "@/components/crm/d4";
import type { D4MenuItem } from "@/components/crm/d4";
import { pendingTitle } from "@/components/crm/d4/d4-config-j2";
import { FormDialog } from "@/components/ui/form-dialog";
import { toast } from "sonner";

import { useLostStageReasons, type PipelineLossMeta } from "./lost-stage-reasons";

const USES_PENDING = pendingTitle("a API ainda não conta os negócios perdidos por motivo");

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}
const norm = (v: string) => v.trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/**
 * Motivos de perda na nova interface (protótipo d4-s2.js · lossHtml, #/settings/motivos-de-perda).
 * No CRM os motivos são de cada funil: a janela abre pelo ⋯ da etapa Perdido, com os blocos do cartão
 * do protótipo (exigir motivo, lista ordenável, novo motivo, nota). Grava na hora, como a clássica.
 */
export function LossReasonsDialogD4({
  open,
  onOpenChange,
  pipelineId,
  pipelineName,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  pipelineId: string | null;
  pipelineName?: string;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title="Motivos de perda"
      description={pipelineName ? `Pedidos ao marcar um negócio de ${pipelineName} como perdido.` : "Pedidos ao marcar um negócio deste funil como perdido."}
    >
      {open && pipelineId ? <LossReasonsBodyD4 pipelineId={pipelineId} /> : null}
    </FormDialog>
  );
}

function LossReasonsBodyD4({ pipelineId }: { pipelineId: string }) {
  const { qc, metaQuery, meta, active, allowOther, reasons, saveMut, createMut, renameMut } = useLostStageReasons(pipelineId);
  const [draft, setDraft] = React.useState("");
  const [err, setErr] = React.useState("");
  const [over, setOver] = React.useState<number | null>(null);
  const [dragFrom, setDragFrom] = React.useState<number | null>(null);
  const [say, setSay] = React.useState("");
  const listRef = React.useRef<HTMLOListElement>(null);
  const newId = React.useId();

  function move(from: number, to: number, focus = false) {
    if (!meta || to < 0 || to >= reasons.length || from === to) return;
    const next = [...reasons];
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

  function remove(id: string, label: string) {
    saveMut.mutate({ reasonIds: reasons.filter((r) => r.id !== id).map((r) => r.id) });
    setSay(`Motivo ${label} excluído deste funil.`);
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    const v = draft.trim();
    const msg = !v ? "Escreva o motivo." : reasons.some((r) => norm(r.label) === norm(v)) ? "Este motivo já está na lista." : "";
    setErr(msg);
    if (msg || createMut.isPending) {
      document.getElementById(newId)?.focus();
      return;
    }
    createMut.mutate(v, {
      onSuccess: () => {
        setDraft("");
        setSay(`Motivo ${v} adicionado ao fim da lista.`);
      },
    });
  }

  if (metaQuery.isLoading) return <D4State kind="loading" icon={IconCircleX} title="Carregando motivos" headingLevel={3} />;
  if (metaQuery.isError || !meta)
    return (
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
    );

  const menu: D4MenuItem[] = [
    {
      label: "Aceitar motivo fora da lista",
      description: active ? "A equipe pode escrever outro motivo" : "Ligue Exigir motivo primeiro",
      checked: allowOther,
      disabled: !active || saveMut.isPending,
      onSelect: () => saveMut.mutate({ lossReasonAllowOther: !allowOther }),
    },
  ];

  return (
    <div className="d4-j2-loss">
      <div className="d4-j2-losshead">
        <p className="d4-j2-lossmeta">
          {plural(reasons.length, "motivo", "motivos")} ·{" "}
          <span className="d4-j2-pending" title={USES_PENDING}>
            negócios perdidos classificados: dado pendente
          </span>
        </p>
        <D4Menu label="Mais opções dos motivos" menuLabel="Opções dos motivos" icon={IconDots} align="end" items={menu} />
      </div>

      <div className="d4-j2-setrow">
        <D4Switch
          checked={active}
          onCheckedChange={(v) => saveMut.mutate({ lossReasonRequired: v })}
          disabled={saveMut.isPending}
          label="Exigir motivo ao marcar como perdido"
          description="Sem isso, o relatório de perdas fica incompleto."
        />
      </div>

      {reasons.length ? (
        <>
          <ol ref={listRef} className="d4-j2-sort" aria-label="Motivos de perda, na ordem em que aparecem">
            {reasons.map((r, i) => (
              <li
                key={r.id}
                className="d4-j2-sitem d4-j2-lossi"
                tabIndex={0}
                data-over={over === i ? "" : undefined}
                data-dragging={dragFrom === i ? "" : undefined}
                aria-label={`${r.label}, posição ${i + 1} de ${reasons.length}. Alt e seta para cima ou para baixo muda a ordem.`}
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
                <ReasonName id={r.id} index={i} value={r.label} onSave={(label, revert) =>
                    renameMut.mutate(
                      { id: r.id, label },
                      {
                        // O painel clássico não avisa quando renomear falha; aqui a falha aparece e o nome volta.
                        onError: () => {
                          revert();
                          toast.error("Não foi possível renomear o motivo");
                        },
                      },
                    )
                  } />
                <span className="d4-j2-use">
                  <span className="d4-j2-pending" title={USES_PENDING}>
                    Dado pendente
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
                    disabled={i === reasons.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    <IconChevronDown aria-hidden />
                  </button>
                  <button type="button" className="d4-btn" data-variant="icon" aria-label={`Excluir motivo ${r.label}`} onClick={() => remove(r.id, r.label)}>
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
            value={draft}
            maxLength={60}
            placeholder="Ex.: Projeto adiado"
            autoComplete="off"
            onChange={(e) => {
              setDraft(e.target.value);
              if (err) setErr("");
            }}
          />
        </D4Field>
        <button type="submit" className="d4-btn" disabled={createMut.isPending}>
          <IconPlus aria-hidden />
          Adicionar
        </button>
      </form>

      <p className="d4-j2-lossfoot">A ordem daqui é a que aparece ao marcar um negócio como perdido. Coloque os mais comuns no topo.</p>
      <p className="sr-only" role="status" aria-live="polite">
        {say}
      </p>
    </div>
  );
}

function ReasonName({ id, index, value, onSave }: { id: string; index: number; value: string; onSave: (v: string, revert: () => void) => void }) {
  const [draft, setDraft] = React.useState(value);
  const [prev, setPrev] = React.useState(value);
  if (prev !== value) {
    setPrev(value);
    setDraft(value);
  }
  const inputId = `d4-loss-${id}`;
  return (
    <span className="d4-j2-lossname">
      <label className="sr-only" htmlFor={inputId}>
        Nome do motivo {index + 1}
      </label>
      <input
        id={inputId}
        className="d4-fld-ctl"
        value={draft}
        maxLength={60}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          const t = draft.trim();
          if (t && t !== value) onSave(t, () => setDraft(value));
          else setDraft(value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            e.stopPropagation();
            setDraft(value);
            e.currentTarget.blur();
          }
        }}
      />
    </span>
  );
}
