"use client";

import { useMemo, useState } from "react";
import { IconChartBar, IconCheck, IconPlus } from "@tabler/icons-react";
import { LayoutDashboard } from "lucide-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { InputGlass } from "@/components/crm/input-glass";
import type { CustomField } from "@/components/pipeline/kanban-filters/types";
import {
  FormDialog,
  FormDialogIcon,
  formControlClass,
  formDialogCancelClass,
  formDialogPrimaryClass,
  formLabelClass,
} from "@/components/ui/form-dialog";
import { EVENT_CONFIG } from "@/components/crm/feed/event-config";
import {
  DEFAULT_CARD_CHART_TYPE,
  type DashboardChartType,
} from "@/features/dashboard-v2/chart-types";
import { ChartTypePicker } from "@/features/dashboard-v2/components/chart-type-picker";
import {
  stageWidgetId,
  type NegociosCustomCard,
} from "@/features/dashboard-v2/use-negocios-grid";
import { LOSS_REASONS_EVENT } from "@/features/dashboard-v2/painel-api";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";
import { SelectSwitch } from "@/components/crm/d4/d4-select-switch";

export const PRESET_EVENT_TYPES = [
  { id: "messages_in", label: "Mensagens recebidas" },
  { id: "messages_out", label: "Mensagens respondidas" },
  { id: "avg_response", label: "Tempo médio de resposta" },
  { id: "queue", label: "Quantidade por fila" },
  { id: LOSS_REASONS_EVENT, label: "Motivo de perda" },
] as const;

function activityEventOptions() {
  return Object.entries(EVENT_CONFIG)
    .map(([id, cfg]) => ({ id, label: cfg.label }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

const MODE_OPTIONS = [
  ["preset", "Prontos"],
  ["dynamic", "Dinâmico"],
] as const;

const DYNAMIC_KINDS = [
  ["event", "Por evento"],
  ["customField", "Por campo"],
  ["stage", "Por fase"],
  ["users", "Por usuários"],
  ["inboundOwners", "Mensagens por consultor"],
  ["inboundStage", "Mensagens por fase"],
  ["tasks", "Tarefas"],
] as const;

type CatalogMode = (typeof MODE_OPTIONS)[number][0];
type DynamicKind = (typeof DYNAMIC_KINDS)[number][0];

function pillClass(active: boolean) {
  return cn(
    "rounded-full px-3 py-1.5 text-sm font-semibold",
    active
      ? "bg-primary text-primary-foreground"
      : "border border-border bg-card text-muted-foreground",
  );
}

export function AddDashboardCardDialog({
  open,
  onOpenChange,
  fields,
  stages,
  presentIds,
  presets,
  onAddPreset,
  onAddStage,
  onCreate,
  presetsOnly = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fields: CustomField[];
  stages: { id: string; name: string }[];
  presentIds: string[];
  presets: { id: string; label: string }[];
  onAddPreset: (id: string) => void;
  onAddStage: (stageId: string) => void;
  onCreate: (card: NegociosCustomCard) => void;
  presetsOnly?: boolean;
}) {
  const d4 = useUiD4Active();
  const [mode, setMode] = useState<CatalogMode>("preset");
  const [kind, setKind] = useState<DynamicKind>("event");
  const [presetId, setPresetId] = useState(presets[0]?.id ?? "usage");
  const [eventType, setEventType] = useState<string>("messages_in");
  const [fieldId, setFieldId] = useState("");
  const [stageId, setStageId] = useState("");
  const [taskGroup, setTaskGroup] = useState<"user" | "department">("user");
  const [agg, setAgg] = useState<"count" | "sum">("count");
  const [title, setTitle] = useState("");
  const [chartType, setChartType] = useState<DashboardChartType>(DEFAULT_CARD_CHART_TYPE);

  const present = useMemo(() => new Set(presentIds), [presentIds]);
  const eventOptions = useMemo(
    () => [
      ...PRESET_EVENT_TYPES,
      ...activityEventOptions().filter((o) => !PRESET_EVENT_TYPES.some((p) => p.id === o.id)),
    ],
    [],
  );

  const selectedEvent = eventOptions.find((o) => o.id === eventType);
  const selectedField = fields.find((f) => f.id === fieldId);
  const canSum = selectedField?.type === "NUMBER";
  const selectedPreset = presets.find((p) => p.id === presetId);
  const presetPresent = Boolean(presetId && present.has(presetId));
  const stagePresent = Boolean(stageId && present.has(stageWidgetId(stageId)));
  // O "Uso do sistema" é sempre em barras: o estilo só vale para cards personalizados.
  const showChartType = mode === "dynamic" && kind !== "stage";

  function pickKind(id: DynamicKind) {
    setKind(id);
    if (id === "users" && eventType === LOSS_REASONS_EVENT) setEventType("messages_in");
  }

  function reset() {
    setTitle("");
    setChartType(DEFAULT_CARD_CHART_TYPE);
  }

  function submit() {
    if (mode === "preset") {
      if (!presetId || present.has(presetId)) return;
      onAddPreset(presetId);
      reset();
      onOpenChange(false);
      return;
    }
    if (kind === "stage") {
      if (!stageId || present.has(stageWidgetId(stageId))) return;
      onAddStage(stageId);
      setStageId("");
      onOpenChange(false);
      return;
    }
    if (kind === "inboundOwners") {
      onCreate({
        id: crypto.randomUUID(),
        type: "inboundOwners",
        title: title.trim() || "Mensagens recebidas por consultor",
        chartType,
      });
      reset();
      onOpenChange(false);
      return;
    }
    if (kind === "inboundStage") {
      if (!stageId) return;
      const stage = stages.find((s) => s.id === stageId);
      onCreate({
        id: crypto.randomUUID(),
        type: "inboundStage",
        stageId,
        stageName: stage?.name,
        title: title.trim() || `Mensagens recebidas · ${stage?.name ?? "Fase"}`,
        chartType,
      });
      setStageId("");
      reset();
      onOpenChange(false);
      return;
    }
    if (kind === "tasks") {
      onCreate({
        id: crypto.randomUUID(),
        type: "tasks",
        taskGroup,
        title:
          title.trim() ||
          (taskGroup === "department" ? "Tarefas por departamento" : "Tarefas por usuário"),
        chartType,
      });
      reset();
      onOpenChange(false);
      return;
    }
    if (kind === "customField") {
      if (!fieldId) return;
      onCreate({
        id: crypto.randomUUID(),
        type: "customField",
        fieldId,
        fieldName: selectedField?.name,
        agg: canSum ? agg : "count",
        title: title.trim() || selectedField?.label || "Campo personalizado",
        chartType,
      });
    } else {
      const defaultTitle =
        kind === "users"
          ? `Por usuários · ${selectedEvent?.label ?? "Evento"}`
          : selectedEvent?.label || "Card de evento";
      onCreate({
        id: crypto.randomUUID(),
        type: "event",
        eventType,
        title: title.trim() || defaultTitle,
        chartType,
      });
    }
    reset();
    onOpenChange(false);
  }

  const canSubmit =
    mode === "preset"
      ? Boolean(presetId) && !presetPresent
      : kind === "stage"
        ? Boolean(stageId) && !stagePresent
        : kind === "inboundStage"
          ? Boolean(stageId)
          : kind === "customField"
            ? Boolean(fieldId)
            : true;

  const titlePlaceholder =
    kind === "customField"
      ? selectedField?.label
      : kind === "users"
        ? `Por usuários · ${selectedEvent?.label ?? ""}`
        : selectedEvent?.label;

  /** Campos do tipo escolhido no Dinâmico: os mesmos nas duas interfaces. */
  const kindFields = kind === "customField" ? (
            <>
              <span className={formLabelClass}>Campo do negócio</span>
              <SelectSwitch
                className={formControlClass}
                d4Label="Campo do negócio"
                d4ClassName="w-full"
                value={fieldId}
                onValueChange={setFieldId}
                options={[{ value: "", label: "Selecione" }, ...fields.map((f) => ({ value: f.id, label: f.label }))]}
              />
              {canSum ? (
                <>
                  <span className={`${formLabelClass} mt-4`}>Agregação</span>
                  <SelectSwitch
                    className={formControlClass}
                    d4Label="Agregação"
                    d4ClassName="w-full"
                    value={agg}
                    onValueChange={(v) => setAgg(v as "count" | "sum")}
                    options={[
                      { value: "count", label: "Contagem" },
                      { value: "sum", label: "Soma" },
                    ]}
                  />
                </>
              ) : null}
            </>
          ) : kind === "stage" || kind === "inboundStage" ? (
            <>
              <span className={formLabelClass}>Fase</span>
              {kind === "inboundStage" ? (
                <p className="mb-2 text-sm text-muted-foreground">
                  Deals abertos nesta fase com mensagem do cliente ainda sem resposta do consultor, da campanha ou da automação.
                </p>
              ) : null}
              <SelectSwitch
                className={formControlClass}
                d4Label="Etapa"
                d4ClassName="w-full"
                value={stageId}
                onValueChange={setStageId}
                options={[
                  { value: "", label: "Selecione" },
                  ...stages.map((s) => ({
                    value: s.id,
                    label: `${s.name}${kind === "stage" && present.has(stageWidgetId(s.id)) ? " (já no painel)" : ""}`,
                  })),
                ]}
              />
            </>
          ) : kind === "tasks" ? (
            <>
              <span className={formLabelClass}>Agrupar por</span>
              <p className="mb-2 text-sm text-muted-foreground">
                Tarefas em aberto no período, com o prazo de cada uma.
              </p>
              <div className={d4 ? "d4-seg d4-dz-addseg" : "flex gap-2"}>
                {(
                  [
                    ["user", "Usuário"],
                    ["department", "Departamento"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTaskGroup(id)}
                    aria-pressed={d4 ? taskGroup === id : undefined}
                    className={d4 ? "d4-seg-item" : pillClass(taskGroup === id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          ) : kind === "inboundOwners" ? (
            <p className="mb-2 text-sm text-muted-foreground">
              Leads deste funil com mensagem do cliente ainda sem resposta do consultor, da campanha ou da automação.
            </p>
          ) : (
            <>
              <span className={formLabelClass}>{kind === "users" ? "Métrica" : "Evento"}</span>
              {kind === "users" ? (
                <p className="mb-2 text-sm text-muted-foreground">
                  O gráfico é distribuído por usuário.
                </p>
              ) : null}
              <SelectSwitch
                className={formControlClass}
                d4Label="Tipo de evento"
                d4ClassName="w-full"
                value={eventType}
                onValueChange={setEventType}
                options={eventOptions
                  // Motivo de perda é por motivo, não por usuário.
                  .filter((o) => kind !== "users" || o.id !== LOSS_REASONS_EVENT)
                  .map((o) => ({ value: o.id, label: o.label }))}
              />
            </>          );

  if (d4) {
    // Protótipo d4-dash.js `openAdd()`: Prontos | Dinâmico numa faixa e os prontos em lista, com o que
    // já está no painel desligado. Tocar só escolhe; quem adiciona é o botão, como na clássica.
    const dynamic = mode === "dynamic" && !presetsOnly;
    return (
      <FormDialog
        open={open}
        onOpenChange={onOpenChange}
        title="Adicionar card"
        description={
          presetsOnly
            ? "Insira gráficos prontos no painel."
            : "Insira gráficos prontos ou crie indicadores dinâmicos por campo, fase ou usuários."
        }
        size="md"
      >
        {presetsOnly ? null : (
          <div className="d4-seg d4-dz-addseg" role="group" aria-label="Tipo de card">
            {MODE_OPTIONS.map(([id, label]) => (
              <button key={id} type="button" className="d4-seg-item" aria-pressed={mode === id} onClick={() => setMode(id)}>
                {label}
              </button>
            ))}
          </div>
        )}
        {!dynamic ? (
          <>
            <p className="d4-dz-cat-t" id="d4-dz-cat-t">
              Gráfico pronto
            </p>
            <ul className="d4-dz-cat" aria-labelledby="d4-dz-cat-t">
              {presets.map((item) => {
                const already = present.has(item.id);
                return (
                  <li key={item.id}>
                    <button type="button" className="d4-dz-cat-i" disabled={already} aria-pressed={already ? undefined : presetId === item.id} onClick={() => setPresetId(item.id)}>
                      <IconChartBar aria-hidden="true" />
                      <span>{item.label}</span>
                      {already ? (
                        <span>Já no painel</span>
                      ) : presetId === item.id ? (
                        <IconCheck aria-hidden="true" className="d4-dz-cat-plus" />
                      ) : (
                        <IconPlus aria-hidden="true" className="d4-dz-cat-plus" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <div className="d4-dz-dyn">
            <div>
              <span className={formLabelClass}>Tipo</span>
              <SelectSwitch
                className={formControlClass}
                d4Label="Tipo"
                d4ClassName="w-full"
                value={kind}
                onValueChange={(v) => pickKind(v as DynamicKind)}
                options={DYNAMIC_KINDS.map(([value, label]) => ({ value, label }))}
              />
            </div>
            <div>{kindFields}</div>
            {showChartType ? (
              <div>
                <span className={formLabelClass}>Estilo do gráfico</span>
                <ChartTypePicker value={chartType} onChange={setChartType} />
              </div>
            ) : null}
            {kind !== "stage" ? (
              <div>
                <span className={formLabelClass}>Título</span>
                <InputGlass
                  className={formControlClass}
                  aria-label="Título"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={titlePlaceholder}
                />
              </div>
            ) : null}
          </div>
        )}
        <button type="button" className="d4-btn d4-btn-primary d4-dz-dyn-go" disabled={!canSubmit} onClick={submit}>
          <IconPlus aria-hidden="true" />
          {dynamic ? "Adicionar card" : "Adicionar"}
        </button>
      </FormDialog>
    );
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Adicionar card"
      description="Insira gráficos prontos ou crie indicadores dinâmicos por campo, fase ou usuários."
      size="lg"
      icon={
        <FormDialogIcon>
          <LayoutDashboard className="size-4" />
        </FormDialogIcon>
      }
      footer={
        <>
          <ButtonGlass variant="glass" className={formDialogCancelClass} onClick={() => onOpenChange(false)}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass
            variant="primary"
            className={formDialogPrimaryClass}
            onClick={submit}
            disabled={!canSubmit}
          >
            Adicionar
          </ButtonGlass>
        </>
      }
    >
      {presetsOnly ? null : (
        <>
          <span className={formLabelClass}>Catálogo</span>
          <div className="mb-4 flex gap-2">
            {MODE_OPTIONS.map(([id, label]) => (
              <button key={id} type="button" onClick={() => setMode(id)} className={pillClass(mode === id)}>
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      {mode === "preset" || presetsOnly ? (
        <>
          <span className={formLabelClass}>Gráfico pronto</span>
          <div className="mb-4 grid gap-2">
            {presets.map((item) => {
              const already = present.has(item.id);
              const selected = presetId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPresetId(item.id)}
                  className={cn(
                    "flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm font-semibold",
                    selected
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-foreground",
                  )}
                >
                  <span>{item.label}</span>
                  {already ? (
                    <span className="text-[11px] font-semibold text-muted-foreground">Já no painel</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <span className={formLabelClass}>Tipo</span>
          <div className="mb-4 flex flex-wrap gap-2">
            {DYNAMIC_KINDS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => pickKind(id)}
                className={pillClass(kind === id)}
              >
                {label}
              </button>
            ))}
          </div>

          {kindFields}
        </>
      )}

      {showChartType ? (
        <>
          <span className={`${formLabelClass} mt-4`}>Estilo do gráfico</span>
          <ChartTypePicker
            value={chartType}
            onChange={setChartType}
            className="mb-4"
          />
        </>
      ) : null}

      {mode === "dynamic" && kind !== "stage" ? (
        <>
          <span className={`${formLabelClass} mt-4`}>Título</span>
          <InputGlass
            className={formControlClass}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={titlePlaceholder}
          />
        </>
      ) : null}

      {mode === "preset" && selectedPreset && presetPresent ? (
        <p className="text-sm text-muted-foreground">
          Esse gráfico já está no dashboard. Exclua o card para inseri-lo de novo com outro estilo.
        </p>
      ) : null}
    </FormDialog>
  );
}
