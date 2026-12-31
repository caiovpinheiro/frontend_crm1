"use client";

import * as React from "react";
import {
  IconArrowRight,
  IconArrowsShuffle,
  IconExternalLink,
  IconListCheck,
  IconPlus,
  IconRoute,
  IconSend,
  IconSparkles,
  IconTag,
  IconTrash,
  IconWebhook,
  type Icon,
} from "@tabler/icons-react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Checkbox, D4Input, D4Select, D4Switch } from "@/components/crm/d4";
import { pendingTitle } from "@/components/crm/d4/d4-config-j2";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4SeeInNav } from "@/components/crm/d4/d4-see-in";
import { useAutomations } from "@/features/automations-v2/hooks";
import { useChannelOptions, useFieldOptions, useTagOptions } from "@/components/automations/editor-data";
import { newDefaultCondition, sanitizeConditions, type TriggerCondition } from "./trigger-conditions";
import type { AddAutomationDrawerProps } from "./add-automation-drawer";

/**
 * Janela do gatilho da etapa na nova interface (protótipo d4-dp.js: "Novo gatilho em…" → "Configurar
 * gatilho" / "Editar gatilho"). Mesmos dados da janela clássica: automação, evento, etapa de destino,
 * condições (Tag/Campo/Canal/site) e "aplicar aos que já estão". O que o protótipo tem e a API não
 * guarda aparece desligado com "Dado pendente".
 */

type ActionKey = "flow" | "msg" | "ai" | "task" | "owner" | "tag" | "move" | "hook";
type Tone = "accent" | "info" | "success" | "warning" | "neutral";
/** Cores do protótipo (`data-tone` de .dp-tri): accent (IA) usa a cor base azul da peça. */
const ACTIONS: { k: ActionKey; label: string; desc: string; icon: Icon; tone: Tone }[] = [
  { k: "flow", label: "Iniciar automação", desc: "Roda um fluxo de Automações", icon: IconRoute, tone: "info" },
  { k: "msg", label: "Enviar mensagem", desc: "WhatsApp, Instagram ou e-mail", icon: IconSend, tone: "success" },
  { k: "ai", label: "Chamar agente de IA", desc: "O agente conversa e qualifica", icon: IconSparkles, tone: "accent" },
  { k: "task", label: "Criar tarefa", desc: "Para o responsável do negócio", icon: IconListCheck, tone: "warning" },
  { k: "owner", label: "Distribuir responsável", desc: "Roleta ou pessoa fixa", icon: IconArrowsShuffle, tone: "info" },
  { k: "tag", label: "Adicionar tag", desc: "Marca o negócio e o contato", icon: IconTag, tone: "neutral" },
  { k: "move", label: "Mover para etapa", desc: "Avança ou devolve o negócio", icon: IconArrowRight, tone: "neutral" },
  { k: "hook", label: "Enviar webhook", desc: "Avisa outro sistema (ERP, BI)", icon: IconWebhook, tone: "neutral" },
];

/** Texto do gatilho no cartão da coluna, igual ao da janela (o CRM guarda o rótulo antigo). */
const CARD_TEXT: Record<string, string> = {
  "Quando criado nesta etapa": "Ao ser criado nesta etapa",
  "Quando movido para esta etapa": "Ao ser movido para uma etapa",
  "Quando movido para etapa": "Ao ser movido para uma etapa",
  "Quando entra nesta etapa": "Ao entrar na etapa",
  "Quando sair desta etapa": "Ao sair desta etapa",
  "Quando negócio for criado": "Ao criar um negócio",
  "Quando mensagem for recebida": "Ao receber mensagem do contato",
  "Quando negócio for ganho": "Ao ganhar o negócio",
  "Quando negócio for perdido": "Ao perder o negócio",
};
export function d4TriggerText(crmLabel: string): string {
  return CARD_TEXT[crmLabel] ?? crmLabel;
}
const ACTION_ELSEWHERE = "O gatilho da etapa inicia uma automação; esta ação fica dentro do fluxo. Veja em Automações";

/** Eventos que a API aceita no gatilho da etapa (mesmos valores da janela clássica). */
const EVENTS = [
  { value: "STAGE_ENTERED", label: "Ao ser criado nesta etapa" },
  { value: "STAGE_MOVED_IN", label: "Ao ser movido para uma etapa" },
  { value: "STAGE_EXITED", label: "Ao sair desta etapa" },
  { value: "DEAL_CREATED", label: "Ao criar um negócio" },
  { value: "MESSAGE_RECEIVED", label: "Ao receber mensagem do contato" },
  { value: "DEAL_WON", label: "Ao ganhar o negócio" },
  { value: "DEAL_LOST", label: "Ao perder o negócio" },
];
const WHEN = [
  { k: "now", label: "Imediatamente" },
  { k: "delay", label: "Depois de um tempo" },
  { k: "hours", label: "No próximo horário de atendimento" },
];
const DELAY_ELSEWHERE = "O gatilho roda na hora; a espera é um passo do fluxo. Veja em Automações";
const HOURS_PENDING = pendingTitle("o gatilho roda na hora e ainda não sabe esperar o próximo horário de atendimento");
const ON_ELSEWHERE = "Para pausar, desligue a automação. Veja em Automações";
const APPLY_PENDING = pendingTitle("a página ainda não aplica o gatilho a quem já está na etapa");

const COND_TYPES = [
  { value: "tag", label: "Tag" },
  { value: "field", label: "Campo" },
  { value: "channel", label: "Canal" },
  { value: "site_context", label: "Contexto do site" },
  { value: "site_event", label: "Evento do site" },
];
const SITE_CONTEXT_OPS = [
  { value: "exists", label: "existe" },
  { value: "not_exists", label: "não existe" },
  { value: "eq", label: "igual a" },
  { value: "includes", label: "contém" },
];
const SITE_EVENT_OPS = [
  { value: "occurred", label: "ocorreu nos últimos" },
  { value: "not_occurred", label: "não ocorreu nos últimos" },
];

export function AddTriggerDialogD4(props: AddAutomationDrawerProps & { onRemove?: () => void }) {
  const editing = Boolean(props.initialAutomationId);
  // Remonta a cada abertura: o estado começa do que veio, sem efeito para re-hidratar.
  return props.open ? <TriggerForm key={`${props.initialAutomationId ?? "novo"}-${props.currentStageId ?? ""}`} {...props} editing={editing} /> : null;
}

function TriggerForm({
  stageName,
  stages = [],
  currentStageId,
  initialAutomationId,
  pickerAutomationId,
  pipelineName,
  initialTrigger,
  initialTargetStageId,
  initialConditions,
  onClose,
  onConfirm,
  onRemove,
  editing,
}: AddAutomationDrawerProps & { onRemove?: () => void; editing: boolean }) {
  const [step, setStep] = React.useState<"pick" | "cfg">(editing ? "cfg" : "pick");
  const [trigger, setTrigger] = React.useState(initialTrigger ?? "STAGE_ENTERED");
  const [automationId, setAutomationId] = React.useState<string | null>(pickerAutomationId ?? initialAutomationId ?? null);
  const [targetStageId, setTargetStageId] = React.useState<string | null>(initialTargetStageId ?? currentStageId ?? null);
  const [conditions, setConditions] = React.useState<TriggerCondition[]>(initialConditions ?? []);
  const [scope, setScope] = React.useState<"all" | "cond">((initialConditions?.length ?? 0) > 0 ? "cond" : "all");
  const [tried, setTried] = React.useState(false);
  const autos = useAutomations({ perPage: 100 });
  const needsTarget = trigger === "STAGE_MOVED_IN";
  const missingAuto = !automationId;
  const missingTarget = needsTarget && !targetStageId;

  const submit = () => {
    setTried(true);
    if (missingAuto || missingTarget) return;
    onConfirm({
      automationId: automationId!,
      trigger,
      applyToExisting: false,
      conditions: scope === "cond" ? sanitizeConditions(conditions) : [],
      ...(needsTarget && targetStageId ? { targetStageId } : {}),
    });
  };

  if (step === "pick") {
    return (
      <FormDialog
        open
        onOpenChange={(n) => !n && onClose()}
        size="md"
        title={`Novo gatilho em ${stageName}`}
        description="Escolha o que deve acontecer. Depois você define quando."
        footer={
          <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} onClick={onClose}>
            Cancelar
          </ButtonGlass>
        }
      >
        <div className="d4-j2-dpform">
        <ul className="d4-j2-dpcat" role="list">
          {ACTIONS.map((a) => {
            const off = a.k !== "flow";
            return (
              <li key={a.k}>
                <button
                  type="button"
                  className="d4-j2-dpcati"
                  aria-disabled={off ? "true" : undefined}
                  title={off ? ACTION_ELSEWHERE : undefined}
                  autoFocus={!off}
                  onClick={(e) => {
                    if (off) return e.preventDefault();
                    setStep("cfg");
                  }}
                >
                  <span className="d4-j2-tri" data-size="lg" data-tone={a.tone} aria-hidden>
                    <a.icon />
                  </span>
                  <span>
                    <strong>{a.label}</strong>
                    <span className="d4-meta">{a.desc}</span>
                    {off ? <span className="d4-sr"> (fica dentro do fluxo, em Automações)</span> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="d4-meta">
          As outras ações ficam dentro do fluxo. <D4SeeInNav to="automations" newTab />
        </p>
        </div>
      </FormDialog>
    );
  }

  const autoOptions = (autos.data?.items ?? [])
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    .map((a) => ({ value: a.id, label: a.name, searchText: a.name }));

  return (
    <FormDialog
      open
      onOpenChange={(n) => !n && onClose()}
      size="md"
      title={editing ? "Editar gatilho" : "Configurar gatilho"}
      description={editing ? `${EVENTS.find((e) => e.value === trigger)?.label ?? ""} · em ${stageName}` : "Defina quando o gatilho dispara e para quem."}
      footer={
        <div className="d4-j2-dpfoot">
          {editing && onRemove ? (
            <button type="button" className="d4-btn d4-j2-dpdel" onClick={onRemove}>
              <IconTrash aria-hidden />
              Excluir
            </button>
          ) : null}
          <span className="d4-j2-spacer" />
          <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} onClick={onClose}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass variant="primary" type="button" className={formDialogPrimaryClass} onClick={submit}>
            {editing ? "Salvar" : "Criar gatilho"}
          </ButtonGlass>
        </div>
      }
    >
      <div className="d4-j2-dpform">
        <div className="d4-j2-dpsum">
          <span className="d4-j2-tri" data-size="lg" data-tone="info" aria-hidden>
            <IconRoute />
          </span>
          <span>
            <strong>Iniciar automação</strong>
            <span className="d4-meta">
              em {stageName}
              {pipelineName ? ` · ${pipelineName}` : ""}
            </span>
          </span>
          {!editing ? (
            <button type="button" className="d4-btn d4-j2-dprepick" onClick={() => setStep("pick")}>
              Trocar ação
            </button>
          ) : null}
        </div>

        <fieldset className="d4-j2-dpfs">
          <legend className="d4-fld-label">Quando dispara</legend>
          <D4Select aria-label="Evento" value={trigger} onValueChange={setTrigger} options={EVENTS} />
          {needsTarget ? (
            <div className="d4-j2-dprow">
              <span className="d4-meta" id="d4-dp-target-l">Para qual etapa</span>
              <D4Select
                aria-label="Para qual etapa"
                aria-invalid={tried && missingTarget ? true : undefined}
                value={targetStageId}
                onValueChange={setTargetStageId}
                options={stages.map((s) => ({ value: s.id, label: s.name }))}
                placeholder="Escolher etapa"
              />
            </div>
          ) : null}
        </fieldset>

        <fieldset className="d4-j2-dpfs">
          <legend className="d4-fld-label">Quando roda</legend>
          <div className="d4-j2-dprads" role="radiogroup" aria-label="Quando roda">
            {WHEN.map((w) => (
              <label key={w.k} className="d4-j2-dprad" title={w.k === "now" ? undefined : w.k === "delay" ? DELAY_ELSEWHERE : HOURS_PENDING} data-disabled={w.k === "now" ? undefined : "true"}>
                <input type="radio" name="d4-dp-when" value={w.k} checked={w.k === "now"} disabled={w.k !== "now"} readOnly />
                <span>{w.label}</span>
              </label>
            ))}
          </div>
          <p className="d4-meta">
            “Depois de um tempo” é um passo do fluxo. <D4SeeInNav to="automations" newTab />
          </p>
        </fieldset>

        <fieldset className="d4-j2-dpfs">
          <legend className="d4-fld-label">Para quais negócios</legend>
          <D4Select
            aria-label="Para quais negócios"
            value={scope}
            onValueChange={(v) => {
              setScope(v === "cond" ? "cond" : "all");
              if (v === "cond" && conditions.length === 0) setConditions([newDefaultCondition()]);
            }}
            options={[
              { value: "all", label: "Todos os negócios da etapa" },
              { value: "cond", label: "Só os que atendem às condições" },
            ]}
          />
          {scope === "cond" ? <ConditionsD4 conditions={conditions} onChange={setConditions} /> : null}
        </fieldset>

        <fieldset className="d4-j2-dpfs">
          <legend className="d4-fld-label">Automação</legend>
          <div className="d4-j2-dprow">
            <D4Select
              className="d4-j2-dpgrow"
              aria-label="Automação"
              aria-invalid={tried && missingAuto ? true : undefined}
              aria-describedby={tried && missingAuto ? "d4-dp-err" : undefined}
              value={automationId}
              onValueChange={setAutomationId}
              options={autoOptions}
              searchable
              searchPlaceholder="Buscar automação"
              loading={autos.isLoading}
              placeholder="Escolher automação"
              emptyText="Nenhuma automação ainda"
            />
            <a className="d4-btn" href="/automations/new" target="_blank" rel="noopener noreferrer">
              <IconPlus aria-hidden />
              Criar nova
              <IconExternalLink aria-hidden />
            </a>
          </div>
          {tried && (missingAuto || missingTarget) ? (
            <p className="d4-fld-err" id="d4-dp-err" role="alert">
              {missingAuto ? "Escolha a automação." : "Escolha a etapa de destino."}
            </p>
          ) : null}
        </fieldset>

        {/* Dado pendente na D4: a página ignora esse valor hoje (a clássica segue igual). */}
        <D4Checkbox
          checked={false}
          disabled
          title={APPLY_PENDING}
          onChange={() => {}}
          label={<>Aplicar aos negócios que já estão nesta etapa <D4PendingBadge title={APPLY_PENDING} className="d4-o2-pend" /></>}
        />

        {editing ? (
          <div className="d4-j2-dponrow" title={ON_ELSEWHERE}>
            <span id="d4-dp-on-l">
              <strong>Gatilho ligado</strong>
              <span className="d4-meta">
                Para pausar, desligue a automação. <D4SeeInNav to="automations" newTab />
              </span>
            </span>
            <D4Switch checked onCheckedChange={() => {}} disabled aria-labelledby="d4-dp-on-l" title={ON_ELSEWHERE} />
          </div>
        ) : null}
      </div>
    </FormDialog>
  );
}

function ConditionsD4({ conditions, onChange }: { conditions: TriggerCondition[]; onChange: (next: TriggerCondition[]) => void }) {
  const { options: tagOptions } = useTagOptions();
  const { options: channelOptions } = useChannelOptions();
  const { options: contactFields } = useFieldOptions("contact");
  const { options: dealFields } = useFieldOptions("deal");
  const fieldOptions = React.useMemo(
    () => [
      ...contactFields.map((o) => ({ value: `contact:${o.value}`, label: o.label, description: `Contato${o.group ? ` · ${o.group}` : ""}` })),
      ...dealFields.map((o) => ({ value: `deal:${o.value}`, label: o.label, description: `Negócio${o.group ? ` · ${o.group}` : ""}` })),
    ],
    [contactFields, dealFields],
  );
  const update = (i: number, next: TriggerCondition) => onChange(conditions.map((c, j) => (j === i ? next : c)));
  const changeType = (i: number, type: string) => {
    if (type === "tag") update(i, { type: "tag", tagName: "" });
    else if (type === "field") update(i, { type: "field", entity: "contact", fieldId: "", value: "" });
    else if (type === "channel") update(i, { type: "channel", channelId: "" });
    else if (type === "site_context") update(i, { type: "site_context", key: "", op: "exists", value: "" });
    else if (type === "site_event") update(i, { type: "site_event", name: "", minutes: 60, op: "occurred" });
  };
  return (
    <div className="d4-j2-dpconds">
      <ul className="d4-j2-dpcondl" aria-label="Condições">
        {conditions.map((c, i) => (
          <li key={i} className="d4-j2-dpcond">
            <D4Select className="d4-j2-dpctype" aria-label={`Tipo da condição ${i + 1}`} value={c.type} onValueChange={(t) => changeType(i, t)} options={COND_TYPES} />
            <div className="d4-j2-dpcval">
              {c.type === "tag" ? (
                <D4Select aria-label="Tag" value={c.tagName || null} onValueChange={(v) => update(i, { type: "tag", tagName: v })} options={tagOptions.map((o) => ({ value: o.value, label: o.label }))} placeholder="Escolher tag" searchable />
              ) : null}
              {c.type === "channel" ? (
                <D4Select
                  aria-label="Canal"
                  value={c.channelId || null}
                  onValueChange={(v) => update(i, { type: "channel", channelId: v, channelName: channelOptions.find((o) => o.value === v)?.label })}
                  options={channelOptions.map((o) => ({ value: o.value, label: o.label }))}
                  placeholder="Escolher canal"
                />
              ) : null}
              {c.type === "field" ? (
                <>
                  <D4Select
                    aria-label="Campo"
                    value={c.fieldId ? `${c.entity}:${c.fieldId}` : null}
                    onValueChange={(v) => {
                      const [entity, ...rest] = v.split(":");
                      update(i, { type: "field", entity: entity === "deal" ? "deal" : "contact", fieldId: rest.join(":"), fieldLabel: fieldOptions.find((o) => o.value === v)?.label, value: c.value });
                    }}
                    options={fieldOptions}
                    placeholder="Escolher campo"
                    searchable
                  />
                  <D4Input aria-label="Valor esperado" value={c.value} placeholder="Valor esperado" onChange={(e) => update(i, { ...c, value: e.target.value })} />
                </>
              ) : null}
              {c.type === "site_context" ? (
                <>
                  <D4Input aria-label="Chave do contexto do site" value={c.key} maxLength={64} placeholder="Chave enviada pelo site" onChange={(e) => update(i, { ...c, key: e.target.value.trim() })} />
                  <D4Select aria-label="Comparação" value={c.op} onValueChange={(v) => update(i, { ...c, op: v as typeof c.op })} options={SITE_CONTEXT_OPS} />
                  {c.op !== "exists" && c.op !== "not_exists" ? (
                    <D4Input aria-label="Valor esperado" value={c.value} placeholder="Valor esperado" onChange={(e) => update(i, { ...c, value: e.target.value })} />
                  ) : null}
                </>
              ) : null}
              {c.type === "site_event" ? (
                <>
                  <D4Input aria-label="Nome do evento do site" value={c.name} maxLength={64} placeholder="Nome do evento enviado pelo site" onChange={(e) => update(i, { ...c, name: e.target.value.trim() })} />
                  <div className="d4-j2-dprow">
                    <D4Select className="d4-j2-dpgrow" aria-label="Quando" value={c.op} onValueChange={(v) => update(i, { ...c, op: v === "not_occurred" ? "not_occurred" : "occurred" })} options={SITE_EVENT_OPS} />
                    <D4Input
                      className="d4-j2-dpnum"
                      type="number"
                      min={1}
                      step={1}
                      inputMode="numeric"
                      aria-label="Minutos"
                      value={String(c.minutes)}
                      onChange={(e) => update(i, { ...c, minutes: Math.max(1, Math.floor(Number(e.target.value) || 0)) })}
                    />
                    <span className="d4-meta">min</span>
                  </div>
                </>
              ) : null}
            </div>
            <D4Tip>
              <button type="button" className="d4-btn" data-variant="icon" aria-label={`Remover condição ${i + 1}`} title="Remover condição" onClick={() => onChange(conditions.filter((_, j) => j !== i))}>
                <IconTrash aria-hidden />
              </button>
            </D4Tip>
          </li>
        ))}
      </ul>
      <button type="button" className="d4-btn d4-j2-dpaddc" onClick={() => onChange([...conditions, newDefaultCondition()])}>
        <IconPlus aria-hidden />
        Adicionar condição
      </button>
      {conditions.length > 1 ? <p className="d4-meta">O gatilho só roda quando todas as condições forem atendidas.</p> : null}
    </div>
  );
}
