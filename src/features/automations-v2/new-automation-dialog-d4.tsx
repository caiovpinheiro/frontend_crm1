"use client";

/**
 * "Nova automação" na nova interface (D4). Os mesmos 3 passos e campos da
 * janela clássica (`new-automation-modal.tsx`, que guarda o estado e cria).
 */
import * as React from "react";
import { IconCheck } from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDialogFirstFocus } from "@/hooks/use-dialog-first-focus";
import { AUTOMATION_TRIGGER_TYPES, triggerTypeLabel } from "@/lib/automation-workflow";

export interface NewAutomationDialogD4Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  steps: readonly { id: number; label: string }[];
  step: number;
  onBack: () => void;
  onNext: () => void;
  name: string;
  onNameChange: (v: string) => void;
  description: string;
  onDescriptionChange: (v: string) => void;
  triggerType: string;
  onTriggerTypeChange: (v: string) => void;
  allowManualRun: boolean;
  onAllowManualRunChange: (v: boolean) => void;
  keepRunningOnAgentReply: boolean;
  onKeepRunningOnAgentReplyChange: (v: boolean) => void;
  pending: boolean;
  onCreate: () => void;
}

export function NewAutomationDialogD4(props: NewAutomationDialogD4Props) {
  const { open, step, steps, name, triggerType } = props;
  const last = step === steps.length;

  // Ao abrir e a cada passo, o foco vai para o primeiro campo (o <dialog> põe no botão de fechar).
  const bodyRef = React.useRef<HTMLFormElement>(null);
  useDialogFirstFocus(open, bodyRef, '[data-first], [tabindex="0"]', step);

  return (
    <FormDialog
      open={open}
      onOpenChange={props.onOpenChange}
      busy={props.pending}
      title="Nova automação"
      description={`Passo ${step} de ${steps.length} · ${steps[step - 1]?.label ?? ""}`}
      className="d4-ag-dlg max-w-[560px]"
      footer={
        <>
          <ButtonGlass
            type="button"
            variant="glass"
            className={formDialogCancelClass}
            disabled={props.pending}
            onClick={() => (step === 1 ? props.onOpenChange(false) : props.onBack())}
          >
            {step === 1 ? "Cancelar" : "Voltar"}
          </ButtonGlass>
          <ButtonGlass
            type="submit"
            form="new-automation-form"
            variant="primary"
            className={formDialogPrimaryClass}
            disabled={props.pending || !name.trim()}
          >
            {!last ? "Próximo" : props.pending ? "Criando…" : "Criar e abrir o fluxo"}
          </ButtonGlass>
        </>
      }
    >
      <form
        ref={bodyRef}
        id="new-automation-form"
        className="d4-ag-new"
        onSubmit={(e) => {
          e.preventDefault();
          if (last) props.onCreate();
          else props.onNext();
        }}
      >
        <ol className="d4-au-steps" aria-label="Passos">
          {steps.map((s) => (
            <li key={s.id} data-done={step > s.id ? "" : undefined} aria-current={step === s.id ? "step" : undefined}>
              <span className="d4-au-step-n" aria-hidden>
                {step > s.id ? <IconCheck /> : s.id}
              </span>
              <span>
                {s.label}
                {step > s.id ? <span className="d4-sr"> (concluído)</span> : null}
              </span>
            </li>
          ))}
        </ol>

        {step === 1 ? (
          <>
            <div className="d4-ag-field">
              <Label htmlFor="new-automation-name">Nome</Label>
              <Input
                data-first=""
                id="new-automation-name"
                value={name}
                onChange={(e) => props.onNameChange(e.target.value)}
                placeholder="Ex.: Boas-vindas no WhatsApp"
                autoComplete="off"
                required
              />
            </div>
            <div className="d4-ag-field">
              <Label htmlFor="new-automation-description">Descrição</Label>
              <Textarea
                id="new-automation-description"
                value={props.description}
                onChange={(e) => props.onDescriptionChange(e.target.value)}
                placeholder="O que esta automação faz?"
                rows={3}
              />
            </div>
          </>
        ) : null}

        {step === 2 ? <TriggerOptions value={triggerType} onChange={props.onTriggerTypeChange} /> : null}

        {step === 3 ? (
          <>
            <OptionSwitch
              first
              title="Habilitar para o agente enviar"
              text="Deixa esta automação disponível para o agente disparar manualmente pela conversa (menu “+” do composer), além do gatilho automático."
              checked={props.allowManualRun}
              onChange={props.onAllowManualRunChange}
            />
            <OptionSwitch
              title="Continuar mesmo se o consultor responder"
              text="Mensagem do atendente na conversa não encerra esta automação: ela segue do passo onde parou (ex.: esperando o formulário)."
              checked={props.keepRunningOnAgentReply}
              onChange={props.onKeepRunningOnAgentReplyChange}
            />
            <section className="d4-au-sum" aria-labelledby="new-automation-summary">
              <h3 id="new-automation-summary" className="d4-flabel">
                Resumo
              </h3>
              <dl>
                <div>
                  <dt>Nome</dt>
                  <dd>{name.trim() || "—"}</dd>
                </div>
                <div>
                  <dt>Descrição</dt>
                  <dd>{props.description.trim() || "—"}</dd>
                </div>
                <div>
                  <dt>Gatilho</dt>
                  <dd>{triggerTypeLabel(triggerType)}</dd>
                </div>
                <div>
                  <dt>Disparo manual pelo agente</dt>
                  <dd>{props.allowManualRun ? "Habilitado" : "Desabilitado"}</dd>
                </div>
                <div>
                  <dt>Continua se o consultor responder</dt>
                  <dd>{props.keepRunningOnAgentReply ? "Sim" : "Não"}</dd>
                </div>
              </dl>
            </section>
          </>
        ) : null}
      </form>
    </FormDialog>
  );
}

/** Grupo de opções: uma só parada no Tab; as setas escolhem a próxima. */
function TriggerOptions({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const move = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!move) return;
    e.preventDefault();
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = (at + move + items.length) % items.length;
    items[next]?.focus();
    onChange(AUTOMATION_TRIGGER_TYPES[next]!);
  }
  return (
    <div className="d4-ag-field">
      <span id="new-automation-trigger" className="d4-flabel">
        Quando esta automação começa?
      </span>
      <div className="d4-ag-presets" role="radiogroup" aria-labelledby="new-automation-trigger" onKeyDown={onKeyDown}>
        {AUTOMATION_TRIGGER_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            className="d4-ag-preset d4-au-opt"
            aria-checked={value === t}
            tabIndex={value === t ? 0 : -1}
            onClick={() => onChange(t)}
          >
            <span className="d4-ag-preset-t">{triggerTypeLabel(t)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function OptionSwitch({
  title,
  text,
  checked,
  onChange,
  first,
}: {
  title: string;
  text: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  first?: boolean;
}) {
  const id = React.useId();
  return (
    <div className="d4-au-sw">
      <label htmlFor={id}>
        <span className="d4-ag-preset-t">{title}</span>
        <span id={`${id}-text`} className="d4-meta">
          {text}
        </span>
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        className="d4-sw"
        data-size="lg"
        data-first={first ? "" : undefined}
        aria-checked={checked}
        aria-label={title}
        aria-describedby={`${id}-text`}
        onClick={() => onChange(!checked)}
      />
    </div>
  );
}
