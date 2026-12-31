"use client";

/**
 * Passo "Template" da automação na nova interface (D4): só o desenho. A escolha usa a janela e a
 * lista de template do CRM; variáveis e prévia usam as peças de `d4-template`. Quem grava é o
 * `inline-editor.tsx`, com as mesmas funções da interface clássica.
 */
import { useMemo, useRef, useState, type ReactNode } from "react";
import { IconTemplate } from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4SelectTrigger } from "@/components/crm/d4/d4-select";
import { D4State } from "@/components/crm/d4/d4-state";
import { D4TemplatePreview, D4VarRow, D4VarText, operatorVariableName, type D4TemplateButton } from "@/components/crm/d4/d4-template";
import { D4TemplateOption, D4TemplateOptionList, templateMeta } from "@/components/crm/d4/d4-template-list";
import { D4PickSearch } from "@/components/crm/janelas-d4/pick-list";
import { FormDialog } from "@/components/ui/form-dialog";

import { getTemplateDetail, type Opt, type TemplateDetail } from "./editor-data";
import {
  renderTemplateButtonUrl,
  templateSlotId,
  templateUrlButtons,
  templateVariableLabel,
  templateVariablesOf,
  type TemplateVariableInput,
  type TemplateVariableSlot,
} from "./template-variables";

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const KIND_TYPE: Record<string, string> = { reply: "QUICK_REPLY", url: "URL", call: "PHONE_NUMBER", flow: "FLOW", copy: "COPY_CODE" };
const nameIn = (detail: TemplateDetail | undefined, component: "header" | "body") => (key: string) =>
  operatorVariableName(detail?.operatorVariables, component, key);
const textHeader = (detail: TemplateDetail) => !/^(IMAGE|VIDEO|DOCUMENT)$/i.test(detail.headerFormat ?? "") && detail.headerPreview.trim() !== "";

/** Campo que mostra o template escolhido e abre a janela de escolha. */
export function TemplateStepPickerD4({
  value,
  language,
  options,
  detailsMap,
  loading,
  onChange,
}: {
  value: string;
  language: string;
  options: Opt[];
  detailsMap: Map<string, TemplateDetail>;
  loading: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [choice, setChoice] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  // O passo grava só o nome: idiomas do mesmo template são a mesma escolha.
  const rows = useMemo(() => {
    const seen = new Set<string>();
    return options.filter((o) => !seen.has(o.value) && seen.add(o.value));
  }, [options]);
  const label = (v: string) => rows.find((o) => o.value === v)?.label ?? v;
  const detailOf = (v: string) => getTemplateDetail(detailsMap, v, language);
  const visible = rows.filter((o) => fold(`${o.label} ${o.value} ${detailOf(o.value)?.bodyPreview ?? ""}`).includes(fold(query.trim())));
  const current = choice ? detailOf(choice) : undefined;

  function show() {
    setQuery("");
    setChoice(value);
    setOpen(true);
  }
  function pick(next: string) {
    setOpen(false);
    if (next !== value) onChange(next);
  }

  return (
    <>
      <D4SelectTrigger
        ref={trigger}
        aria-haspopup="dialog"
        open={open}
        empty={!value}
        disabled={loading}
        className="!w-full"
        onClick={show}
        onArrow={show}
      >
        {value ? label(value) : loading ? "Carregando…" : "Selecione um template…"}
      </D4SelectTrigger>
      <FormDialog
        open={open}
        onOpenChange={(v) => {
          if (!v) setOpen(false);
        }}
        size="lg"
        // `nokey`: as teclas digitadas aqui não chegam ao desenho do fluxo.
        className="d4-jan-tpldlg nokey"
        title="Escolher template"
        description="Mensagens aprovadas pela Meta para os canais deste passo."
        footer={
          <>
            {value ? (
              <ButtonGlass
                type="button"
                variant="glass"
                className="d4-btn-p d4-jan-start"
                data-d4-role="cancel"
                onClick={() => {
                  setChoice("");
                  pick("");
                }}
              >
                Tirar template
              </ButtonGlass>
            ) : null}
            <ButtonGlass type="button" variant="glass" className="d4-btn-p" data-d4-role="cancel" onClick={() => setOpen(false)}>
              Cancelar
            </ButtonGlass>
            <ButtonGlass type="button" variant="primary" className="d4-btn-p d4-jan-go" disabled={!choice} onClick={() => pick(choice)}>
              Usar template
            </ButtonGlass>
          </>
        }
      >
        {open ? (
          <div className="d4-jan-2col">
            <div className="d4-jan-stack">
              <D4PickSearch value={query} onChange={setQuery} placeholder="Buscar por nome ou texto" label="Buscar template" autoFocus />
              {visible.length === 0 ? (
                <D4State
                  kind="empty"
                  icon={IconTemplate}
                  headingLevel={3}
                  title={rows.length === 0 ? "Nenhum template aprovado" : "Nenhum template encontrado"}
                  text={rows.length === 0 ? "Os canais deste passo ainda não têm template aprovado em comum." : "Tente outro nome ou parte do texto."}
                />
              ) : (
                <D4TemplateOptionList label="Templates">
                  {visible.map((o) => {
                    const d = detailOf(o.value);
                    return (
                      <D4TemplateOption
                        key={o.value}
                        name={o.label}
                        meta={templateMeta(d?.category, d?.language)}
                        body={d?.bodyPreview}
                        nameOf={nameIn(d, "body")}
                        approved
                        selected={choice === o.value}
                        onSelect={() => setChoice(o.value)}
                      />
                    );
                  })}
                </D4TemplateOptionList>
              )}
            </div>
            <div className="d4-jan-preview" data-empty={!current} aria-live="polite">
              {current ? (
                <>
                  <p className="d4-jan-label">Prévia</p>
                  <D4TemplatePreview
                    compact
                    name={label(choice)}
                    media={current.headerFormat}
                    header={textHeader(current) ? <D4VarText format text={current.headerPreview} nameOf={nameIn(current, "header")} /> : null}
                    body={current.bodyPreview ? <D4VarText format text={current.bodyPreview} nameOf={nameIn(current, "body")} /> : null}
                    placeholder="Este modelo não tem texto."
                    footer={current.footerPreview}
                    buttons={current.buttons.map((b) => ({ text: b.title, type: KIND_TYPE[b.kind] }))}
                  />
                </>
              ) : (
                <D4State icon={IconTemplate} headingLevel={3} title="Escolha um template" text="A prévia aparece aqui." />
              )}
            </div>
          </div>
        ) : null}
      </FormDialog>
    </>
  );
}

/** Linhas de variável do passo; `field` é o campo com o atalho "{" do editor. */
export function TemplateStepVarsD4({
  slots,
  detail,
  field,
}: {
  slots: TemplateVariableSlot[];
  detail: TemplateDetail;
  field: (slot: TemplateVariableSlot, label: string) => ReactNode;
}) {
  return (
    <div className="d4-tpl-vars">
      {slots.map((slot) => {
        const button = slot.component === "button";
        const name = button ? "Botão" : (nameIn(detail, slot.component === "header" ? "header" : "body")(slot.key) ?? (slot.component === "header" ? "Cabeçalho" : null));
        const label = templateVariableLabel(slot);
        return (
          <D4VarRow key={templateSlotId(slot)} code={`{{${slot.key}}}`} name={name} hint={button ? label : undefined}>
            {field(slot, button || !name || name === "Cabeçalho" ? label : `${label} · ${name}`)}
          </D4VarRow>
        );
      })}
    </div>
  );
}

/** Prévia do passo. Respostas rápidas do template ficam no card, como saídas, e não se repetem aqui. */
export function TemplateStepPreviewD4({
  name,
  detail,
  vars,
  renderValue,
}: {
  name: string;
  detail: TemplateDetail;
  vars: TemplateVariableInput[];
  /** Valor preenchido; campo do CRM (`{{contact.name}}`) vira etiqueta. */
  renderValue: (value: string) => ReactNode;
}) {
  const part = (component: "header" | "body", text: string) => {
    const values = templateVariablesOf(vars, component);
    return (
      <D4VarText
        format
        text={text}
        nameOf={nameIn(detail, component)}
        valueFor={(key) => {
          const v = values.find((x) => x.key === key)?.value?.trim();
          return v ? renderValue(v) : null;
        }}
      />
    );
  };
  const buttons: D4TemplateButton[] = templateUrlButtons(detail.buttonDefs).map((b) => ({
    type: "URL",
    text: b.text || `Botão ${b.index + 1}`,
    url: renderTemplateButtonUrl(b, vars),
  }));
  return (
    <div className="nodrag nowheel">
      <D4TemplatePreview
        label="Pré-visualização do template"
        name={name}
        media={detail.headerFormat}
        header={textHeader(detail) ? part("header", detail.headerPreview) : null}
        body={part("body", detail.bodyPreview)}
        footer={detail.footerPreview}
        buttons={buttons}
      />
    </div>
  );
}
