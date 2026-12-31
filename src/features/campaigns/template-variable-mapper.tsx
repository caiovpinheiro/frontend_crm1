"use client";

/**
 * Bloco do passo 3 do disparador: só aparece quando o template escolhido
 * tem header IMAGE/VIDEO/DOCUMENT ou placeholders `{{1}}` no corpo/cabeçalho
 * TEXT. Cada slot mapeia para um custom field do negócio (ou campo nativo).
 */

import { useEffect, useId, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { DropdownGlass } from "@/components/crm/dropdown-glass";
import { formLabelClass } from "@/components/ui/form-dialog";
import { apiUrl } from "@/lib/api";
import {
  applyOperatorVariableDefaults,
  buildTemplateComponents,
  countMissingTemplateVariables,
  renderTemplateButtonUrl,
  setTemplateVariableValue,
  templateSlotId,
  templateVariableLabel,
  templateVariableSlots,
  templateVariableValue,
  templateVariablesFromConfig,
  type TemplateVariableInput,
} from "@/components/automations/template-variables";
import type { OperatorVariableMeta } from "@/lib/meta-whatsapp/operator-template-variables";
import type {
  CampaignTemplateComponentsPayload,
  TemplateRow,
} from "@/features/campaigns/types";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4VarRow, operatorVariableName } from "@/components/crm/d4/d4-template";
import { SelectSwitch } from "@/components/crm/d4/d4-select-switch";

type CustomFieldRow = { name: string; label?: string | null };

type FieldOption = { value: string; label: string };

const HEADER_MEDIA = new Set(["IMAGE", "VIDEO", "DOCUMENT"]);

function isHeaderMedia(format: string | null | undefined): boolean {
  return HEADER_MEDIA.has(String(format ?? "").toUpperCase());
}

async function fetchDealCustomFields(): Promise<CustomFieldRow[]> {
  const res = await fetch(apiUrl("/api/custom-fields?entity=deal"));
  if (!res.ok) return [];
  const data = await res.json().catch(() => []);
  return Array.isArray(data) ? data : [];
}

function buildFieldOptions(fields: CustomFieldRow[]): FieldOption[] {
  const natives: FieldOption[] = [
    { value: "{{contact.name}}", label: "Nome do contato" },
    {
      value: "{{contact.name|first_name}}",
      label: "Primeiro nome do contato",
    },
    { value: "{{deal.title}}", label: "Título do negócio" },
  ];
  const cfs = fields.map((f) => ({
    value: `{{dealCustomFields.${f.name}}}`,
    label: `Negócio: ${f.label || f.name}`,
  }));
  return [...natives, ...cfs];
}

export function templateNeedsVariableMapping(tpl: TemplateRow | null | undefined): boolean {
  if (!tpl) return false;
  if (isHeaderMedia(tpl.headerFormat)) return true;
  const slots = templateVariableSlots(tpl.bodyPreview, tpl.headerPreview, tpl.buttons);
  return slots.length > 0;
}

/** Campos do CRM oferecidos para as variáveis (mesma consulta no mapeador e na prévia). */
export function useCampaignFieldOptions(enabled: boolean) {
  const fieldsQuery = useQuery({
    queryKey: ["campaign-deal-custom-fields"],
    queryFn: fetchDealCustomFields,
    enabled,
    staleTime: 2 * 60_000,
  });
  const fieldOptions = useMemo(
    () => buildFieldOptions(fieldsQuery.data ?? []),
    [fieldsQuery.data],
  );
  return { fieldsQuery, fieldOptions };
}

export function CampaignTemplateVariableMapper({
  template,
  onChange,
  variant,
  showErrors,
}: {
  template: TemplateRow | null;
  onChange: (payload: CampaignTemplateComponentsPayload | null) => void;
  /** Só apresentação: `d4` troca o visual; estado e payload são os mesmos. */
  variant?: "d4";
  /** Só na D4: mostra o aviso de variável sem campo (a clássica mostra sempre). */
  showErrors?: boolean;
}) {
  const uid = useId();
  const needsMapping = templateNeedsVariableMapping(template);
  const varSlots = useMemo(
    () =>
      template
        ? templateVariableSlots(template.bodyPreview, template.headerPreview, template.buttons)
        : [],
    [template],
  );
  const needsHeaderMedia = isHeaderMedia(template?.headerFormat);

  const { fieldsQuery, fieldOptions } = useCampaignFieldOptions(needsMapping);

  const [vars, setVars] = useState<TemplateVariableInput[]>([]);
  const [headerMediaToken, setHeaderMediaToken] = useState("");
  // Padrão: a mídia que já está no template aprovado na Meta. Campo do
  // negócio só quando cada contato precisa de uma mídia diferente.
  const [headerMediaSource, setHeaderMediaSource] = useState<"template" | "field">("template");

  // Ao trocar de template: reconcilia slots e aplica defaults do operatorVariables.
  useEffect(() => {
    if (!template || !needsMapping) {
      setVars([]);
      setHeaderMediaToken("");
      onChange(null);
      return;
    }
    const next = applyOperatorVariableDefaults(
      templateVariablesFromConfig(varSlots, undefined),
      (template.operatorVariables as OperatorVariableMeta[] | null) ?? null,
    );
    setVars(next);
    setHeaderMediaToken("");
    setHeaderMediaSource("template");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template?.name, template?.language, needsMapping]);

  // Propaga payload para o create.
  useEffect(() => {
    if (!needsMapping || !template) {
      onChange(null);
      return;
    }
    const components = buildTemplateComponents(vars);
    const hf = String(template.headerFormat ?? "").toUpperCase();
    const headerMediaType =
      hf === "IMAGE" || hf === "VIDEO" || hf === "DOCUMENT"
        ? (hf.toLowerCase() as "image" | "video" | "document")
        : null;
    const payload: CampaignTemplateComponentsPayload = {
      version: 1,
      ...(components.length ? { components } : {}),
      ...(needsHeaderMedia && headerMediaSource === "template"
        ? {
            headerMediaSource: "template" as const,
            headerMediaType,
            ...(template.headerExampleUrl
              ? { headerMediaExampleUrl: template.headerExampleUrl }
              : {}),
          }
        : needsHeaderMedia && headerMediaToken.trim()
          ? {
              headerMediaSource: "field" as const,
              headerMediaUrl: headerMediaToken.trim(),
              headerMediaType,
            }
          : {}),
    };
    onChange(payload);
  }, [
    vars,
    headerMediaToken,
    headerMediaSource,
    needsMapping,
    needsHeaderMedia,
    template,
    onChange,
  ]);

  if (!template || !needsMapping) return null;

  const missingText = countMissingTemplateVariables(vars);
  const missingHeader =
    needsHeaderMedia && headerMediaSource === "field" && !headerMediaToken.trim();
  const mediaLabel =
    String(template.headerFormat ?? "").toUpperCase() === "VIDEO"
      ? "vídeo"
      : String(template.headerFormat ?? "").toUpperCase() === "DOCUMENT"
        ? "documento"
        : "imagem";

  if (variant === "d4") {
    const origin = (v: "template" | "field") => ({
      checked: headerMediaSource === v,
      onChange: () => setHeaderMediaSource(v),
    });
    const err = [
      missingHeader ? `Selecione o campo com a URL da ${mediaLabel}.` : "",
      missingText === 1
        ? "1 variável sem campo. A Meta rejeita o envio."
        : missingText > 1
          ? `${missingText} variáveis sem campo. A Meta rejeita o envio.`
          : "",
    ]
      .filter(Boolean)
      .join(" ");
    const errId = `${uid}-err`;
    const hasErr = showErrors && (missingText > 0 || missingHeader);
    return (
      <fieldset className="d4-cn-vars" data-testid="d4-cn-vars">
        <legend className="d4-flabel">Variáveis do template</legend>
        <p className="d4-ag-hint">
          Este template tem {needsHeaderMedia ? `cabeçalho de ${mediaLabel}` : ""}
          {needsHeaderMedia && varSlots.length > 0 ? " e " : ""}
          {varSlots.length > 0 ? "variáveis no texto ou no link do botão" : ""}.{" "}
          {varSlots.length > 0
            ? "Escolha o campo do CRM de cada variável. O valor de cada contato é preenchido no envio."
            : ""}
        </p>

        {needsHeaderMedia ? (
          <div className="d4-ag-field">
            <span className="d4-flabel">
              {mediaLabel.charAt(0).toUpperCase() + mediaLabel.slice(1)} do cabeçalho
            </span>
            <div className="d4-cn-opts" role="radiogroup" aria-label={`Origem da ${mediaLabel} do cabeçalho`}>
              <label className="d4-cn-opt">
                <input type="radio" className="d4-cn-radio" name={`${uid}-media`} {...origin("template")} />
                <span className="d4-cn-opt-b">
                  <span className="d4-cn-opt-t">Mídia original do template</span>
                  <span className="d4-cn-opt-d">A {mediaLabel} cadastrada na Meta, a mesma para todos.</span>
                </span>
              </label>
              <label className="d4-cn-opt">
                <input type="radio" className="d4-cn-radio" name={`${uid}-media`} {...origin("field")} />
                <span className="d4-cn-opt-b">
                  <span className="d4-cn-opt-t">Campo do negócio</span>
                  <span className="d4-cn-opt-d">Uma {mediaLabel} por contato, vinda de um campo personalizado.</span>
                </span>
              </label>
            </div>
            {headerMediaSource === "template" && template.headerExampleUrl ? (
              <a href={template.headerExampleUrl} target="_blank" rel="noreferrer" className="d4-cn-link">
                Ver a {mediaLabel} original do template
              </a>
            ) : null}
            {headerMediaSource === "field" ? (
              <>
                <SelectSwitch
                  className="d4-ag-select d4-cn-sel"
                  d4ClassName="w-full"
                  aria-label={`Campo com a URL da ${mediaLabel}`}
                  classicProps={{
                    "aria-invalid": hasErr && missingHeader ? true : undefined,
                    "aria-describedby": hasErr && missingHeader ? errId : undefined,
                  }}
                  value={headerMediaToken}
                  onValueChange={setHeaderMediaToken}
                  options={[{ value: "", label: "Campo com a URL da mídia…" }, ...fieldOptions.map((o) => ({ value: o.value, label: o.label }))]}
                />
                <p className="d4-ag-hint">
                  Use um campo personalizado do negócio com a URL https da {mediaLabel} de cada contato.
                </p>
              </>
            ) : null}
          </div>
        ) : null}

        {varSlots.length > 0 ? (
          <div className="d4-tpl-vars">
            {varSlots.map((slot) => {
              const button = slot.component === "button";
              const value = templateVariableValue(vars, slot);
              const known = button
                ? null
                : operatorVariableName(template.operatorVariables, slot.component === "header" ? "header" : "body", slot.key);
              const label = templateVariableLabel(slot);
              const link =
                button && slot.buttonUrl
                  ? renderTemplateButtonUrl({ index: slot.buttonIndex ?? 0, url: slot.buttonUrl }, vars)
                  : null;
              return (
                <D4VarRow
                  key={templateSlotId(slot)}
                  code={`{{${slot.key}}}`}
                  name={button ? (slot.buttonText?.trim() ? `Botão “${slot.buttonText.trim()}”` : "Botão") : (known ?? (slot.component === "header" ? "Cabeçalho" : null))}
                  hint={link ? `Link enviado: ${link}` : undefined}
                >
                  <D4Select
                    aria-label={known ? `${label} · ${known}` : label}
                    aria-invalid={hasErr && !value.trim() ? true : undefined}
                    aria-describedby={hasErr && !value.trim() ? errId : undefined}
                    className="w-full"
                    searchable={fieldOptions.length > 5}
                    value={value}
                    onValueChange={(v) => setVars((prev) => setTemplateVariableValue(prev, slot, v))}
                    options={[
                      { value: "", label: "Selecione o campo do CRM…" },
                      ...(value && !fieldOptions.some((o) => o.value === value) ? [{ value, label: value }] : []),
                      ...fieldOptions.map((o) => ({ value: o.value, label: o.label })),
                    ]}
                  />
                </D4VarRow>
              );
            })}
          </div>
        ) : null}

        {fieldsQuery.isLoading ? <p className="d4-ag-hint">Carregando campos do negócio…</p> : null}
        {hasErr ? (
          <p id={errId} className="d4-ag-err" role="alert" data-d4-cn-err>
            {err}
          </p>
        ) : null}
      </fieldset>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div>
        <span className={formLabelClass}>Variáveis do template</span>
        <p className="mt-0.5 text-[11.5px] text-muted-foreground">
          Este template tem{" "}
          {needsHeaderMedia ? `cabeçalho de ${mediaLabel}` : ""}
          {needsHeaderMedia && varSlots.length > 0 ? " e " : ""}
          {varSlots.length > 0 ? "variáveis no texto ou no link do botão" : ""}.{" "}
          {varSlots.length > 0
            ? "Mapeie cada variável para um campo do negócio — o valor de cada contato é preenchido no envio."
            : ""}
        </p>
      </div>

      {needsHeaderMedia ? (
        <div>
          <span className={formLabelClass}>
            {mediaLabel.charAt(0).toUpperCase() + mediaLabel.slice(1)} do cabeçalho
          </span>
          <div
            role="radiogroup"
            aria-label={`Origem da ${mediaLabel} do cabeçalho`}
            className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            {(
              [
                {
                  value: "template",
                  title: "Mídia original do template",
                  hint: `A ${mediaLabel} cadastrada na Meta — a mesma para todos.`,
                },
                {
                  value: "field",
                  title: "Campo do negócio",
                  hint: `Uma ${mediaLabel} por contato, vinda de um custom field.`,
                },
              ] as const
            ).map((opt) => {
              const active = headerMediaSource === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setHeaderMediaSource(opt.value)}
                  className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                    active
                      ? "border-primary bg-primary/10"
                      : "border-border bg-background hover:bg-muted/50"
                  }`}
                >
                  <span className="block text-[12.5px] font-medium text-foreground">
                    {opt.title}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">{opt.hint}</span>
                </button>
              );
            })}
          </div>
          {headerMediaSource === "template" && template.headerExampleUrl ? (
            <div className="mt-2 flex items-center gap-2">
              {String(template.headerFormat ?? "").toUpperCase() === "IMAGE" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={template.headerExampleUrl}
                  alt="Mídia original do template"
                  className="h-14 w-14 rounded-md border border-border object-cover"
                />
              ) : null}
              <a
                href={template.headerExampleUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-primary underline-offset-2 hover:underline"
              >
                Ver a {mediaLabel} original do template
              </a>
            </div>
          ) : null}
          {headerMediaSource === "field" ? (
            <div className="mt-2">
              <DropdownGlass
                options={fieldOptions}
                value={headerMediaToken || undefined}
                onValueChange={setHeaderMediaToken}
                placeholder="Campo com a URL da mídia…"
                triggerClassName="w-full"
                searchable
                searchPlaceholder="Buscar campo…"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Use um custom field do negócio que contenha a URL HTTPS da{" "}
                {mediaLabel} de cada lead.
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {varSlots.map((slot) => (
        <div key={templateSlotId(slot)}>
          <span className={formLabelClass}>{templateVariableLabel(slot)}</span>
          <DropdownGlass
            options={fieldOptions}
            value={templateVariableValue(vars, slot) || undefined}
            onValueChange={(v) =>
              setVars((prev) => setTemplateVariableValue(prev, slot, v))
            }
            placeholder="Selecione o campo do CRM…"
            triggerClassName="w-full"
            searchable
            searchPlaceholder="Buscar campo…"
          />
          {slot.component === "button" && slot.buttonUrl ? (
            <p className="mt-1 break-all text-[11px] text-muted-foreground">
              Link enviado:{" "}
              {renderTemplateButtonUrl(
                { index: slot.buttonIndex ?? 0, url: slot.buttonUrl },
                vars,
              )}
            </p>
          ) : null}
        </div>
      ))}

      {fieldsQuery.isLoading ? (
        <p className="text-[11.5px] text-muted-foreground">
          Carregando campos do negócio…
        </p>
      ) : null}

      {(missingText > 0 || missingHeader) && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 text-[11.5px] text-destructive">
          {missingHeader
            ? `Selecione o campo com a URL da ${mediaLabel}.`
            : missingText === 1
              ? "1 variável sem campo — a Meta rejeita o envio."
              : `${missingText} variáveis sem campo — a Meta rejeita o envio.`}
        </p>
      )}
    </div>
  );
}
