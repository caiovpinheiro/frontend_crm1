"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconArrowDownRight,
  IconBolt,
  IconChevronDown,
  IconChevronUp,
  IconCircleX,
  IconCopy,
  IconDots,
  IconExternalLink,
  IconFilter,
  IconGripVertical,
  IconLayoutKanban,
  IconListCheck,
  IconLock,
  IconLogout,
  IconMessage,
  IconPalette,
  IconPencil,
  IconPlug,
  IconPlus,
  IconRoute,
  IconStar,
  IconTrash,
  IconTrophy,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Checkbox, D4ChannelIcon, D4Field, D4Input, D4Menu, D4SaveBar, D4Select, D4SettingsCard, D4State, D4Switch } from "@/components/crm/d4";
import type { D4MenuItem } from "@/components/crm/d4";
import { D4LoadError, type D4LoadFailure } from "@/components/crm/d4/d4-error-state";
import { pendingTitle } from "@/components/crm/d4/d4-config-j2";
import { d4TriggerText } from "./add-trigger-dialog-d4";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { ButtonGlass } from "@/components/crm/button-glass";
import { apiUrl } from "@/lib/api";

import { useDuplicateDealsSetting } from "./duplicate-deals-setting";
import { CopyToStageDialogD4 } from "./pipeline-dialogs-d4";

/* ───────────── tipos (espelham o StageConfig da página) ───────────── */

export interface FunnelAutomationD4 {
  id: string;
  name: string;
  description?: string;
  stageTrigger: string;
  conditions?: unknown[];
}

export interface FunnelStageD4 {
  id: string;
  name: string;
  color: string;
  isWon?: boolean;
  isLost?: boolean;
  isIncoming?: boolean;
  winProbability?: number;
  dealCount?: number;
  requiredDealFieldIds?: string[];
  automations: FunnelAutomationD4[];
}

export interface PipelineSettingsD4Props {
  /** Funis ou etapas falharam sem nenhum dado carregado. */
  stagesFailure?: D4LoadFailure | null;
  /** As automações falharam sem nenhum dado carregado (os gatilhos saem delas). */
  triggersFailure?: D4LoadFailure | null;
  pipelines: { id: string; name: string; isDefault?: boolean }[];
  pipelineId: string | null;
  onPipelineChange: (id: string) => void;
  stages: FunnelStageD4[];
  loading: boolean;
  colors: { label: string; value: string }[];
  onRenameStage: (id: string, name: string) => void;
  onProbStage: (id: string, prob: number) => void;
  onMoveUp: (id: string) => void;
  onMoveDown: (id: string) => void;
  onDeleteStage: (id: string) => void;
  onColorStage: (id: string, color: string) => void;
  onAddStage: () => void;
  onDragStart: (id: string) => void;
  onDragOver: (id: string) => void;
  onDrop: (id: string) => void;
  onDragEnd: () => void;
  dragOverId: string | null;
  hasChanges: boolean;
  saving: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onNewPipeline: () => void;
  onSetDefault: () => void;
  canDelete: boolean;
  canArchive: boolean;
  onArchive: () => void;
  onAddTrigger: (stageId: string) => void;
  onEditTrigger: (automation: FunnelAutomationD4, stageId: string) => void;
  onRemoveTrigger: (automationId: string, stageId: string) => void;
  onCopyTrigger: (automation: FunnelAutomationD4, targetStageId: string, sourceStageId: string) => void;
}

type Tab = "stages" | "auto";

const isTerminal = (s: Pick<FunnelStageD4, "isWon" | "isLost">) => Boolean(s.isWon || s.isLost);

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}

/**
 * Funis e etapas na nova interface (protótipo d4-b.js `pipelineSetHtml` e
 * d4-dp.js): abas "Etapas" e "Canais e automações". Etapas: nome, probabilidade,
 * ordem e exclusão por etapa; Ganho e Perdido fixos; as mudanças se juntam no
 * "Salvar" da barra, como no "Salvar alterações" da tela atual. Canais e
 * automações: canais de entrada (etapa por canal é dado pendente), a opção de
 * negócios repetidos e os gatilhos por etapa (as automações ligadas à etapa).
 * O que é só do CRM (novo pipeline, padrão, apagar, cor, campos obrigatórios,
 * motivos de perda) fica nos ⋯.
 */
export function PipelineSettingsD4(props: PipelineSettingsD4Props) {
  const [tab, setTab] = React.useState<Tab>("stages");
  const tabRefs = React.useRef<Record<Tab, HTMLButtonElement | null>>({ stages: null, auto: null });
  const tabs: { id: Tab; label: string; icon: typeof IconLayoutKanban }[] = [
    { id: "stages", label: "Etapas", icon: IconLayoutKanban },
    { id: "auto", label: "Canais e automações", icon: IconRoute },
  ];

  function onTabKey(e: React.KeyboardEvent) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const i = tabs.findIndex((t) => t.id === tab);
    const next =
      e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    setTab(tabs[next].id);
    tabRefs.current[tabs[next].id]?.focus();
  }

  return (
    <div className="d4-j2-funnel">
      <div className="d4-j2-tabs" role="tablist" aria-label="Configuração do funil" onKeyDown={onTabKey}>
        {tabs.map((t) => {
          const on = t.id === tab;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`d4-funnel-tab-${t.id}`}
              aria-selected={on}
              aria-controls="d4-funnel-panel"
              tabIndex={on ? 0 : -1}
              className="d4-j2-tab"
              onClick={() => setTab(t.id)}
            >
              <Icon aria-hidden />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>
      <div id="d4-funnel-panel" role="tabpanel" aria-labelledby={`d4-funnel-tab-${tab}`} className="d4-j2-funnel-panel">
        {tab === "stages" ? <StagesTab {...props} /> : <AutomationsTab {...props} />}
      </div>
      <SaveBar {...props} />
    </div>
  );
}

/* ───────────── seletor de funil e ⋯ do funil ───────────── */

function PipelinePicker({ pipelines, pipelineId, onPipelineChange, id }: Pick<PipelineSettingsD4Props, "pipelines" | "pipelineId" | "onPipelineChange"> & { id: string }) {
  return (
    <D4Select
      id={id}
      aria-label="Funil"
      className="d4-j2-pipesel"
      value={pipelineId}
      onValueChange={onPipelineChange}
      options={pipelines.map((p) => ({ value: p.id, label: p.name, description: p.isDefault ? "Padrão" : undefined }))}
      placeholder="Escolha o funil"
    />
  );
}

function PipelineMenu(p: PipelineSettingsD4Props) {
  const current = p.pipelines.find((x) => x.id === p.pipelineId);
  const items: D4MenuItem[] = [
    { label: "Novo pipeline", icon: IconPlus, onSelect: p.onNewPipeline },
    {
      label: "Definir como padrão",
      icon: IconStar,
      description: current?.isDefault ? "Este já é o funil padrão" : "Abre primeiro no Pipeline",
      disabled: !p.pipelineId || Boolean(current?.isDefault),
      onSelect: p.onSetDefault,
    },
  ];
  if (p.canDelete) {
    items.push({
      label: "Apagar pipeline",
      icon: IconTrash,
      tone: "danger",
      description: p.canArchive ? "Pede a sua senha" : "É o único funil da organização",
      disabled: !p.pipelineId || !p.canArchive,
      onSelect: p.onArchive,
    });
  }
  return <D4Menu label="Mais ações do funil" tip menuLabel="Ações do funil" icon={IconDots} align="end" items={items} />;
}

/* ───────────── aba Etapas ───────────── */

function StagesTab(p: PipelineSettingsD4Props) {
  const [fieldsFor, setFieldsFor] = React.useState<FunnelStageD4 | null>(null);
  // Motivos de perda têm tela própria (protótipo #/settings/motivos-de-perda), já no funil certo.
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const openReasons = async () => {
    if (!p.pipelineId) return;
    if (p.hasChanges) {
      const ok = await confirm({
        title: "Sair sem salvar?",
        description: "As alterações em Funis e etapas ainda não foram salvas e serão perdidas. Você pode voltar e tocar em Salvar na barra do rodapé.",
        confirmLabel: "Descartar e sair",
        cancelLabel: "Continuar editando",
        destructive: true,
      });
      if (!ok) return;
    }
    router.push(`/settings/loss-reasons?pipeline=${encodeURIComponent(p.pipelineId)}`);
  };
  const open = p.stages.filter((s) => !isTerminal(s));

  return (
    <>
      <D4SettingsCard
        icon={IconLayoutKanban}
        title="Funis e etapas"
        meta="Ordem, nome e probabilidade de cada etapa"
        actions={
          <>
            <PipelinePicker {...p} id="d4-funnel-pipe" />
            <PipelineMenu {...p} />
          </>
        }
      >
        {p.loading ? (
          <D4State kind="loading" icon={IconLayoutKanban} title="Carregando etapas" headingLevel={3} />
        ) : p.stages.length === 0 && p.stagesFailure ? (
          <D4LoadError {...p.stagesFailure} />
        ) : p.stages.length === 0 ? (
          <D4State icon={IconLayoutKanban} title="Nenhuma etapa neste funil" text="Escolha outro funil ou adicione a primeira etapa." headingLevel={3} />
        ) : (
          <ol className="d4-j2-stages" aria-label="Etapas do funil">
            {p.stages.map((s) => {
              const oi = open.indexOf(s);
              return isTerminal(s) ? (
                <FixedStageRow key={s.id} stage={s} onFields={() => setFieldsFor(s)} onReasons={s.isLost && p.pipelineId ? () => void openReasons() : undefined} />
              ) : (
                <StageRow
                  key={s.id}
                  stage={s}
                  index={oi}
                  last={oi === open.length - 1}
                  p={p}
                  onFields={() => setFieldsFor(s)}
                />
              );
            })}
          </ol>
        )}
        {p.stages.length === 0 && p.stagesFailure ? null : (
          <div>
            <button type="button" className="d4-btn d4-j2-addstage" onClick={p.onAddStage} disabled={!p.pipelineId}>
              <IconPlus aria-hidden />
              Adicionar etapa
            </button>
          </div>
        )}
      </D4SettingsCard>
      <RequiredFieldsDialogD4 stage={fieldsFor} pipelineId={p.pipelineId} onClose={() => setFieldsFor(null)} />
      {dialog}
    </>
  );
}

function StageRow({
  stage: s,
  index,
  last,
  p,
  onFields,
}: {
  stage: FunnelStageD4;
  index: number;
  last: boolean;
  p: PipelineSettingsD4Props;
  onFields: () => void;
}) {
  const prob = s.winProbability ?? 0;
  const empty = !s.name.trim();
  const local = s.id.startsWith("local-stage-");
  const req = s.requiredDealFieldIds?.length ?? 0;
  const menu: D4MenuItem[] = [
    {
      label: "Cor da etapa",
      icon: IconPalette,
      children: p.colors.map((c) => ({
        label: c.label,
        iconNode: <span className="d4-j2-colordot" style={{ background: c.value }} aria-hidden />,
        checked: c.value.toLowerCase() === s.color.toLowerCase(),
        radio: true,
        onSelect: () => p.onColorStage(s.id, c.value),
      })),
    },
    {
      label: "Campos obrigatórios",
      icon: IconListCheck,
      description: local ? "Salve a etapa antes" : req ? plural(req, "campo para entrar", "campos para entrar") : "Nenhum campo obrigatório",
      disabled: local,
      onSelect: onFields,
    },
  ];
  return (
    <li
      className="d4-j2-stage"
      style={{ "--d4-j2-stage": s.color } as React.CSSProperties}
      data-over={p.dragOverId === s.id ? "" : undefined}
      onDragOver={(e) => {
        e.preventDefault();
        p.onDragOver(s.id);
      }}
      onDrop={(e) => {
        e.preventDefault();
        p.onDrop(s.id);
      }}
    >
      <span
        className="d4-j2-grip"
        draggable
        title="Arraste para reordenar"
        aria-hidden
        onDragStart={() => p.onDragStart(s.id)}
        onDragEnd={p.onDragEnd}
      >
        <IconGripVertical />
      </span>
      <span className="d4-j2-swatch" aria-hidden>
        {index + 1}
      </span>
      <D4Field label="Nome da etapa" className="d4-j2-stage-name" error={empty ? "Dê um nome à etapa." : undefined}>
        <D4Input value={s.name} onChange={(e) => p.onRenameStage(s.id, e.target.value)} maxLength={80} />
      </D4Field>
      <div className="d4-j2-stage-prob">
        <label className="d4-j2-prob-l" htmlFor={`d4-prob-${s.id}`}>
          <span>Probabilidade</span>
          <output htmlFor={`d4-prob-${s.id}`}>{prob}%</output>
        </label>
        <input
          type="range"
          className="d4-j2-range"
          id={`d4-prob-${s.id}`}
          min={0}
          max={100}
          step={5}
          value={prob}
          onChange={(e) => p.onProbStage(s.id, Number(e.target.value))}
        />
      </div>
      <div className="d4-j2-stage-act">
        <D4Tip>
          <button type="button" className="d4-btn" data-variant="icon" aria-label={`Mover ${s.name || "etapa"} para cima`} title="Mover para cima" disabled={index === 0} onClick={() => p.onMoveUp(s.id)}>
            <IconChevronUp aria-hidden />
          </button>
        </D4Tip>
        <D4Tip>
          <button type="button" className="d4-btn" data-variant="icon" aria-label={`Mover ${s.name || "etapa"} para baixo`} title="Mover para baixo" disabled={last} onClick={() => p.onMoveDown(s.id)}>
            <IconChevronDown aria-hidden />
          </button>
        </D4Tip>
        <D4Tip>
          <button type="button" className="d4-btn" data-variant="icon" aria-label={`Excluir etapa ${s.name}`} title="Excluir etapa" onClick={() => p.onDeleteStage(s.id)}>
            <IconTrash aria-hidden />
          </button>
        </D4Tip>
        <D4Menu label={`Mais ações de ${s.name || "etapa"}`} menuLabel={`Ações de ${s.name || "etapa"}`} icon={IconDots} align="end" items={menu} />
      </div>
    </li>
  );
}

function FixedStageRow({ stage: s, onFields, onReasons }: { stage: FunnelStageD4; onFields: () => void; onReasons?: () => void }) {
  const req = s.requiredDealFieldIds?.length ?? 0;
  const items: D4MenuItem[] = [
    {
      label: "Campos obrigatórios",
      icon: IconListCheck,
      description: req ? plural(req, "campo para entrar", "campos para entrar") : "Nenhum campo obrigatório",
      onSelect: onFields,
    },
  ];
  if (onReasons) items.push({ label: "Motivos de perda", icon: IconCircleX, description: "Pedidos ao marcar como perdido", onSelect: onReasons });
  return (
    <li className="d4-j2-stage" data-locked="" data-kind={s.isWon ? "won" : "lost"}>
      <span className="d4-j2-grip" aria-hidden>
        <IconLock />
      </span>
      <span className="d4-j2-swatch" aria-hidden>
        {s.isWon ? <IconTrophy /> : <IconCircleX />}
      </span>
      <div className="d4-j2-stage-name">
        <strong className="d4-j2-fixed-name">{s.name}</strong>
        <span className="d4-meta">Etapa fixa do funil: não muda de nome nem de posição</span>
      </div>
      <div className="d4-j2-stage-prob">
        <span className="d4-meta">Probabilidade</span>
        <strong className="d4-j2-fixed-prob">{s.winProbability != null ? `${s.winProbability}%` : "—"}</strong>
      </div>
      <div className="d4-j2-stage-act">
        <D4Menu label={`Mais ações de ${s.name}`} menuLabel={`Ações de ${s.name}`} icon={IconDots} align="end" items={items} />
      </div>
    </li>
  );
}

/* ───────────── campos obrigatórios da etapa ───────────── */

type DealFieldOption = { id: string; label: string };

async function fetchDealFieldOptions(): Promise<DealFieldOption[]> {
  const res = await fetch(apiUrl("/api/custom-fields?entity=deal"), { credentials: "include" });
  if (!res.ok) throw new Error("Não foi possível carregar os campos do negócio.");
  const data = (await res.json().catch(() => [])) as unknown;
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const f = row as { id?: unknown; label?: unknown; name?: unknown };
    if (!f || typeof f.id !== "string") return [];
    const label = typeof f.label === "string" && f.label.trim() ? f.label.trim() : typeof f.name === "string" ? f.name : "Campo";
    return [{ id: f.id, label }];
  });
}

function RequiredFieldsDialogD4({ stage, pipelineId, onClose }: { stage: FunnelStageD4 | null; pipelineId: string | null; onClose: () => void }) {
  return (
    <FormDialog
      open={!!stage}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      size="sm"
      title={stage ? `Campos para entrar em ${stage.name}` : "Campos obrigatórios"}
      description="O negócio só entra nesta etapa com estes campos preenchidos."
    >
      {stage ? <RequiredFieldsForm key={stage.id} stage={stage} pipelineId={pipelineId} onClose={onClose} /> : null}
    </FormDialog>
  );
}

function RequiredFieldsForm({ stage, pipelineId, onClose }: { stage: FunnelStageD4; pipelineId: string | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [picked, setPicked] = React.useState<string[]>(stage.requiredDealFieldIds ?? []);
  const [saving, setSaving] = React.useState(false);
  const fields = useQuery({ queryKey: ["custom-fields", "deal", "options"], queryFn: fetchDealFieldOptions, staleTime: 60_000 });

  async function save() {
    if (!pipelineId) return;
    setSaving(true);
    try {
      const res = await fetch(apiUrl(`/api/pipelines/${pipelineId}/stages/${stage.id}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ requiredDealFieldIds: picked }),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) throw new Error(body.message ?? "Falha ao salvar os campos da etapa.");
      toast.success("Campos para entrar nesta etapa atualizados.");
      await queryClient.invalidateQueries({ queryKey: ["pipeline-board", pipelineId] });
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar os campos da etapa.");
    } finally {
      setSaving(false);
    }
  }

  const list = fields.data ?? [];
  return (
    <div className="d4-j2-reqform">
      {fields.isLoading ? (
        <D4State kind="loading" icon={IconListCheck} title="Carregando campos" headingLevel={3} />
      ) : fields.isError ? (
        <D4State kind="error" icon={IconListCheck} title="Não deu para carregar os campos" text="Tente de novo em instantes." headingLevel={3} />
      ) : list.length === 0 ? (
        <D4State
          icon={IconListCheck}
          title="Nenhum campo de negócio cadastrado"
          headingLevel={3}
          actions={
            <Link className="d4-btn" href="/settings/custom-fields">
              Criar campo
            </Link>
          }
        />
      ) : (
        <div className="d4-j2-checks">
          {list.map((f) => {
            const on = picked.includes(f.id);
            return (
              <D4Checkbox
                key={f.id}
                checked={on}
                onChange={() => setPicked((prev) => (on ? prev.filter((x) => x !== f.id) : [...prev, f.id]))}
                label={f.label}
              />
            );
          })}
        </div>
      )}
      <div className="d4-j2-dlgfoot">
        <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} onClick={onClose}>
          Cancelar
        </ButtonGlass>
        <ButtonGlass variant="primary" type="button" className={formDialogPrimaryClass} disabled={saving || !fields.isSuccess || list.length === 0} onClick={() => void save()}>
          {saving ? "Salvando…" : "Aplicar"}
        </ButtonGlass>
      </div>
    </div>
  );
}

/* ───────────── aba Canais e automações ───────────── */

interface ChannelRow {
  id: string;
  name: string;
  type: string;
  status: string;
  phoneNumber?: string | null;
}

async function fetchChannels(): Promise<ChannelRow[]> {
  const res = await fetch(apiUrl("/api/channels"), { credentials: "include" });
  if (!res.ok) throw new Error("Erro ao carregar canais.");
  const body = (await res.json().catch(() => ({}))) as { channels?: ChannelRow[] };
  return Array.isArray(body.channels) ? body.channels : [];
}

const ENTRY_HINT = "Hoje todos os canais criam na etapa de entrada";
const CHANNEL_PENDING = pendingTitle("ainda não dá para escolher a etapa por canal: todo negócio novo entra na etapa de entrada.");

function AutomationsTab(p: PipelineSettingsD4Props) {
  const channels = useQuery({ queryKey: ["settings-pipeline-d4", "channels"], queryFn: fetchChannels, staleTime: 60_000 });
  const triggers = p.stages.reduce((n, s) => n + s.automations.length, 0);
  const connected = (channels.data ?? []).filter((c) => c.status === "CONNECTED").length;
  return (
    <>
      <div className="d4-j2-dphead">
        <PipelinePicker {...p} id="d4-funnel-pipe-auto" />
        <p className="d4-meta">
          {plural(triggers, "gatilho", "gatilhos")} · {plural(connected, "canal conectado", "canais conectados")}
        </p>
        <span className="d4-j2-spacer" />
        <Link className="d4-btn" href="/automations">
          <IconExternalLink aria-hidden />
          Abrir Automações
        </Link>
      </div>
      <ChannelsCard p={p} channels={channels.data ?? []} loading={channels.isLoading} failed={channels.isError} />
      <TriggersCard {...p} />
    </>
  );
}

function ChannelsCard({ p, channels, loading, failed }: { p: PipelineSettingsD4Props; channels: ChannelRow[]; loading: boolean; failed: boolean }) {
  const entry = p.stages.find((s) => s.isIncoming) ?? p.stages.find((s) => !isTerminal(s));
  const open = p.stages.filter((s) => !isTerminal(s));
  return (
    <D4SettingsCard
      icon={IconArrowDownRight}
      title="Canais de entrada"
      meta={`Onde cada canal cria o negócio quando chega um contato novo · ${plural(channels.filter((c) => c.status === "CONNECTED").length, "canal conectado", "canais conectados")}`}
      foot={
        <div className="d4-j2-chfoot">
          {p.pipelineId ? <DuplicateChoice pipelineId={p.pipelineId} /> : null}
          <Link className="d4-btn" href="/settings/channels">
            <IconPlus aria-hidden />
            Conectar canal
          </Link>
        </div>
      }
    >
      {loading ? (
        <D4State kind="loading" icon={IconArrowDownRight} title="Carregando canais" headingLevel={3} />
      ) : failed ? (
        <D4State kind="error" icon={IconArrowDownRight} title="Não deu para carregar os canais" headingLevel={3} />
      ) : channels.length === 0 ? (
        <D4State icon={IconArrowDownRight} title="Nenhum canal conectado ainda" headingLevel={3} />
      ) : (
        <ul className="d4-j2-chl">
          {channels.map((c) => {
            const off = c.status !== "CONNECTED";
            return (
              <li key={c.id} className="d4-j2-chi" data-off={off ? "" : undefined}>
                <span className="d4-j2-chic">
                  <D4ChannelIcon channel={c.type.toLowerCase()} label={false} />
                </span>
                <span className="d4-j2-chn">
                  <strong>{c.name}</strong>
                  {c.phoneNumber ? <span className="d4-meta">{c.phoneNumber}</span> : null}
                  {off ? (
                    <Link className="d4-j2-chwarn" href="/settings/channels">
                      <IconPlug aria-hidden />
                      Desconectado
                    </Link>
                  ) : null}
                </span>
                {/* Neutra: a API não liga nem desliga canal por funil (dado pendente), então não mostra estado. */}
                <D4Switch checked={false} onCheckedChange={() => {}} disabled aria-label={`${c.name} cria negócios neste funil (indisponível)`} title={CHANNEL_PENDING} />
                <span className="d4-j2-chs">
                  <span className="d4-meta">cria em</span>
                  <D4Select
                    aria-label={`Etapa em que ${c.name} cria o negócio`}
                    value={entry?.id ?? null}
                    options={open.map((s) => ({ value: s.id, label: s.name }))}
                    disabled
                    title={ENTRY_HINT}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </D4SettingsCard>
  );
}

function DuplicateChoice({ pipelineId }: { pipelineId: string }) {
  const dup = useDuplicateDealsSetting(pipelineId);
  return (
    <div className="d4-j2-dup">
      {dup.confirmDialog}
      <span aria-hidden>Se o contato já tem negócio aberto</span>
      <D4Select
        aria-label="Se o contato já tem negócio aberto"
        value={dup.ready ? (dup.allowDuplicates ? "new" : "join") : null}
        disabled={!dup.ready || dup.saving}
        onValueChange={(v) => void dup.change(v === "new")}
        options={[
          { value: "join", label: "Juntar à conversa do negócio aberto" },
          { value: "new", label: "Criar outro negócio" },
        ]}
        placeholder={dup.failed ? "Não deu para carregar" : "Carregando…"}
      />
    </div>
  );
}

const TRIGGER_ICON: Record<string, typeof IconBolt> = {
  "Quando sair desta etapa": IconLogout,
  "Quando mensagem for recebida": IconMessage,
};

function TriggersCard(p: PipelineSettingsD4Props) {
  const [copy, setCopy] = React.useState<{ auto: FunnelAutomationD4; stageId: string } | null>(null);
  const stageName = (id: string) => p.stages.find((s) => s.id === id)?.name ?? "";
  return (
    <D4SettingsCard
      icon={IconBolt}
      title="Gatilhos por etapa"
      meta="O que acontece sozinho quando um negócio é criado, entra ou sai de cada etapa"
    >
      {p.stages.length === 0 && p.stagesFailure ? (
        <D4LoadError {...p.stagesFailure} />
      ) : p.triggersFailure ? (
        <D4LoadError {...p.triggersFailure} />
      ) : p.stages.length === 0 ? (
        <D4State icon={IconBolt} title="Nenhuma etapa neste funil" headingLevel={3} />
      ) : (
        <div className="d4-j2-dpcols" tabIndex={0} role="group" aria-label="Etapas e seus gatilhos">
          {p.stages.map((s, i) => {
            const kind = s.isWon ? "won" : s.isLost ? "lost" : "open";
            return (
              <section key={s.id} className="d4-j2-dpcol" data-kind={kind} aria-labelledby={`d4-dpc-${s.id}`} style={{ "--d4-j2-stage": s.color } as React.CSSProperties}>
                <header className="d4-j2-dpcolh">
                  <span className="d4-j2-dpcoln">{s.isWon ? <IconTrophy aria-hidden /> : s.isLost ? <IconCircleX aria-hidden /> : i + 1}</span>
                  <h3 id={`d4-dpc-${s.id}`}>{s.name}</h3>
                  <span className="d4-meta" aria-label={plural(s.automations.length, "gatilho", "gatilhos")}>
                    {s.automations.length}
                  </span>
                </header>
                {s.automations.length ? (
                  <ul className="d4-j2-trl">
                    {s.automations.map((a) => (
                      <TriggerItem key={a.id} auto={a} stageId={s.id} p={p} onCopy={() => setCopy({ auto: a, stageId: s.id })} />
                    ))}
                  </ul>
                ) : (
                  <p className="d4-meta d4-j2-none">Sem gatilhos</p>
                )}
                <button type="button" className="d4-btn d4-j2-dpadd" onClick={() => p.onAddTrigger(s.id)}>
                  <IconPlus aria-hidden />
                  <span>
                    Gatilho<span className="d4-sr"> em {s.name}</span>
                  </span>
                </button>
              </section>
            );
          })}
        </div>
      )}
      <CopyToStageDialogD4
        open={!!copy}
        automationName={copy ? `${copy.auto.name} · de ${stageName(copy.stageId)}` : ""}
        targets={p.stages
          .filter((s) => s.id !== copy?.stageId)
          .map((s) => ({ id: s.id, name: s.name, color: s.color, automations: s.automations.length }))}
        onClose={() => setCopy(null)}
        onConfirm={(target) => {
          if (copy) p.onCopyTrigger(copy.auto, target, copy.stageId);
          setCopy(null);
        }}
      />
    </D4SettingsCard>
  );
}

function TriggerItem({ auto: a, stageId, p, onCopy }: { auto: FunnelAutomationD4; stageId: string; p: PipelineSettingsD4Props; onCopy: () => void }) {
  const Icon = TRIGGER_ICON[a.stageTrigger] ?? IconBolt;
  const conds = a.conditions?.length ?? 0;
  const local = a.id.startsWith("local-auto-");
  const realId = local ? null : a.id;
  const items: D4MenuItem[] = [
    { label: "Editar gatilho", icon: IconPencil, onSelect: () => p.onEditTrigger(a, stageId) },
    { label: "Copiar para outra etapa", icon: IconCopy, onSelect: onCopy },
    { label: "Excluir gatilho", icon: IconTrash, tone: "danger", description: "A automação continua em Automações, desligada", onSelect: () => p.onRemoveTrigger(a.id, stageId) },
  ];
  return (
    <li className="d4-j2-tr" data-local={local ? "" : undefined}>
      <div className="d4-j2-trb">
        <button type="button" className="d4-j2-trmain" onClick={() => p.onEditTrigger(a, stageId)} aria-label={`Editar gatilho: ${d4TriggerText(a.stageTrigger)}, ${a.name}`}>
          <span className="d4-j2-tre">
            <Icon aria-hidden />
            <span>{d4TriggerText(a.stageTrigger)}</span>
          </span>
          <span className="d4-j2-tra">
            <span className="d4-j2-tri">
              <IconRoute aria-hidden />
            </span>
            <span className="d4-j2-trt">{a.name}</span>
          </span>
          {conds ? (
            <span className="d4-meta d4-j2-trs">
              <IconFilter aria-hidden />
              {plural(conds, "condição", "condições")}
            </span>
          ) : null}
          {local ? <span className="d4-meta d4-j2-trs">Entra ao salvar</span> : null}
        </button>
        <div className="d4-j2-tracts">
          {realId ? (
            <D4Tip>
              <Link className="d4-btn" data-variant="icon" href={`/automations/${realId}`} aria-label={`Abrir ${a.name} em Automações`} title="Abrir em Automações">
                <IconExternalLink aria-hidden />
              </Link>
            </D4Tip>
          ) : null}
          <D4Menu label={`Mais ações do gatilho ${a.name}`} menuLabel={`Ações do gatilho ${a.name}`} icon={IconDots} align="end" items={items} />
        </div>
      </div>
    </li>
  );
}

/* ───────────── barra de alterações não salvas ───────────── */

function SaveBar({ hasChanges, saving, onSave, onDiscard, stages }: PipelineSettingsD4Props) {
  if (!hasChanges) return null;
  const invalid = stages.some((s) => !isTerminal(s) && !s.name.trim());
  return (
    <D4SaveBar
      saving={saving}
      blockedReason={invalid ? "Dê um nome a todas as etapas antes de salvar" : undefined}
      onSave={onSave}
      onDiscard={onDiscard}
    />
  );
}

