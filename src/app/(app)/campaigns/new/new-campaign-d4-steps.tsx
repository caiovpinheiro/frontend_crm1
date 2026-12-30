"use client";

/**
 * Corpo de cada etapa da "Nova campanha" na nova interface (D4). Só
 * apresentação: o estado e o POST ficam em `client-page.tsx`; a navegação e os
 * erros, em `new-campaign-d4.tsx`.
 */
import * as React from "react";
import Link from "next/link";
import {
  IconBrandWhatsapp,
  IconCalendarTime,
  IconCheck,
  IconCircleCheck,
  IconClock,
  IconPlugConnectedX,
  IconRefresh,
  IconTemplate,
  IconHourglass,
  IconSend,
  IconAlertCircle,
  IconAlertTriangle,
  IconFilter,
  IconInfoCircle,
  IconLoader2,
  IconSearch,
  IconUsersGroup,
} from "@tabler/icons-react";

import { formatWhatsapp } from "@/components/crm/message-bubble/media-helpers";
import {
  templateVariablesFromConfig,
  templateVariablesOf,
  templateVariableSlots,
  type TemplateVariableInput,
} from "@/components/automations/template-variables";
import { renderTemplatePreview } from "@/lib/meta-whatsapp/build-template-components";
import { MultiSelectPopover } from "@/features/dashboard-v2/components/multi-select-popover";
import { describeFilters, LIFECYCLE_LABELS } from "@/features/campaigns/describe-filters";
import { templateNeedsVariableMapping, useCampaignFieldOptions } from "@/features/campaigns/template-variable-mapper";
import type { CampaignType, TemplateRow } from "@/features/campaigns/types";

import { useOrganization } from "@/hooks/use-organization";

import type { NewCampaignD4Props } from "./new-campaign-d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4SeeInNav } from "@/components/crm/d4/d4-see-in";
import { D4Badge, D4Select } from "@/components/crm/d4";

export type StepErrors = Partial<Record<string, string>>;

export const TYPE_OPTIONS: { type: CampaignType; title: string; desc: string; label: string }[] = [
  { type: "TEMPLATE", title: "Template Meta", desc: "Template aprovado pela Meta", label: "Template Meta" },
  { type: "TEXT", title: "Texto livre", desc: "Para quem falou com você nas últimas 24 horas", label: "Texto livre" },
  { type: "AUTOMATION", title: "Automação", desc: "Fluxo com botões, tags e etapas", label: "Automação" },
];

export function providerPill(provider: string): string {
  if (provider === "META_CLOUD_API") return "WhatsApp oficial";
  if (provider === "BAILEYS_MD") return "WhatsApp por QR Code";
  return provider;
}

/** Nome do idioma para a tela ("pt_BR" → "Português (Brasil)"). O que vai ao servidor segue sendo o código. */
export function languageLabel(code: string): string {
  const raw = code.trim();
  try {
    const name = new Intl.DisplayNames(["pt-BR"], { type: "language" }).of(raw.replace(/_/g, "-"));
    return name ? name.charAt(0).toLocaleUpperCase("pt-BR") + name.slice(1) : raw;
  } catch {
    return raw;
  }
}

export const tplKey = (t: { name: string; language: string }) => `${t.name}|${t.language}`;

/** "2026-12-10T09:30" → "10/12/2026 às 09:30" (sem passar por fuso; com o ano, para data errada saltar aos olhos). */
export function shortWhen(scheduledAt: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(scheduledAt);
  return m ? `${m[3]}/${m[2]}/${m[1]} às ${m[4]}` : "";
}

/** A data escolhida já passou: o servidor envia assim que a campanha for lançada. */
export function isPast(scheduledAt: string, nowMs: number): boolean {
  return new Date(scheduledAt).getTime() < nowMs;
}

function PastDate() {
  return (
    <Callout tone="warning" icon={IconAlertTriangle} role="status">
      <p>Esta data já passou. A campanha vai sair assim que for lançada.</p>
    </Callout>
  );
}

function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div className="d4-cn-inline">
      <p className="d4-ag-err">Não foi possível carregar {what}.</p>
      <button type="button" className="d4-btn" onClick={onRetry}>
        Tentar de novo
      </button>
    </div>
  );
}

/** Busca nas listas longas (mais de 6 itens). */
const SEARCH_FROM = 7;

export function Callout({
  tone,
  icon: Icon,
  title,
  children,
  role,
}: {
  tone: "info" | "warning" | "danger";
  icon: React.ComponentType<{ "aria-hidden"?: boolean }>;
  title?: string;
  children: React.ReactNode;
  role?: "alert" | "status";
}) {
  return (
    <div className="d4-callout d4-cn-callout" data-d4-tone={tone} role={role}>
      <Icon aria-hidden />
      <div className="d4-callout-text">
        {title ? <p className="d4-callout-title">{title}</p> : null}
        {children}
      </div>
    </div>
  );
}

function FieldError({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p id={id} className="d4-ag-err d4-cn-err">
      <IconAlertCircle aria-hidden />
      <span>{children}</span>
    </p>
  );
}

function Opt({
  name,
  checked,
  onChange,
  title,
  desc,
  extra,
  inputId,
  describedBy,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  desc?: React.ReactNode;
  extra?: React.ReactNode;
  inputId?: string;
  describedBy?: string;
}) {
  return (
    <label className="d4-cn-opt">
      <input
        type="radio"
        id={inputId}
        className="d4-cn-radio"
        name={name}
        checked={checked}
        onChange={onChange}
        aria-describedby={describedBy}
      />
      <span className="d4-cn-opt-b">
        <span className="d4-cn-opt-t">{title}</span>
        {desc ? <span className="d4-cn-opt-d">{desc}</span> : null}
      </span>
      {extra ? <span className="d4-cn-pill">{extra}</span> : null}
    </label>
  );
}

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="d4-cn-search">
      <IconSearch aria-hidden />
      <input
        type="search"
        className="d4-cn-input"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/* ───────────────────────── Etapa 1 · Público ───────────────────────── */

function AudienceBox({ p }: { p: NewCampaignD4Props }) {
  const a = p.audience;
  if (a.status === "idle") return null;
  if (a.status === "error") {
    return (
      <div className="d4-cn-count" role="status" data-d4-tone="danger">
        <p className="d4-cn-count-t">Não foi possível contar os contatos.</p>
        <button type="button" className="d4-btn" onClick={p.onAudienceRetry}>
          Tentar de novo
        </button>
      </div>
    );
  }
  if (a.status === "loading") {
    return (
      <div className="d4-cn-count" role="status">
        <p className="d4-cn-count-t">
          <IconLoader2 aria-hidden className="d4-cn-spin animate-spin" /> Contando contatos…
        </p>
      </div>
    );
  }
  const sample = a.sample.slice(0, 5);
  return (
    <div className="d4-cn-count" role="status" data-d4-tone={a.count === 0 ? "warning" : undefined}>
      <p className="d4-cn-count-n">
        <strong>{a.count.toLocaleString("pt-BR")}</strong>
        <span>{a.count === 1 ? "contato na audiência" : "contatos na audiência"}</span>
      </p>
      {sample.length > 0 ? (
        <p className="d4-cn-sample">
          Por exemplo:{" "}
          {sample.map((c, i) => (
            <React.Fragment key={c.id}>
              {i > 0 ? ", " : ""}
              <span className="d4-cn-ex">
                {c.name}
                {c.phone ? <small> {c.phone}</small> : null}
              </span>
            </React.Fragment>
          ))}
        </p>
      ) : null}
      <p className="d4-meta">
        A lista é refeita na hora do envio.
        {p.effectiveFilters?.hasPhone ? "" : " Quem não tem telefone entra nesta conta, mas não recebe."}
      </p>
    </div>
  );
}

export function StepAudience({ p, errors }: { p: NewCampaignD4Props; errors: StepErrors }) {
  const { filters, options } = p;
  const stages = options.pipelines.find((x) => x.id === filters.pipelineId)?.stages ?? [];
  const nameErr = errors.name;
  const segErr = errors.segment;
  return (
    <>
      <div className="d4-ag-field" data-tour="campaign-create-name">
        <label htmlFor="d4cn-name" className="d4-flabel">
          Nome da campanha
        </label>
        <input
          id="d4cn-name"
          className="d4-cn-input"
          value={p.name}
          onChange={(e) => p.onNameChange(e.target.value)}
          placeholder="Ex.: Black Friday 2026"
          autoComplete="off"
          aria-invalid={nameErr ? true : undefined}
          aria-describedby={nameErr ? "d4cn-name-err" : "d4cn-name-hint"}
        />
        {nameErr ? (
          <FieldError id="d4cn-name-err">{nameErr}</FieldError>
        ) : (
          <p id="d4cn-name-hint" className="d4-ag-hint">
            Só o seu time vê este nome.
          </p>
        )}
      </div>

      <div className="d4-ag-field">
        <span id="d4cn-aud-l" className="d4-flabel">
          Quem vai receber
        </span>
        <div className="d4-seg d4-cn-seg" role="group" aria-labelledby="d4cn-aud-l">
          <button
            type="button"
            className="d4-seg-item"
            aria-pressed={p.audienceMode === "segment"}
            onClick={() => p.onAudienceModeChange("segment")}
          >
            <IconUsersGroup aria-hidden />
            <span>Segmento salvo</span>
          </button>
          <button
            type="button"
            className="d4-seg-item"
            aria-pressed={p.audienceMode === "filters"}
            onClick={() => p.onAudienceModeChange("filters")}
          >
            <IconFilter aria-hidden />
            <span>Condições</span>
          </button>
        </div>
      </div>

      {p.audienceMode === "segment" ? (
        <fieldset className="d4-cn-opts" id="d4cn-segment" aria-describedby={segErr ? "d4cn-seg-err" : undefined}>
          <legend className="d4-flabel">Segmento</legend>
          {p.segments.loading ? (
            <p className="d4-ag-hint" role="status">
              Carregando segmentos…
            </p>
          ) : p.segments.error ? (
            <LoadError what="os segmentos" onRetry={p.segments.onRetry} />
          ) : p.segments.items.length === 0 ? (
            <p className="d4-ag-hint">
              Nenhum segmento salvo ainda. <Link className="d4-tk-link" href="/campaigns/segments">Gerenciar segmentos</Link> (sai desta página)
            </p>
          ) : (
            <>
              {p.segments.items.map((s, i) => (
                <Opt
                  key={s.id}
                  name="d4cn-segment"
                  inputId={i === 0 ? "d4cn-segment-first" : undefined}
                  checked={p.segmentId === s.id}
                  onChange={() => p.onSegmentChange(s.id)}
                  title={s.name}
                  desc={describeFilters(s.filters, options)}
                  extra={
                    p.segmentId === s.id && p.audience.status === "ready"
                      ? `${p.audience.count.toLocaleString("pt-BR")} ${p.audience.count === 1 ? "contato" : "contatos"}`
                      : undefined
                  }
                  describedBy={segErr ? "d4cn-seg-err" : undefined}
                />
              ))}
              <p className="d4-ag-hint">
                <Link className="d4-tk-link" href="/campaigns/segments">Gerenciar segmentos</Link> (sai desta página)
              </p>
            </>
          )}
          {segErr ? <FieldError id="d4cn-seg-err">{segErr}</FieldError> : null}
        </fieldset>
      ) : (
        <div className="d4-cn-filters">
          <div className="d4-cn-pops">
            <MultiSelectPopover
              triggerClassName="d4-cn-pop"
              label="Tags"
              options={options.tags.map((t) => ({ value: t.id, label: t.name, color: t.color }))}
              selected={filters.tagIds ?? []}
              onChange={(next) => p.onFiltersChange((f) => ({ ...f, tagIds: next.length ? next : undefined }))}
            />
            <MultiSelectPopover
              triggerClassName="d4-cn-pop"
              label="Responsável"
              options={options.users.map((u) => ({ value: u.id, label: u.name }))}
              selected={filters.dealOwnerId ? [filters.dealOwnerId] : []}
              onChange={(next) => p.onFiltersChange((f) => ({ ...f, dealOwnerId: next[next.length - 1] }))}
            />
            <MultiSelectPopover
              triggerClassName="d4-cn-pop"
              label="Pipeline"
              options={options.pipelines.map((x) => ({ value: x.id, label: x.name }))}
              selected={filters.pipelineId ? [filters.pipelineId] : []}
              onChange={(next) =>
                p.onFiltersChange((f) => ({ ...f, pipelineId: next[next.length - 1], stageIds: undefined }))
              }
            />
            {filters.pipelineId ? (
              <MultiSelectPopover
                triggerClassName="d4-cn-pop"
                label="Etapas"
                options={stages.map((s) => ({ value: s.id, label: s.name }))}
                selected={filters.stageIds ?? []}
                onChange={(next) => p.onFiltersChange((f) => ({ ...f, stageIds: next.length ? next : undefined }))}
              />
            ) : null}
          </div>
          <div className="d4-cn-row2">
            <div className="d4-ag-field">
              <label htmlFor="d4cn-life" className="d4-flabel">
                Estágio de vida
              </label>
              <D4Select
                id="d4cn-life"
                className="d4-cn-sel"
                value={filters.lifecycleStage ?? ""}
                onValueChange={(value) => p.onFiltersChange((f) => ({ ...f, lifecycleStage: value || undefined }))}
                options={[{ value: "", label: "Todos" }, ...Object.entries(LIFECYCLE_LABELS).map(([value, label]) => ({ value, label }))]}
              />
            </div>
            <div className="d4-ag-field">
              <label htmlFor="d4cn-since" className="d4-flabel">
                Criado desde
              </label>
              <input
                id="d4cn-since"
                type="date"
                className="d4-cn-input"
                value={filters.createdAfter ?? ""}
                onChange={(e) => p.onFiltersChange((f) => ({ ...f, createdAfter: e.target.value || undefined }))}
              />
            </div>
          </div>
          <label className="d4-cn-check">
            <input
              type="checkbox"
              className="d4-check"
              checked={!!filters.hasPhone}
              onChange={(e) => p.onFiltersChange((f) => ({ ...f, hasPhone: e.target.checked || undefined }))}
            />
            <span>Apenas contatos com telefone (obrigatório p/ WhatsApp)</span>
          </label>
        </div>
      )}

      <AudienceBox p={p} />
    </>
  );
}

/* ───────────────────────── Prévia da mensagem ───────────────────────── */

type FieldOptions = { value: string; label: string }[];

/** Rótulo do campo do CRM escolhido para a variável (o que aparece no balão). */
export function fieldTokenLabel(token: string, fields: FieldOptions): string {
  const t = token.trim();
  const known = fields.find((f) => f.value === t);
  if (known) return known.label;
  const cf = /^\{\{dealCustomFields\.([^}]+)\}\}$/.exec(t);
  return cf ? `Negócio: ${cf[1]}` : t;
}

/** O balão formata `_itálico_`, `*negrito*` etc.: num nome técnico de campo isso não vale. */
const plain = (label: string) => label.replace(/[_*~`]+/g, " ");

/** Valor de uma variável para o contato de exemplo (só os campos do contato que o CRM já tem na amostra). */
function contactValue(token: string, contactName: string | undefined): string | null {
  const t = token.trim();
  if (!contactName) return null;
  if (t === "{{contact.name}}") return contactName;
  if (t === "{{contact.name|first_name}}") return contactName.split(/\s+/)[0] ?? contactName;
  return null;
}

/**
 * Texto do template com `{{n}}` mapeado. Sem contato de exemplo, vira `{Rótulo}`; com contato, o nome do
 * contato entra preenchido e o campo que não dá para resolver aparece com o nome do campo, em negrito.
 */
export function previewParts(
  tpl: TemplateRow,
  components: unknown,
  fields: FieldOptions,
  contactName?: string,
): { header: string; body: string } {
  const slots = templateVariableSlots(tpl.bodyPreview, tpl.headerPreview, tpl.buttons);
  const vars: TemplateVariableInput[] = templateVariablesFromConfig(slots, components)
    .filter((v) => (v.value ?? "").trim() !== "")
    .map((v) => {
      if (contactName === undefined) return { ...v, value: `{${plain(fieldTokenLabel(v.value, fields))}}` };
      const filled = contactValue(v.value, contactName);
      return { ...v, value: filled !== null ? `*${plain(filled)}*` : `*{${plain(fieldTokenLabel(v.value, fields))}}*` };
    });
  return {
    header: renderTemplatePreview(tpl.headerPreview, templateVariablesOf(vars, "header")),
    body: renderTemplatePreview(tpl.bodyPreview, templateVariablesOf(vars, "body")),
  };
}

/** Prévia da etapa 4 (protótipo `wzPreview`): "Prévia para <contato>" e o balão de saída com linha do template e hora. */
export function ReviewPreview({ p, time }: { p: NewCampaignD4Props; time: string }) {
  const tpl = p.selectedTemplate;
  const { fieldOptions } = useCampaignFieldOptions(templateNeedsVariableMapping(tpl));
  const contact = p.audience.status === "ready" ? p.audience.sample[0] : undefined;
  const label = contact ? `Prévia para ${contact.name}` : "Prévia da mensagem";
  let bubble: React.ReactNode = null;
  if (p.type === "AUTOMATION") {
    bubble = <p className="d4-meta">O conteúdo vem da automação escolhida.</p>;
  } else if (p.type === "TEXT") {
    bubble = p.textContent.trim() ? (
      <Bubble time={time}>
        <p className="d4-cn-bub-b">{formatWhatsapp(p.textContent)}</p>
      </Bubble>
    ) : (
      <p className="d4-meta">Digite a mensagem para ver a prévia.</p>
    );
  } else if (!tpl) {
    bubble = <p className="d4-meta">Escolha um template para ver a prévia da mensagem.</p>;
  } else {
    const { header, body } = previewParts(tpl, p.templateComponents?.components, fieldOptions, contact?.name);
    const buttons = (tpl.buttons ?? []).filter((b) => b?.text);
    bubble = (
      <Bubble
        time={time}
        line={
          <>
            <IconTemplate aria-hidden /> Template · {tpl.name}
          </>
        }
      >
        {header ? <p className="d4-cn-bub-h">{formatWhatsapp(header)}</p> : null}
        {body ? <p className="d4-cn-bub-b">{formatWhatsapp(body)}</p> : null}
        {buttons.length > 0 ? (
          <ul className="d4-cn-bub-btns">
            {buttons.map((b, i) => (
              <li key={`${b.text}-${i}`}>{b.text}</li>
            ))}
          </ul>
        ) : null}
      </Bubble>
    );
  }
  return (
    <section className="d4-cn-preview" aria-label="Prévia da mensagem">
      <p className="d4-meta">{label}</p>
      {bubble}
    </section>
  );
}

function Bubble({ line, time, children }: { line?: React.ReactNode; time: string; children: React.ReactNode }) {
  return (
    <div className="d4-bub-row" data-dir="out">
      <div className="d4-bub d4-cn-bub" data-dir="out">
        {line ? <p className="d4-cn-bub-tpl">{line}</p> : null}
        {children}
        <p className="d4-cn-bub-time">
          {time} <IconCheck aria-hidden />
        </p>
      </div>
    </div>
  );
}

export function MessagePreview({ p }: { p: NewCampaignD4Props }) {
  const tpl = p.selectedTemplate;
  const { fieldOptions } = useCampaignFieldOptions(templateNeedsVariableMapping(tpl));
  let inner: React.ReactNode;
  if (p.type === "AUTOMATION") {
    inner = <p className="d4-meta">O conteúdo vem da automação escolhida.</p>;
  } else if (p.type === "TEXT") {
    inner = p.textContent.trim() ? (
      <div className="d4-bub-row" data-dir="out">
        <div className="d4-bub d4-cn-bub" data-dir="out">
          {formatWhatsapp(p.textContent)}
        </div>
      </div>
    ) : (
      <p className="d4-meta">Digite a mensagem para ver a prévia.</p>
    );
  } else if (!tpl) {
    inner = <p className="d4-meta">Escolha um template para ver a prévia da mensagem.</p>;
  } else {
    const { header, body } = previewParts(tpl, p.templateComponents?.components, fieldOptions);
    const hf = String(tpl.headerFormat ?? "").toUpperCase();
    const media = hf === "IMAGE" ? "imagem" : hf === "VIDEO" ? "vídeo" : hf === "DOCUMENT" ? "documento" : "";
    const buttons = (tpl.buttons ?? []).filter((b) => b?.text);
    inner = (
      <div className="d4-bub-row" data-dir="out">
        <div className="d4-bub d4-cn-bub" data-dir="out">
          <p className="d4-bub-tplh">
            <span className="d4-bub-pill" data-kind="tpl">
              Template · {tpl.name}
            </span>
          </p>
          {media ? <p className="d4-cn-bub-media">Cabeçalho com {media}</p> : null}
          {header ? <p className="d4-cn-bub-h">{formatWhatsapp(header)}</p> : null}
          {body ? <p className="d4-cn-bub-b">{formatWhatsapp(body)}</p> : null}
          {buttons.length > 0 ? (
            <ul className="d4-cn-bub-btns">
              {buttons.map((b, i) => (
                <li key={`${b.text}-${i}`}>{b.text}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    );
  }
  return (
    <section className="d4-cn-preview" aria-label="Prévia da mensagem">
      <h3 className="d4-flabel">Prévia da mensagem</h3>
      {inner}
    </section>
  );
}

/* ───────────────────────── Etapa 2 · Mensagem ───────────────────────── */

const CATEGORY_LABELS: Record<string, string> = {
  MARKETING: "Marketing",
  UTILITY: "Utilidade",
  AUTHENTICATION: "Autenticação",
};

function TemplateList({ p, errors }: { p: NewCampaignD4Props; errors: StepErrors }) {
  const [q, setQ] = React.useState("");
  const err = errors.template;
  const approved = p.templates.items.filter((t) => t.status === "APPROVED");
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? approved.filter((t) => `${t.name} ${t.bodyPreview ?? ""}`.toLowerCase().includes(needle))
    : approved;

  if (!p.channelChosen) return <p className="d4-ag-hint">Escolha o canal de envio, logo abaixo, para ver os templates.</p>;
  if (p.templates.loading)
    return (
      <p className="d4-ag-hint" role="status">
        Carregando templates…
      </p>
    );
  if (p.templates.error)
    return (
      <LoadError what="os templates" onRetry={p.templates.onRetry} />
    );
  if (approved.length === 0)
    return <p className="d4-ag-hint">Nenhum template aprovado neste canal. Crie e aprove um na Meta.</p>;
  return (
    <>
      {approved.length >= SEARCH_FROM ? <SearchBox value={q} onChange={setQ} label="Buscar template" /> : null}
      <div className="d4-cn-scroll">
        {shown.map((t, i) => (
          <Opt
            key={tplKey(t)}
            name="d4cn-tpl"
            inputId={i === 0 ? "d4cn-template-first" : undefined}
            checked={p.selectedTemplateKey === tplKey(t)}
            onChange={() => p.onTemplatePick(t)}
            title={t.name}
            extra={
              <D4Badge tone="success" icon={<IconCircleCheck aria-hidden />}>
                Aprovado
              </D4Badge>
            }
            desc={
              <>
                <span className="d4-meta">
                  {languageLabel(t.language)}
                  {t.category ? ` · ${CATEGORY_LABELS[t.category.toUpperCase()] ?? t.category}` : ""}
                </span>
                {t.bodyPreview ? <span className="d4-cn-clamp">{t.bodyPreview}</span> : null}
              </>
            }
            describedBy={err ? "d4cn-tpl-err" : undefined}
          />
        ))}
        {shown.length === 0 ? <p className="d4-ag-hint">Nenhum template com esse nome.</p> : null}
      </div>
      {/* Aqui só chegam os aprovados; reprovados e em análise ficam na tela de templates. */}
      <p className="d4-ag-hint">
        Campanhas só podem usar templates aprovados pela Meta. Reprovados e em análise: <D4SeeInNav to="whatsapp-templates" newTab />
      </p>
    </>
  );
}

function AutomationList({ p, errors }: { p: NewCampaignD4Props; errors: StepErrors }) {
  const [q, setQ] = React.useState("");
  const err = errors.automation;
  const active = p.automations.items.filter((a) => a.active);
  const needle = q.trim().toLowerCase();
  const shown = needle ? active.filter((a) => a.name.toLowerCase().includes(needle)) : active;
  if (p.automations.loading)
    return (
      <p className="d4-ag-hint" role="status">
        Carregando automações…
      </p>
    );
  if (p.automations.error) return <LoadError what="as automações" onRetry={p.automations.onRetry} />;
  return (
    <>
      {active.length === 0 ? (
        <p className="d4-ag-hint">Nenhuma automação ativa.</p>
      ) : (
        <>
          {active.length >= SEARCH_FROM ? <SearchBox value={q} onChange={setQ} label="Buscar automação" /> : null}
          <div className="d4-cn-scroll">
            {shown.map((a, i) => (
              <Opt
                key={a.id}
                name="d4cn-aut"
                inputId={i === 0 ? "d4cn-automation-first" : undefined}
                checked={p.automationId === a.id}
                onChange={() => p.onAutomationChange(a.id)}
                title={a.name}
                describedBy={err ? "d4cn-aut-err" : undefined}
              />
            ))}
          </div>
        </>
      )}
      <p className="d4-ag-hint">
        {p.useLastConversationChannel
          ? "Cada contato entra no fluxo pelo canal da última conversa."
          : "Cada contato da audiência entra no fluxo ao receber o disparo. O envio sai pelo canal escolhido."}
      </p>
    </>
  );
}

export function StepMessage({ p, errors, attempted }: { p: NewCampaignD4Props; errors: StepErrors; attempted: boolean }) {
  // O campo aceita qualquer código; fora da digitação mostra o nome do idioma.
  const [typingLang, setTypingLang] = React.useState(false);
  const chErr = errors.channel;
  const otherLang =
    !!p.selectedTemplate && !!p.templateLanguage.trim() && p.selectedTemplate.language !== p.templateLanguage;
  // O protótipo não tem este bloco: fica junto da lista que depende dele ("logo abaixo").
  const channel = (
    <fieldset className="d4-cn-opts" id="d4cn-channel" aria-describedby={chErr ? "d4cn-ch-err" : undefined}>
      <legend className="d4-flabel">Canal de envio</legend>
      {p.channels.loading ? (
        <p className="d4-ag-hint" role="status">
          Carregando canais…
        </p>
      ) : (
        <>
          <Opt
            name="d4cn-channel"
            inputId="d4cn-channel-first"
            checked={p.useLastConversationChannel}
            onChange={() => p.onChannelChange({ useLast: true, channelId: "" })}
            title="Último canal conversado"
            desc="Usa o canal da última conversa de cada contato."
            extra="Por contato"
            describedBy={chErr ? "d4cn-ch-err" : undefined}
          />
          {p.channels.error ? (
            <LoadError what="os canais" onRetry={p.channels.onRetry} />
          ) : p.channels.items.length === 0 ? (
            <p className="d4-ag-hint">
              Nenhum canal compatível conectado. Conecte um canal WhatsApp em Configurações → Canais.
            </p>
          ) : (
            p.channels.items.map((ch) => (
              <Opt
                key={ch.id}
                name="d4cn-channel"
                checked={!p.useLastConversationChannel && p.channelId === ch.id}
                onChange={() => p.onChannelChange({ useLast: false, channelId: ch.id })}
                title={ch.name}
                extra={providerPill(ch.provider)}
                describedBy={chErr ? "d4cn-ch-err" : undefined}
              />
            ))
          )}
        </>
      )}
      {chErr ? <FieldError id="d4cn-ch-err">{chErr}</FieldError> : null}
    </fieldset>
  );
  return (
    <div className="d4-cn-msg">
      <div className="d4-cn-col">
        {p.type === "TEMPLATE" ? (
          <>
            <fieldset className="d4-cn-opts" id="d4cn-template" aria-describedby={errors.template ? "d4cn-tpl-err" : undefined}>
              <legend className="d4-flabel">Template do WhatsApp</legend>
              <TemplateList p={p} errors={errors} />
              {errors.template ? <FieldError id="d4cn-tpl-err">{errors.template}</FieldError> : null}
            </fieldset>
            {channel}
            <div className="d4-ag-field">
              <label htmlFor="d4cn-lang" className="d4-flabel">
                Idioma
              </label>
              <input
                id="d4cn-lang"
                className="d4-cn-input"
                value={typingLang ? p.templateLanguage : languageLabel(p.templateLanguage)}
                onFocus={() => setTypingLang(true)}
                onBlur={() => setTypingLang(false)}
                onChange={(e) => p.onTemplateLanguageChange(e.target.value)}
                placeholder="Português (Brasil)"
                autoComplete="off"
                aria-invalid={errors.language ? true : undefined}
                aria-describedby={errors.language ? "d4cn-lang-err" : otherLang ? "d4cn-lang-warn" : undefined}
              />
              {errors.language ? (
                <FieldError id="d4cn-lang-err">{errors.language}</FieldError>
              ) : otherLang ? (
                <p id="d4cn-lang-warn" className="d4-ag-hint" role="status">
                  Não há versão aprovada de “{p.templateName}” em {languageLabel(p.templateLanguage)}. A Meta pode recusar o envio.
                </p>
              ) : null}
            </div>
            <div id="d4cn-mapping">{p.mapper(attempted)}</div>
          </>
        ) : p.type === "AUTOMATION" ? (
          <fieldset className="d4-cn-opts" id="d4cn-automation" aria-describedby={errors.automation ? "d4cn-aut-err" : undefined}>
            <legend className="d4-flabel">Automação</legend>
            <AutomationList p={p} errors={errors} />
            {errors.automation ? <FieldError id="d4cn-aut-err">{errors.automation}</FieldError> : null}
          </fieldset>
        ) : (
          <div className="d4-ag-field">
            <label htmlFor="d4cn-text" className="d4-flabel">
              Mensagem
            </label>
            <textarea
              id="d4cn-text"
              className="d4-cn-input d4-cn-textarea"
              value={p.textContent}
              onChange={(e) => p.onTextChange(e.target.value)}
              placeholder="Digite a mensagem que será enviada..."
              aria-invalid={errors.text ? true : undefined}
              aria-describedby={errors.text ? "d4cn-text-err" : undefined}
            />
            {errors.text ? <FieldError id="d4cn-text-err">{errors.text}</FieldError> : null}
          </div>
        )}

        {p.type === "TEMPLATE" ? null : channel}

        <fieldset className="d4-cn-opts">
          <legend className="d4-flabel">Tipo</legend>
          {TYPE_OPTIONS.map((o) => (
            <Opt
              key={o.type}
              name="d4cn-type"
              checked={p.type === o.type}
              onChange={() => p.onTypeChange(o.type)}
              title={o.title}
              desc={o.desc}
            />
          ))}
        </fieldset>
      </div>
      <MessagePreview p={p} />
    </div>
  );
}

/* ───────────────────────── Etapa 3 · Agendamento ───────────────────────── */

export function StepSchedule({
  p,
  errors,
  when,
  onWhenChange,
  nowMs,
  onTouch,
}: {
  p: NewCampaignD4Props;
  errors: StepErrors;
  when: "now" | "date";
  onWhenChange: (w: "now" | "date") => void;
  nowMs: number;
  onTouch: () => void;
}) {
  const max = p.type === "TEXT" ? 20 : 80;
  const dateErr = errors.date;
  const picked = when === "date" && p.scheduledAt ? p.scheduledAt : "";
  const past = isPast(picked, nowMs);
  const hh = picked ? Number(picked.slice(11, 13)) : NaN;
  const offHours = !past && !Number.isNaN(hh) && (hh >= 20 || hh < 8);
  return (
    <>
      <fieldset className="d4-cn-opts">
        <legend className="d4-flabel">Quando enviar</legend>
        <Opt
          name="d4cn-when"
          checked={when === "now"}
          onChange={() => onWhenChange("now")}
          title="Ao lançar a campanha"
          desc="Começa quando você abrir a campanha e tocar em Lançar."
          extra={<IconSend aria-label="Envio imediato" />}
        />
        <Opt
          name="d4cn-when"
          checked={when === "date"}
          onChange={() => onWhenChange("date")}
          title="Agendar"
          desc="Depois de lançada, espera até o dia e a hora escolhidos."
          extra={<IconCalendarTime aria-label="Envio agendado" />}
        />
      </fieldset>

      {when === "date" ? (
        <div className="d4-ag-field">
          <label htmlFor="d4cn-date" className="d4-flabel">
            Dia e hora
          </label>
          <input
            id="d4cn-date"
            type="datetime-local"
            max="9999-12-31T23:59"
            className="d4-cn-input"
            value={p.scheduledAt}
            onChange={(e) => {
              onTouch();
              p.onScheduledAtChange(e.target.value);
            }}
            aria-invalid={dateErr ? true : undefined}
            aria-describedby={dateErr ? "d4cn-date-err" : "d4cn-date-hint"}
          />
          {dateErr ? (
            <FieldError id="d4cn-date-err">{dateErr}</FieldError>
          ) : (
            <p id="d4cn-date-hint" className="d4-ag-hint">
              No horário deste computador.
            </p>
          )}
        </div>
      ) : null}

      {past ? <PastDate /> : null}
      {offHours ? (
        <Callout tone="info" icon={IconInfoCircle} role="status">
          <p>Fora do horário comercial. Este envio começa às {picked.slice(11, 16)}. Você pode manter se quiser.</p>
        </Callout>
      ) : null}

      <div className="d4-ag-field">
        <label htmlFor="d4cn-rate" className="d4-flabel">
          Velocidade de envio: <output htmlFor="d4cn-rate">{p.sendRate} msgs/s</output>
        </label>
        <input
          id="d4cn-rate"
          type="range"
          className="d4-cn-range"
          min={1}
          max={max}
          value={p.sendRate}
          onChange={(e) => p.onSendRateChange(Number(e.target.value))}
          aria-describedby="d4cn-rate-hint"
        />
        <p id="d4cn-rate-hint" className="d4-ag-hint">
          De 1 a {max} mensagens por segundo{p.type === "TEXT" ? " (texto livre vai até 20)" : ""}.
        </p>
      </div>
      {p.audience.status === "ready" ? (
        <p className="d4-cn-note" role="status">
          <IconHourglass aria-hidden />
          <span>
            O envio sai em lotes de {(p.sendRate * 60).toLocaleString("pt-BR")} mensagens por minuto. Para{" "}
            {p.audience.count.toLocaleString("pt-BR")} {p.audience.count === 1 ? "contato" : "contatos"}, leva cerca de{" "}
            {Math.max(1, Math.ceil(p.audience.count / (p.sendRate * 60)))} min.
          </span>
        </p>
      ) : null}
    </>
  );
}

/* ───────────────────────── Etapa 4 · Revisão ───────────────────────── */

export const COST_PENDING = "Dado pendente: ainda não recebemos a estimativa de custo da Meta.";
export const CHANNEL_PENDING = "Dado pendente: ainda não recebemos o número deste canal.";
const AUDIENCE_PENDING = "Dado pendente: antes do envio ainda não sabemos quem está sem opt-in ou com número inválido.";

export type ReviewFact = { label: string; value: string; sub?: string; approved?: boolean; chip?: boolean; /** Sem dado: a explicação do selo ao lado do nome. */ pending?: string };

export function StepReview({
  p,
  facts,
  past,
  time,
}: {
  p: NewCampaignD4Props;
  past: boolean;
  facts: ReviewFact[];
  /** Hora mostrada no balão da prévia (agora, ou a do agendamento). */
  time: string;
}) {
  const a = p.audience;
  const orgName = useOrganization().data?.name?.trim();
  const [optin, setOptin] = React.useState(false);
  const downList = p.downChannels ?? [];
  const down = downList.length > 0 ? { name: downList.map((c) => c.name).join(", ") } : null;
  return (
    <>
      <dl className="d4-cn-facts">
        {facts.map((f) => (
          <div key={f.label}>
            <dt>
              {f.label} {f.pending ? <D4PendingBadge title={f.pending} /> : null}
            </dt>
            <dd>
              {f.chip ? (
                <span className="d4-channel-chip" data-d4-channel="whatsapp">
                  <IconBrandWhatsapp aria-hidden stroke={2} />
                  <span>{f.value || "—"}</span>
                </span>
              ) : (
                (f.value || "—")
              )}
              {f.approved ? (
                <span className="d4-cn-fact-badge">
                  <D4Badge tone="success" icon={<IconCircleCheck aria-hidden />}>
                    Aprovado
                  </D4Badge>
                </span>
              ) : null}
              {f.sub ? <span className="d4-meta d4-cn-fact-sub">{f.sub}</span> : null}
            </dd>
          </div>
        ))}
      </dl>

      <div className="d4-cn-two">
        <section className="d4-cn-review-box" aria-labelledby="d4cn-who">
          <h3 id="d4cn-who" className="d4-flabel">
            Quem recebe <D4PendingBadge title={AUDIENCE_PENDING} />
          </h3>
          {a.status === "error" || a.status === "loading" ? <AudienceBox p={p} /> : null}
          {a.status === "ready" && a.count === 0 ? (
            <Callout tone="warning" icon={IconAlertTriangle}>
              <p>Nenhum contato atende a este público agora. Você ainda pode criar a campanha.</p>
            </Callout>
          ) : null}
          {/* Dado pendente: a API não separa contatos sem opt-in nem números inválidos antes do envio. */}
          <ul className="d4-cn-tally" aria-label="Contagem de quem recebe">
            <li>
              <span>Público selecionado</span>
              <strong>{a.status === "ready" ? a.count.toLocaleString("pt-BR") : "—"}</strong>
            </li>
            <li>
              <span>
                Sem opt-in registrado <span className="d4-meta">· ficam de fora</span>
              </span>
              <strong className="d4-meta">—</strong>
            </li>
            <li>
              <span>
                Número inválido ou sem WhatsApp <span className="d4-meta">· ficam de fora</span>
              </span>
              <strong className="d4-meta">—</strong>
            </li>
            <li data-total>
              <span>Vão receber</span>
              <strong className="d4-meta">—</strong>
            </li>
          </ul>
        </section>

        <section className="d4-cn-review-box" aria-labelledby="d4cn-cost">
          <h3 id="d4cn-cost" className="d4-flabel">
            Custo estimado <D4PendingBadge title={COST_PENDING} />
          </h3>
          <p className="d4-cn-cost">—</p>
          <p className="d4-meta">Estimativa pela tabela da Meta. A cobrança real aparece na fatura do WhatsApp.</p>
        </section>
      </div>

      <ReviewPreview p={p} time={time} />

      {past ? <PastDate /> : null}

      {p.type === "TEMPLATE" ? (
        <Callout tone="info" icon={IconClock} title="Janela de 24 horas">
          <p>
            Fora da janela de 24h só é possível enviar template aprovado, como este. Quando o contato responder, a conversa abre na Inbox e você pode
            escrever livremente por 24 horas.
          </p>
        </Callout>
      ) : null}

      {down ? (
        <section className="d4-callout" data-d4-tone="danger" role="alert" aria-label="WhatsApp desconectado">
          <IconPlugConnectedX aria-hidden />
          <div>
            <p className="d4-callout-title">WhatsApp desconectado</p>
            <p className="d4-callout-text">Reconecte o canal {down.name} para enviar ou agendar.</p>
          </div>
          <div className="d4-au-cacts">
            <Link className="d4-btn" href="/settings/channels">
              <IconRefresh aria-hidden />
              <span>Reconectar</span>
            </Link>
          </div>
        </section>
      ) : null}

      {p.error ? (
        <Callout tone="danger" icon={IconAlertCircle} role="alert">
          <p>{p.error}</p>
        </Callout>
      ) : null}

      {/* O CRM ainda não guarda o aceite de opt-in da lista: a caixa não trava o botão (decisão do dono). */}
      <label className="d4-cn-optin">
        <input type="checkbox" className="d4-check" checked={optin} onChange={(e) => setOptin(e.target.checked)} />
        <span>
          Confirmo que estes contatos aceitaram receber mensagens da {orgName || "sua empresa"} (opt-in).
          <span className="d4-meta">Enviar sem consentimento pode bloquear o número da empresa.</span>
        </span>
      </label>
    </>
  );
}
