"use client";

/**
 * Janelas de Templates do WhatsApp na nova interface (protótipo `tplDialog`):
 * "Criar template", "Template {nome}" e "Clonar entre canais".
 *
 * Só apresentação: estado, validação e chamadas continuam em `whatsapp-templates.tsx`
 * (os mesmos da janela clássica). O que só o CRM tem (idioma, tipo de variável,
 * cabeçalho, rodapé, formulário do WhatsApp e JSON) fica em "Mais opções", depois dos
 * blocos do protótipo.
 *
 * - Variáveis: "O que entra em {{1}}" é o campo do CRM (fica no CRM); o exemplo ao
 *   lado vai para a Meta e é obrigatório nela.
 * - Template que já existe abre só para leitura: a API não edita.
 */
import * as React from "react";
import Link from "next/link";
import {
  IconAlertCircle,
  IconArrowForwardUp,
  IconChecks,
  IconCopy,
  IconExternalLink,
  IconFileText,
  IconForms,
  IconHourglass,
  IconInfoCircle,
  IconPaperclip,
  IconPhone,
  IconPhoto,
  IconPlus,
  IconSend,
  IconTrash,
  IconVideo,
  type Icon,
} from "@tabler/icons-react";

import { D4Callout } from "@/components/crm/d4/d4-callout";
import { D4Field, D4Input, D4Textarea } from "@/components/crm/d4/d4-field";
import { D4Checkbox, D4Section } from "@/components/crm/d4/d4-field-controls";
import { D4Select } from "@/components/crm/d4/d4-select";
import { pendingTitle } from "@/components/crm/d4/d4-config-j2";
import { ButtonGlass } from "@/components/crm/button-glass";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import type { CrmVariableOption } from "@/components/crm/variable-shortcut-input";
import { WA_TEMPLATES_HREF } from "./d4-routes";
import { CATEGORY_PT, LANG_PT, reasonOf, statusOf, type WaTplRowD4 } from "./wa-templates-list-d4";

export type TplCategory = "UTILITY" | "MARKETING" | "AUTHENTICATION";
export type TplHeaderFormat = "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT";
export type TplUrlRow = { text: string; url: string };
export type TplSlot = { id: string; component: "header" | "body"; key: string };

const MAX_BODY = 1024;
const MAX_BUTTON = 25;
const EDIT_PENDING = pendingTitle("o CRM ainda não edita um template que já foi para a Meta; para mudar, duplique e envie outro");
const META_MANAGER = "https://business.facebook.com/latest/whatsapp_manager/message_templates";

const CAT_HINT: Record<TplCategory, string> = {
  UTILITY: "Avisos sobre algo que o contato já pediu ou contratou.",
  MARKETING: "Ofertas e novidades. Exige que o contato tenha aceitado receber.",
  AUTHENTICATION: "Códigos de verificação de uso único.",
};
const CAT_OPTIONS = (Object.keys(CAT_HINT) as TplCategory[]).map((value) => ({ value, label: CATEGORY_PT[value] }));

const HEADER_PT: Record<TplHeaderFormat, string> = {
  NONE: "Sem cabeçalho",
  TEXT: "Texto",
  IMAGE: "Imagem",
  VIDEO: "Vídeo",
  DOCUMENT: "Documento",
};
const HEADER_ICON: Partial<Record<string, Icon>> = { IMAGE: IconPhoto, VIDEO: IconVideo, DOCUMENT: IconFileText };

/** Tipos de botão do protótipo e os que só existem em templates já criados. */
const BTN_PT: Record<string, string> = {
  QUICK_REPLY: "Resposta rápida",
  URL: "Abrir link",
  PHONE_NUMBER: "Ligar",
  FLOW: "Abrir formulário",
  OTP: "Copiar código",
  COPY_CODE: "Copiar código",
};
const BTN_ICON: Record<string, Icon> = {
  QUICK_REPLY: IconArrowForwardUp,
  URL: IconExternalLink,
  PHONE_NUMBER: IconPhone,
  FLOW: IconForms,
  OTP: IconCopy,
  COPY_CODE: IconCopy,
};
const NEW_BTN_OPTIONS = [
  { value: "QUICK_REPLY", label: BTN_PT.QUICK_REPLY },
  { value: "URL", label: BTN_PT.URL },
  { value: "PHONE_NUMBER", label: BTN_PT.PHONE_NUMBER, description: "Dado pendente: só pelo JSON, em Mais opções", disabled: true },
];

/* ───────── Prévia ───────── */

type PrevButton = { type: string; label: string };

function Filled({ text, valueOf }: { text: string; valueOf: (key: string) => string }) {
  return (
    <>
      {text.split(/(\{\{\s*[\w.]+\s*\}\})/g).map((part, i) => {
        const m = part.match(/^\{\{\s*([\w.]+)\s*\}\}$/);
        if (!m) return <React.Fragment key={i}>{part}</React.Fragment>;
        return (
          <span key={i} className="d4-j2-bubvar">
            {valueOf(m[1]) || part}
          </span>
        );
      })}
    </>
  );
}

function Preview({
  headerFormat,
  headerText,
  body,
  footer,
  buttons,
  valueOf,
}: {
  headerFormat: string;
  headerText: string;
  body: string;
  footer: string;
  buttons: PrevButton[];
  valueOf: (component: "header" | "body", key: string) => string;
}) {
  const MediaIcon = HEADER_ICON[headerFormat];
  return (
    <aside className="d4-j2-prev" aria-label="Prévia da mensagem">
      <p className="d4-j2-prevl">Prévia</p>
      <div className="d4-j2-chat">
        <div className="d4-bub d4-j2-bub" data-dir="out">
          {MediaIcon ? (
            <span className="d4-j2-bubmedia">
              <MediaIcon aria-hidden />
              {HEADER_PT[headerFormat as TplHeaderFormat]}
            </span>
          ) : null}
          {headerFormat === "TEXT" && headerText.trim() ? (
            <strong className="d4-j2-bubhead">
              <Filled text={headerText} valueOf={(k) => valueOf("header", k)} />
            </strong>
          ) : null}
          {body.trim() ? (
            <Filled text={body} valueOf={(k) => valueOf("body", k)} />
          ) : (
            <span className="d4-j2-ph">O texto do template aparece aqui.</span>
          )}
          {footer.trim() ? <span className="d4-j2-bubfoot">{footer}</span> : null}
          <span className="d4-j2-bubtime" aria-hidden>
            14:32 <IconChecks />
          </span>
        </div>
        {buttons.length ? (
          <div className="d4-j2-bubbtns">
            {buttons.map((b, i) => {
              const BtnIcon = BTN_ICON[b.type] ?? IconArrowForwardUp;
              return (
                <span key={i} className="d4-j2-bubbtn">
                  <BtnIcon aria-hidden />
                  <span>{b.label.trim() || "Botão"}</span>
                </span>
              );
            })}
          </div>
        ) : null}
      </div>
      <p className="d4-meta">Prévia com dados de exemplo. Cada contato recebe os próprios dados.</p>
    </aside>
  );
}

function TextLabel({ length }: { length: number }) {
  return (
    <>
      Texto{" "}
      <span className="d4-j2-cnt" aria-hidden>
        {length}/{MAX_BODY}
      </span>
    </>
  );
}

/* ───────── Criar ───────── */

export type WaTemplateFormD4 = {
  mode: "assisted" | "json";
  setMode: (m: "assisted" | "json") => void;
  rawJson: string;
  setRawJson: (v: string) => void;
  name: string;
  setName: (v: string) => void;
  language: string;
  setLanguage: (v: string) => void;
  category: TplCategory;
  setCategory: (v: TplCategory) => void;
  parameterFormat: "POSITIONAL" | "NAMED";
  setParameterFormat: (v: "POSITIONAL" | "NAMED") => void;
  body: string;
  setBody: (v: string) => void;
  headerFormat: TplHeaderFormat;
  onHeaderFormat: (v: TplHeaderFormat) => void;
  headerText: string;
  setHeaderText: (v: string) => void;
  headerMediaUrl: string;
  onHeaderMediaUrl: (v: string) => void;
  headerMediaFileName: string;
  headerMediaUploading: boolean;
  onHeaderMediaFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  footer: string;
  setFooter: (v: string) => void;
  quickTexts: string[];
  setQuickTexts: (v: string[]) => void;
  urlRows: TplUrlRow[];
  setUrlRows: (v: TplUrlRow[]) => void;
  /** Cópia de um template que começa pelos links: eles seguem na frente das respostas rápidas. */
  linksFirst: boolean;
  slots: TplSlot[];
  examples: Record<string, string>;
  setExample: (id: string, v: string) => void;
  crmFields: Record<string, string>;
  setCrmField: (id: string, v: string) => void;
  crmOptions: CrmVariableOption[];
  unsupportedTokens: string[];
  formatMismatch: boolean;
  addSecurityRecommendation: boolean;
  setAddSecurityRecommendation: (v: boolean) => void;
  codeExpirationMinutes: number;
  setCodeExpirationMinutes: (v: number) => void;
  otpType: string;
  setOtpType: (v: string) => void;
  otpButtonText: string;
  setOtpButtonText: (v: string) => void;
  flowEnabled: boolean;
  setFlowEnabled: (v: boolean) => void;
  flows: { name: string; metaFlowId: string }[];
  flowId: string;
  setFlowId: (v: string) => void;
  flowButtonText: string;
  setFlowButtonText: (v: string) => void;
  flowAction: "NAVIGATE" | "DATA_EXCHANGE";
  setFlowAction: (v: "NAVIGATE" | "DATA_EXCHANGE") => void;
};

/**
 * Botões no formato do envio. A Meta exige respostas rápidas juntas e os outros botões juntos, mas aceita
 * qualquer um dos dois grupos na frente. O formulário põe as respostas rápidas primeiro; uma cópia cujo
 * original começa pelos outros botões usa `linksFirst`.
 */
export function tplButtonsOf(p: {
  quickTexts: string[];
  urlRows: TplUrlRow[];
  flow: { id: string; text: string; action: "NAVIGATE" | "DATA_EXCHANGE" } | null;
  linksFirst: boolean;
}): Record<string, unknown>[] {
  const quick = p.quickTexts.filter((t) => t.trim()).map((t) => ({ type: "QUICK_REPLY", text: t.trim() }));
  const others: Record<string, unknown>[] = p.urlRows
    .filter((u) => u.text.trim() && u.url.trim())
    .map((u) => ({ type: "URL", text: u.text.trim(), url: u.url.trim() }));
  if (p.flow?.id.trim()) {
    others.push({
      type: "FLOW",
      text: (p.flow.text.trim() || "Abrir fluxo").slice(0, 25),
      flow_id: p.flow.id.trim(),
      flow_action: p.flow.action,
    });
  }
  return p.linksFirst ? [...others, ...quick] : [...quick, ...others];
}

type BtnRow = { id: number; type: "QUICK_REPLY" | "URL"; label: string; url: string };

export function WaTemplateCreateDialogD4({
  form: f,
  copyOf,
  pending,
  onClose,
  onSubmit,
}: {
  form: WaTemplateFormD4;
  /** Nome do template duplicado, se a janela abriu por "Duplicar". */
  copyOf?: string | null;
  pending: boolean;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const bodyRef = React.useRef<HTMLTextAreaElement | null>(null);
  const isAuth = f.category === "AUTHENTICATION";
  const copyNeedsFile = Boolean(copyOf) && ["IMAGE", "VIDEO", "DOCUMENT"].includes(f.headerFormat) && !f.headerMediaUrl;

  // Uma lista só, como no protótipo; ao mudar, volta para os dois campos que o envio já usa
  // (respostas rápidas primeiro, depois links; ver `tplButtonsOf`).
  const [btns, setBtns] = React.useState<BtnRow[]>(() => {
    const quick = f.quickTexts.filter((t) => t.trim()).map((t, i) => ({ id: i, type: "QUICK_REPLY" as const, label: t, url: "" }));
    const links = f.urlRows
      .filter((u) => u.text.trim() || u.url.trim())
      .map((u, i) => ({ id: 1000 + i, type: "URL" as const, label: u.text, url: u.url }));
    return f.linksFirst ? [...links, ...quick] : [...quick, ...links];
  });
  function saveBtns(next: BtnRow[]) {
    setBtns(next);
    f.setQuickTexts(next.filter((b) => b.type === "QUICK_REPLY").map((b) => b.label));
    f.setUrlRows(next.filter((b) => b.type === "URL").map((b) => ({ text: b.label, url: b.url })));
  }
  const patchBtn = (id: number, patch: Partial<BtnRow>) => saveBtns(btns.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const incomplete = btns.some((b) => !b.label.trim() || (b.type === "URL" && !b.url.trim()));

  function addVariable() {
    const nums = [...f.body.matchAll(/\{\{\s*(?:variavel_)?(\d+)\s*\}\}/g)].map((m) => Number(m[1]));
    const n = (nums.length ? Math.max(...nums) : 0) + 1;
    const tag = f.parameterFormat === "NAMED" && !isAuth ? `{{variavel_${n}}}` : `{{${n}}}`;
    const el = bodyRef.current;
    const a = el?.selectionStart ?? f.body.length;
    const b = el?.selectionEnd ?? a;
    const next = f.body.slice(0, a) + tag + f.body.slice(b);
    if (next.length > MAX_BODY) return;
    f.setBody(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(a + tag.length, a + tag.length);
    });
  }

  const crmLabel = (v: string) => f.crmOptions.find((o) => o.token === v)?.label ?? v;
  const valueOf = (component: "header" | "body", key: string) => {
    const id = f.slots.find((s) => s.component === component && s.key === key)?.id;
    if (!id) return "";
    return (f.examples[id] ?? "").trim() || crmLabel((f.crmFields[id] ?? "").trim());
  };

  const prevQuick: PrevButton[] = btns.filter((b) => b.type === "QUICK_REPLY");
  const prevOthers: PrevButton[] = [
    ...btns.filter((b) => b.type === "URL"),
    ...(f.flowEnabled && f.flowId ? [{ type: "FLOW", label: f.flowButtonText }] : []),
  ];
  const prevButtons: PrevButton[] = isAuth
    ? f.otpButtonText.trim()
      ? [{ type: "OTP", label: f.otpButtonText }]
      : []
    : f.linksFirst
      ? [...prevOthers, ...prevQuick]
      : [...prevQuick, ...prevOthers];

  const more = [
    LANG_PT[f.language] ?? f.language,
    !isAuth && f.headerFormat !== "NONE" ? `cabeçalho: ${HEADER_PT[f.headerFormat].toLowerCase()}` : null,
    !isAuth && f.footer.trim() ? "rodapé" : null,
    !isAuth && f.flowEnabled ? "formulário" : null,
  ].filter(Boolean);

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      busy={pending}
      size="xl"
      className="d4-j2-tpldlg"
      title="Criar template"
      description="A Meta analisa cada template antes de liberar o envio."
      footer={
        <>
          <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} onClick={onClose} disabled={pending}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass variant="primary" type="submit" form="d4-tpl-form" className={formDialogPrimaryClass} disabled={pending}>
            <IconSend className="size-5" aria-hidden />
            {pending ? "Enviando…" : "Enviar para análise"}
          </ButtonGlass>
        </>
      }
    >
      <form
        id="d4-tpl-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        {f.mode === "json" ? (
          <div className="d4-j2-tplstack">
            {copyOf ? (
              <D4Callout tone="info" icon={IconInfoCircle}>
                Cópia de “{copyOf}”. Este template tem partes, ou uma ordem de botões, que o formulário não monta: mude o texto aqui, no JSON, e confira os exemplos antes de enviar.
                {f.rawJson.includes('"header_handle"') ? " O arquivo do cabeçalho não é copiado: a Meta pede um novo código em “header_handle”." : null}
              </D4Callout>
            ) : null}
            <D4Field
              label="Conteúdo do template em JSON"
              hint="Para o que o formulário não monta, como carrossel, pedido de permissão de ligação e botão de ligar. Copie o exemplo da documentação da Meta e troque nomes e códigos."
            >
              <D4Textarea
                className="d4-j2-mono"
                rows={14}
                value={f.rawJson}
                spellCheck={false}
                autoFocus
                onChange={(e) => f.setRawJson(e.target.value)}
              />
            </D4Field>
            <div>
              <button type="button" className="d4-btn d4-j2-add" onClick={() => f.setMode("assisted")}>
                Voltar ao formulário
              </button>
            </div>
          </div>
        ) : (
          <div className="d4-j2-tplgrid">
            <div className="d4-j2-tplstack">
              <div className="d4-j2-grid2">
                <D4Field label="Nome" hint="Minúsculas, números e sublinhado. Não dá para mudar depois.">
                  <D4Input
                    className="d4-j2-mono"
                    value={f.name}
                    placeholder="ex.: lembrete_pagamento"
                    autoComplete="off"
                    spellCheck={false}
                    autoFocus
                    onChange={(e) => f.setName(e.target.value.toLowerCase())}
                  />
                </D4Field>
                <D4Field label="Categoria" hint={CAT_HINT[f.category]}>
                  <D4Select options={CAT_OPTIONS} value={f.category} onValueChange={(v) => f.setCategory(v as TplCategory)} />
                </D4Field>
              </div>

              <div className="d4-j2-tplbodyf">
                <D4Field label={<TextLabel length={f.body.length} />} hint={isAuth ? "Exemplo: {{1}} é o seu código." : undefined}>
                  <D4Textarea
                    ref={bodyRef}
                    rows={5}
                    maxLength={MAX_BODY}
                    value={f.body}
                    aria-description={`${f.body.length} de ${MAX_BODY.toLocaleString("pt-BR")} caracteres`}
                    onChange={(e) => f.setBody(e.target.value)}
                  />
                </D4Field>
                <div>
                  <button type="button" className="d4-btn d4-j2-add" onClick={addVariable}>
                    <IconPlus aria-hidden />
                    Adicionar variável
                  </button>
                </div>
              </div>

              {f.unsupportedTokens.length ? (
                <D4Callout
                  tone="danger"
                  icon={IconAlertCircle}
                  role="status"
                  className="d4-j2-flat"
                  title={`${f.unsupportedTokens.map((t) => `{{${t}}}`).join(", ")} não é variável para a Meta`}
                >
                  O contato receberia esse texto do jeito que está. Use “Adicionar variável” e escolha abaixo o que entra nela.
                </D4Callout>
              ) : null}

              {isAuth ? (
                <fieldset className="d4-j2-fs">
                  <legend className="d4-flabel">Código de verificação</legend>
                  <div className="d4-j2-tplstack">
                    <div className="d4-j2-grid2">
                      <D4Field label="Tipo do botão">
                        <D4Select
                          options={[
                            { value: "COPY_CODE", label: "Copiar o código" },
                            { value: "ONE_TAP", label: "Preencher com um toque" },
                          ]}
                          value={f.otpType}
                          onValueChange={f.setOtpType}
                        />
                      </D4Field>
                      <D4Field label="Texto do botão">
                        <D4Input value={f.otpButtonText} onChange={(e) => f.setOtpButtonText(e.target.value)} />
                      </D4Field>
                    </div>
                    <D4Field label="O código vale por (minutos)">
                      <D4Input
                        type="number"
                        min={1}
                        max={90}
                        value={f.codeExpirationMinutes || ""}
                        placeholder="Sem prazo"
                        onChange={(e) => f.setCodeExpirationMinutes(Number(e.target.value) || 10)}
                      />
                    </D4Field>
                    <D4Checkbox
                      label="Incluir o aviso de segurança da Meta"
                      description="Lembra o contato de não passar o código para ninguém."
                      checked={f.addSecurityRecommendation}
                      onChange={(e) => f.setAddSecurityRecommendation(e.target.checked)}
                    />
                  </div>
                </fieldset>
              ) : (
                <>
                  <fieldset className="d4-j2-fs">
                    <legend className="d4-flabel">Variáveis</legend>
                    {f.slots.length === 0 ? (
                      <p className="d4-fld-hint">
                        Sem variáveis. Use “Adicionar variável” para personalizar com o nome do contato, uma data ou um valor.
                      </p>
                    ) : (
                      <div className="d4-j2-tplstack">
                        {f.formatMismatch ? (
                          <D4Callout tone="warning" className="d4-j2-flat">
                            {f.parameterFormat === "POSITIONAL"
                              ? "Use só números nas variáveis, como {{1}} e {{2}}, ou troque o tipo de variável em Mais opções."
                              : "Use só nomes nas variáveis, como {{nome_curso}}, ou troque o tipo de variável em Mais opções."}
                          </D4Callout>
                        ) : null}
                        {f.slots.map((s) => (
                          <VariableRow
                            key={s.id}
                            slot={s}
                            field={f.crmFields[s.id] ?? ""}
                            example={f.examples[s.id] ?? ""}
                            options={f.crmOptions}
                            onField={(v) => f.setCrmField(s.id, v)}
                            onExample={(v) => f.setExample(s.id, v)}
                          />
                        ))}
                        <p className="d4-fld-hint">
                          O exemplo vai para a Meta na análise e é obrigatório. O campo fica só no CRM e preenche a variável no envio.
                        </p>
                      </div>
                    )}
                  </fieldset>

                  <fieldset className="d4-j2-fs">
                    <legend className="d4-flabel">Botões (opcional)</legend>
                    <div className="d4-j2-tplstack">
                      {btns.map((b, i) => (
                        <div key={b.id} className="d4-j2-btnrow">
                          <D4Select
                            aria-label={`Tipo do botão ${i + 1}`}
                            options={NEW_BTN_OPTIONS}
                            value={b.type}
                            onValueChange={(v) => patchBtn(b.id, { type: v as BtnRow["type"] })}
                          />
                          <D4Input
                            id={`d4-tpl-btn-${b.id}`}
                            aria-label={`Texto do botão ${i + 1}`}
                            placeholder="Texto do botão"
                            maxLength={MAX_BUTTON}
                            value={b.label}
                            onChange={(e) => patchBtn(b.id, { label: e.target.value })}
                          />
                          <button
                            type="button"
                            className="d4-btn"
                            data-variant="icon"
                            aria-label={`Remover botão ${i + 1}`}
                            onClick={() => {
                              saveBtns(btns.filter((x) => x.id !== b.id));
                              document.getElementById("d4-tpl-btn-add")?.focus();
                            }}
                          >
                            <IconTrash aria-hidden />
                          </button>
                          {b.type === "URL" ? (
                            <D4Input
                              className="d4-j2-btnurl"
                              type="url"
                              inputMode="url"
                              aria-label={`Endereço do botão ${i + 1}`}
                              placeholder="https://…"
                              value={b.url}
                              onChange={(e) => patchBtn(b.id, { url: e.target.value })}
                            />
                          ) : null}
                        </div>
                      ))}
                      {incomplete ? <p className="d4-fld-hint">Botão sem texto ou sem endereço não vai no template.</p> : null}
                      <div>
                        <button
                          type="button"
                          id="d4-tpl-btn-add"
                          className="d4-btn d4-j2-add"
                          onClick={() => {
                            const id = Math.max(0, ...btns.map((b) => b.id)) + 1;
                            saveBtns([...btns, { id, type: "QUICK_REPLY", label: "", url: "" }]);
                            requestAnimationFrame(() => document.getElementById(`d4-tpl-btn-${id}`)?.focus());
                          }}
                        >
                          <IconPlus aria-hidden />
                          Adicionar botão
                        </button>
                      </div>
                    </div>
                  </fieldset>
                </>
              )}

              {copyNeedsFile ? (
                <D4Callout tone="info" icon={IconInfoCircle} className="d4-j2-flat">
                  A Meta não devolve o arquivo do cabeçalho: envie de novo o arquivo de exemplo.
                </D4Callout>
              ) : null}
              <D4Section title="Mais opções" summary={more.join(" · ")} headingLevel={3} defaultOpen={copyNeedsFile}>
                <MoreOptions f={f} isAuth={isAuth} />
              </D4Section>
            </div>

            <Preview
              headerFormat={isAuth ? "NONE" : f.headerFormat}
              headerText={f.headerText}
              body={f.body}
              footer={isAuth ? "" : f.footer}
              buttons={prevButtons}
              valueOf={valueOf}
            />
          </div>
        )}
      </form>
    </FormDialog>
  );
}

function VariableRow({
  slot,
  field,
  example,
  options,
  onField,
  onExample,
}: {
  slot: TplSlot;
  field: string;
  example: string;
  options: CrmVariableOption[];
  onField: (v: string) => void;
  onExample: (v: string) => void;
}) {
  const tag = `{{${slot.key}}}`;
  const where = slot.component === "header" ? `${tag} do cabeçalho` : tag;
  const known = options.some((o) => o.token === field);
  return (
    <div className="d4-j2-varrow">
      <span className="d4-j2-vartag">
        <code className="d4-j2-code">{tag}</code>
        {slot.component === "header" ? <span className="d4-meta">Cabeçalho</span> : null}
      </span>
      <D4Select
        aria-label={`O que entra em ${where}`}
        placeholder="Ex.: Nome do contato"
        options={[
          { value: "", label: "Escolher no envio" },
          ...(field && !known ? [{ value: field, label: field, description: "Texto escrito por você" }] : []),
          ...options.map((o) => ({ value: o.token, label: o.label, description: o.hint })),
        ]}
        value={field || null}
        onValueChange={onField}
        searchable
        searchPlaceholder="Buscar campo ou escrever um texto"
        createLabel={(t) => `Usar o texto “${t}”`}
        onCreate={(t) => onField(t)}
      />
      <D4Input
        aria-label={`Exemplo de ${where}`}
        placeholder="Exemplo: Helena"
        autoComplete="off"
        value={example}
        onChange={(e) => onExample(e.target.value)}
      />
    </div>
  );
}

function MoreOptions({ f, isAuth }: { f: WaTemplateFormD4; isAuth: boolean }) {
  const fileRef = React.useRef<HTMLInputElement | null>(null);
  const media = f.headerFormat === "IMAGE" || f.headerFormat === "VIDEO" || f.headerFormat === "DOCUMENT";
  const langs = Object.entries(LANG_PT).map(([value, label]) => ({ value, label }));
  return (
    <div className="d4-j2-more">
      <div className="d4-j2-grid2">
        <D4Field label="Idioma">
          <D4Select
            options={LANG_PT[f.language] || !f.language ? langs : [...langs, { value: f.language, label: f.language }]}
            value={f.language}
            onValueChange={f.setLanguage}
            searchable
            searchPlaceholder="Buscar ou escrever o código"
            createLabel={(t) => `Usar o código “${t}”`}
            onCreate={(t) => f.setLanguage(t.trim())}
          />
        </D4Field>
        {!isAuth ? (
          <D4Field label="Tipo de variável">
            <D4Select
              options={[
                { value: "POSITIONAL", label: "Com número", description: "{{1}}, {{2}}" },
                { value: "NAMED", label: "Com nome", description: "{{nome_curso}}" },
              ]}
              value={f.parameterFormat}
              onValueChange={(v) => f.setParameterFormat(v as "POSITIONAL" | "NAMED")}
            />
          </D4Field>
        ) : null}
      </div>

      {!isAuth ? (
        <>
          <D4Field label="Cabeçalho">
            <D4Select
              options={(Object.keys(HEADER_PT) as TplHeaderFormat[]).map((value) => ({ value, label: HEADER_PT[value] }))}
              value={f.headerFormat}
              onValueChange={(v) => f.onHeaderFormat(v as TplHeaderFormat)}
            />
          </D4Field>
          {f.headerFormat === "TEXT" ? (
            <D4Field label="Texto do cabeçalho" hint="Até 60 caracteres e no máximo uma variável.">
              <D4Input value={f.headerText} autoComplete="off" onChange={(e) => f.setHeaderText(e.target.value)} />
            </D4Field>
          ) : null}
          {media ? (
            <div className="d4-j2-tplbodyf">
              <D4Field
                label="Arquivo de exemplo"
                hint="A Meta pede um exemplo na criação. No envio dá para usar outro arquivo de até 16 MB."
              >
                <D4Input
                  type="url"
                  inputMode="url"
                  value={f.headerMediaUrl}
                  placeholder="Endereço do arquivo, com https://"
                  autoComplete="off"
                  onChange={(e) => f.onHeaderMediaUrl(e.target.value)}
                />
              </D4Field>
              <div className="d4-j2-attach">
                <button type="button" className="d4-btn" disabled={f.headerMediaUploading} onClick={() => fileRef.current?.click()}>
                  <IconPaperclip aria-hidden />
                  {f.headerMediaUploading ? "Enviando…" : f.headerMediaFileName ? "Trocar arquivo" : "Enviar um arquivo"}
                </button>
                {f.headerMediaFileName ? (
                  <span className="d4-j2-attachn" role="status">
                    <span>{f.headerMediaFileName}</span>
                  </span>
                ) : null}
                <input
                  ref={fileRef}
                  type="file"
                  hidden
                  onClick={(e) => {
                    e.currentTarget.value = "";
                  }}
                  onChange={f.onHeaderMediaFile}
                />
              </div>
            </div>
          ) : null}

          <D4Field label="Rodapé" optional>
            <D4Input value={f.footer} autoComplete="off" onChange={(e) => f.setFooter(e.target.value)} />
          </D4Field>

          <div className="d4-j2-tplstack">
            <D4Checkbox
              label="Botão que abre um formulário do WhatsApp"
              description="Usa um Flow já publicado."
              checked={f.flowEnabled}
              onChange={(e) => f.setFlowEnabled(e.target.checked)}
            />
            {f.flowEnabled ? (
              <>
                <D4Field
                  label="Formulário"
                  hint={
                    f.flows.length === 0 ? (
                      <>
                        Nenhum formulário publicado. Publique um em{" "}
                        <Link className="d4-j2-link" href={`${WA_TEMPLATES_HREF}?tab=flows`}>
                          Flows
                        </Link>
                        .
                      </>
                    ) : undefined
                  }
                >
                  <D4Select
                    options={f.flows.map((x) => ({ value: x.metaFlowId, label: x.name, description: `Código ${x.metaFlowId}` }))}
                    value={f.flowId || null}
                    onValueChange={f.setFlowId}
                    placeholder="Escolha o formulário"
                    disabled={f.flows.length === 0}
                  />
                </D4Field>
                <div className="d4-j2-grid2">
                  <D4Field label="Texto do botão">
                    <D4Input value={f.flowButtonText} maxLength={MAX_BUTTON} onChange={(e) => f.setFlowButtonText(e.target.value.slice(0, MAX_BUTTON))} />
                  </D4Field>
                  <D4Field label="Ao tocar no botão">
                    <D4Select
                      options={[
                        { value: "NAVIGATE", label: "Abrir a primeira tela" },
                        { value: "DATA_EXCHANGE", label: "Buscar dados antes de abrir" },
                      ]}
                      value={f.flowAction}
                      onValueChange={(v) => f.setFlowAction(v as "NAVIGATE" | "DATA_EXCHANGE")}
                    />
                  </D4Field>
                </div>
              </>
            ) : null}
          </div>
        </>
      ) : null}

      <div className="d4-j2-tplbodyf">
        <p className="d4-fld-hint">Carrossel, permissão de ligação e botão de ligar são criados colando o JSON da Meta.</p>
        <div>
          <button type="button" className="d4-btn" onClick={() => f.setMode("json")}>
            Criar com JSON
          </button>
        </div>
      </div>
    </div>
  );
}

/* ───────── Abrir (só leitura) ───────── */

type ViewComp = {
  type?: string;
  format?: string;
  text?: string;
  example?: {
    body_text?: string[][];
    header_text?: string[];
    body_text_named_params?: { param_name?: string; example?: string }[];
    header_text_named_params?: { param_name?: string; example?: string }[];
  };
  add_security_recommendation?: boolean;
  code_expiration_minutes?: number;
  buttons?: { type?: string; text?: string; url?: string; phone_number?: string; otp_type?: string; flow_id?: string | number; flow_action?: string }[];
};

function viewOf(row: WaTplRowD4) {
  const all = (Array.isArray(row.components) ? row.components : []).filter((c): c is ViewComp => Boolean(c) && typeof c === "object");
  const by = (t: string) => all.find((c) => (c.type ?? "").toUpperCase() === t);
  const header = by("HEADER");
  const body = by("BODY");
  const footer = by("FOOTER");
  const known = ["HEADER", "BODY", "FOOTER", "BUTTONS"];
  const example = (component: "header" | "body", key: string): string => {
    const ex = (component === "header" ? header : body)?.example;
    const named = component === "header" ? ex?.header_text_named_params : ex?.body_text_named_params;
    const byName = named?.find((p) => p.param_name === key)?.example;
    if (byName) return byName;
    const n = Number(key);
    if (!Number.isInteger(n) || n < 1) return "";
    return (component === "header" ? ex?.header_text?.[n - 1] : ex?.body_text?.[0]?.[n - 1]) ?? "";
  };
  const keys = (component: "header" | "body", text: string): TplSlot[] =>
    [...new Set([...text.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((m) => m[1]))].map((key) => ({ id: `${component}::${key}`, component, key }));
  return {
    headerFormat: header ? (header.format ?? "TEXT").toUpperCase() : "NONE",
    headerText: header?.text ?? "",
    body: body?.text ?? "",
    footer: footer?.text ?? "",
    buttons: (by("BUTTONS")?.buttons ?? []).map((b) => ({
      type: (b.type ?? "").toUpperCase(),
      label: b.text ?? "",
      target: b.url ?? b.phone_number ?? "",
    })),
    // Cabeçalho primeiro, como em "Criar template" e na própria mensagem.
    slots: [...keys("header", header?.text ?? ""), ...keys("body", body?.text ?? "")],
    example,
    others: all.filter((c) => !known.includes((c.type ?? "").toUpperCase())),
  };
}

/** Nome sugerido para a cópia: `<nome>_v2`, ou o próximo número livre. */
export function copyNameOf(name: string, taken: string[]): string {
  const m = /^(.*)_v(\d+)$/.exec(name);
  const base = (m ? m[1] : name).slice(0, 500);
  const used = new Set(taken);
  let n = m ? Number(m[2]) + 1 : 2;
  while (used.has(`${base}_v${n}`)) n += 1;
  return `${base}_v${n}`;
}

/**
 * Conteúdo de um template no formato do "Criar template" (Duplicar). Só preenche; quem envia é a pessoa.
 * O que o formulário não monta igual (botão de ligar, carrossel, botões em outra ordem ou com campos a mais…)
 * vai pelo JSON, para nada sumir nem trocar de lugar na cópia.
 */
export function duplicateOf(row: WaTplRowD4 & { parameter_format?: string }, name: string) {
  const v = viewOf(row);
  const comps = (Array.isArray(row.components) ? row.components : []) as ViewComp[];
  const raw = comps.find((c) => (c?.type ?? "").toUpperCase() === "BUTTONS")?.buttons ?? [];
  const cat = (row.category ?? "").toUpperCase();
  const category: TplCategory = cat in CAT_HINT ? (cat as TplCategory) : "UTILITY";
  const isAuth = category === "AUTHENTICATION";
  const language = row.language || "pt_BR";
  const named = row.parameter_format ? row.parameter_format.toUpperCase() === "NAMED" : v.slots.some((s) => !/^\d+$/.test(s.key));
  const parameterFormat: "NAMED" | "POSITIONAL" = named ? "NAMED" : "POSITIONAL";
  const type = (b: { type?: string }) => (b.type ?? "").toUpperCase();
  const flows = raw.filter((b) => type(b) === "FLOW");
  const otp = raw[0];
  const body = comps.find((c) => (c?.type ?? "").toUpperCase() === "BODY");
  const foot = comps.find((c) => (c?.type ?? "").toUpperCase() === "FOOTER");
  const quickTexts = isAuth ? [] : raw.filter((b) => type(b) === "QUICK_REPLY").map((b) => b.text ?? "");
  const urlRows = isAuth ? [] : raw.filter((b) => type(b) === "URL").map((b) => ({ text: b.text ?? "", url: b.url ?? "" }));
  const flow =
    !isAuth && flows[0]
      ? {
          id: String(flows[0].flow_id ?? ""),
          text: flows[0].text ?? "",
          action: (flows[0].flow_action ?? "").toUpperCase() === "DATA_EXCHANGE" ? ("DATA_EXCHANGE" as const) : ("NAVIGATE" as const),
        }
      : null;
  const linksFirst = !isAuth && raw.length > 0 && type(raw[0]) !== "QUICK_REPLY";
  // Botão a botão, na ordem e com os mesmos campos: o que sairia do formulário é igual ao original?
  const flat = (b: object) =>
    JSON.stringify(
      Object.entries(b)
        .filter(([, x]) => x !== undefined)
        .map(([k, x]) => [k, k === "type" ? String(x).toUpperCase() : String(x)])
        .sort(([a], [b2]) => a.localeCompare(b2)),
    );
  const sameButtons = tplButtonsOf({ quickTexts, urlRows, flow, linksFirst }).map(flat).join() === raw.map(flat).join();
  const fits =
    v.headerFormat in HEADER_PT &&
    v.others.length === 0 &&
    (isAuth
      ? raw.length <= 1 && (!otp?.otp_type || otp.otp_type.toUpperCase() === "COPY_CODE") && !/otp_type=(ONE|ZERO)_TAP/i.test(otp?.url ?? "") && (!foot || foot.code_expiration_minutes !== undefined)
      : // Endereço com variável pede exemplo, que o formulário não tem.
        sameButtons && urlRows.every((u) => !u.url.includes("{{")));
  return {
    json: fits ? null : JSON.stringify({ name, language, category, ...(isAuth ? {} : { parameter_format: parameterFormat }), components: comps }, null, 2),
    name,
    language,
    category,
    parameterFormat,
    body: v.body,
    headerFormat: (v.headerFormat in HEADER_PT ? v.headerFormat : "NONE") as TplHeaderFormat,
    headerText: v.headerFormat === "TEXT" ? v.headerText : "",
    footer: isAuth ? "" : v.footer,
    quickTexts,
    urlRows,
    flow,
    linksFirst,
    otpButtonText: isAuth ? otp?.text : undefined,
    // Autenticação: o que o original não tem fica desligado (0 = sem prazo), em vez do padrão do formulário.
    addSecurityRecommendation: isAuth ? Boolean(body?.add_security_recommendation) : undefined,
    codeExpirationMinutes: isAuth ? (foot?.code_expiration_minutes ?? 0) : undefined,
    examples: Object.fromEntries(v.slots.map((s) => [s.id, v.example(s.component, s.key)])),
    slots: v.slots,
  };
}

export function WaTemplateViewDialogD4({
  row,
  crmFieldOf,
  crmOptions,
  onClose,
}: {
  row: WaTplRowD4;
  crmFieldOf: (component: "header" | "body", key: string) => string;
  crmOptions: CrmVariableOption[];
  onClose: () => void;
}) {
  const v = viewOf(row);
  const st = statusOf(row.status);
  const cat = (row.category ?? "").toUpperCase();
  const pending = st.key === "Em análise";
  const empty = !v.body && !v.headerText && !v.footer && !v.buttons.length;
  const more = [row.language ? (LANG_PT[row.language] ?? row.language) : null, v.headerFormat !== "NONE" ? "cabeçalho" : null, v.footer ? "rodapé" : null].filter(Boolean);

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      size="xl"
      className="d4-j2-tpldlg"
      title={`Template ${row.name}`}
      description="A Meta analisa cada template antes de liberar o envio."
      footer={
        pending ? (
          <ButtonGlass variant="primary" type="button" className={formDialogPrimaryClass} onClick={onClose} autoFocus>
            Fechar
          </ButtonGlass>
        ) : (
          <>
            <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} onClick={onClose}>
              Fechar
            </ButtonGlass>
            <ButtonGlass variant="primary" type="button" className={formDialogPrimaryClass} aria-disabled="true" title={EDIT_PENDING}>
              <IconSend className="size-5" aria-hidden />
              Enviar para análise<span className="d4-sr"> (indisponível)</span>
            </ButtonGlass>
          </>
        )
      }
    >
      {st.key === "Reprovado" ? (
        <D4Callout tone="danger" icon={IconAlertCircle} role="status" title={`Template “${row.name}” reprovado pela Meta`}>
          {reasonOf(row) ?? "Revise o texto conforme as políticas da Meta."} Para trocar o texto, é só duplicar e enviar outro.
        </D4Callout>
      ) : st.key === "Aprovado" ? (
        <D4Callout tone="info" icon={IconInfoCircle}>
          Este template está aprovado. Para trocar o texto, é só duplicar e enviar outro.
        </D4Callout>
      ) : pending ? (
        <D4Callout tone="warning" icon={IconHourglass}>
          {st.label} pela Meta. Dá para ver o conteúdo, mas não para editar até a resposta chegar.
        </D4Callout>
      ) : (
        <D4Callout tone="warning" icon={IconInfoCircle}>
          Status na Meta: {st.label}. Para trocar o texto, é só duplicar e enviar outro.
        </D4Callout>
      )}

      <div className="d4-j2-tplgrid d4-j2-tplview">
        <div className="d4-j2-tplstack">
          <div className="d4-j2-grid2">
            <D4Field label="Nome" hint="O nome não muda depois de criado." disabled>
              <D4Input className="d4-j2-mono" value={row.name} readOnly />
            </D4Field>
            <D4Field label="Categoria" hint={CAT_HINT[cat as TplCategory]} disabled>
              <D4Select
                options={CATEGORY_PT[cat] ? CAT_OPTIONS : [{ value: cat, label: row.category || "Sem categoria" }]}
                value={cat}
                disabled
              />
            </D4Field>
          </div>
          <D4Field label={<TextLabel length={v.body.length} />} disabled>
            <D4Textarea rows={5} value={v.body} readOnly />
          </D4Field>
          {empty ? (
            <p className="d4-fld-hint">
              A Meta não devolveu o texto deste template. Veja o conteúdo no{" "}
              <a className="d4-j2-link" href={META_MANAGER} target="_blank" rel="noopener noreferrer">
                Gestor do WhatsApp
              </a>
              .
            </p>
          ) : null}

          <fieldset className="d4-j2-fs">
            <legend className="d4-flabel">Variáveis</legend>
            {v.slots.length === 0 ? (
              <p className="d4-fld-hint">Sem variáveis.</p>
            ) : (
              <div className="d4-j2-tplstack">
                {v.slots.map((s) => {
                  const tag = `{{${s.key}}}`;
                  const field = crmFieldOf(s.component, s.key);
                  const where = s.component === "header" ? `${tag} do cabeçalho` : tag;
                  return (
                    <div key={s.id} className="d4-j2-varrow">
                      <span className="d4-j2-vartag">
                        <code className="d4-j2-code">{tag}</code>
                        {s.component === "header" ? <span className="d4-meta">Cabeçalho</span> : null}
                      </span>
                      <D4Input
                        aria-label={`O que entra em ${where}`}
                        value={field ? (crmOptions.find((o) => o.token === field)?.label ?? field) : ""}
                        placeholder="Escolhido no envio"
                        disabled
                        readOnly
                      />
                      <D4Input aria-label={`Exemplo de ${where}`} value={v.example(s.component, s.key)} placeholder="Sem exemplo" disabled readOnly />
                    </div>
                  );
                })}
              </div>
            )}
          </fieldset>

          <fieldset className="d4-j2-fs">
            <legend className="d4-flabel">Botões (opcional)</legend>
            {v.buttons.length === 0 ? (
              <p className="d4-fld-hint">Sem botões.</p>
            ) : (
              <div className="d4-j2-tplstack">
                {v.buttons.map((b, i) => (
                  <div key={i} className="d4-j2-btnrow" data-view="">
                    <D4Input aria-label={`Tipo do botão ${i + 1}`} value={BTN_PT[b.type] ?? "Outro"} disabled readOnly />
                    <D4Input aria-label={`Texto do botão ${i + 1}`} value={b.label} disabled readOnly />
                    {b.target ? (
                      <D4Input className="d4-j2-btnurl" aria-label={`Destino do botão ${i + 1}`} value={b.target} disabled readOnly />
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </fieldset>

          <D4Section title="Mais opções" summary={more.join(" · ")} headingLevel={3}>
            <div className="d4-j2-more">
              <D4Field label="Idioma" disabled>
                <D4Input value={row.language ? (LANG_PT[row.language] ?? row.language) : "Não informado"} readOnly />
              </D4Field>
              <D4Field label="Cabeçalho" disabled>
                <D4Input
                  value={v.headerFormat === "TEXT" ? v.headerText : (HEADER_PT[v.headerFormat as TplHeaderFormat] ?? "Outro formato")}
                  readOnly
                />
              </D4Field>
              <D4Field label="Rodapé" disabled>
                <D4Input value={v.footer} placeholder="Sem rodapé" readOnly />
              </D4Field>
              {v.others.length ? (
                <div className="d4-j2-tplstack">
                  {v.others.map((c, i) => (c.text ? <p key={i} className="d4-meta">{c.text}</p> : null))}
                  <p className="d4-fld-hint">
                    Este template tem partes que o CRM não mostra. Veja tudo no{" "}
                    <a className="d4-j2-link" href={META_MANAGER} target="_blank" rel="noopener noreferrer">
                      Gestor do WhatsApp
                    </a>
                    .
                  </p>
                </div>
              ) : null}
            </div>
          </D4Section>
        </div>

        <Preview
          headerFormat={v.headerFormat}
          headerText={v.headerText}
          body={v.body}
          footer={v.footer}
          buttons={v.buttons}
          valueOf={(c, k) => v.example(c, k)}
        />
      </div>
    </FormDialog>
  );
}

/* ───────── Clonar entre canais (só no CRM) ───────── */

export type CloneReportD4 = {
  created?: Array<{ name: string; language: string }>;
  skipped?: Array<{ name: string; language: string }>;
  failed?: Array<{ name: string; language: string; error: string }>;
};

const nf = (n: number) => n.toLocaleString("pt-BR");
const lang = (l: string) => LANG_PT[l] ?? l;

export function WaTemplateCloneDialogD4({
  channels,
  sourceId,
  targetId,
  onSource,
  onTarget,
  report,
  pending,
  onClose,
  onClone,
}: {
  channels: { value: string; label: string }[];
  sourceId: string;
  targetId: string;
  onSource: (v: string) => void;
  onTarget: (v: string) => void;
  report: CloneReportD4 | null;
  pending: boolean;
  onClose: () => void;
  onClone: () => void;
}) {
  const created = report?.created ?? [];
  const failed = report?.failed ?? [];
  const off = pending || !sourceId || !targetId || sourceId === targetId;
  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      size="md"
      title="Clonar entre canais"
      description="Copia todos os templates de um número do WhatsApp para outro. Cada cópia passa por nova análise da Meta."
      footer={
        <>
          <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} onClick={onClose}>
            {report ? "Fechar" : "Cancelar"}
          </ButtonGlass>
          <ButtonGlass variant="primary" type="button" className={formDialogPrimaryClass} disabled={off} onClick={onClone}>
            <IconCopy className="size-5" aria-hidden />
            {pending ? "Clonando…" : "Clonar templates"}
          </ButtonGlass>
        </>
      }
    >
      <div className="d4-j2-qrform">
        <D4Field label="Copiar de">
          <D4Select options={channels} value={sourceId || null} onValueChange={onSource} placeholder="Escolha o número de origem" />
        </D4Field>
        <D4Field label="Para">
          <D4Select
            options={channels.filter((c) => c.value !== sourceId)}
            value={targetId || null}
            onValueChange={onTarget}
            placeholder="Escolha o número de destino"
          />
        </D4Field>
        {report ? (
          <div className="d4-j2-clone" role="status">
            <p className="d4-j2-prevl">
              {nf(created.length)} {created.length === 1 ? "criado" : "criados"} · {nf(report.skipped?.length ?? 0)}{" "}
              {report.skipped?.length === 1 ? "ignorado" : "ignorados"} · {nf(failed.length)} {failed.length === 1 ? "com falha" : "com falhas"}
            </p>
            {failed.length ? (
              <ul className="d4-j2-clonel" data-tone="danger" aria-label="Templates com falha">
                {failed.map((x) => (
                  <li key={`${x.name}-${x.language}`}>
                    <code className="d4-j2-code">{x.name}</code> {lang(x.language)}: {x.error}
                  </li>
                ))}
              </ul>
            ) : null}
            {created.length ? (
              <ul className="d4-j2-clonel" aria-label="Templates criados">
                {created.slice(0, 40).map((x) => (
                  <li key={`${x.name}-${x.language}`}>
                    <code className="d4-j2-code">{x.name}</code> {lang(x.language)}
                  </li>
                ))}
                {created.length > 40 ? <li>e mais {nf(created.length - 40)}</li> : null}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </FormDialog>
  );
}
