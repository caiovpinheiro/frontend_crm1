"use client";

/**
 * "Nova campanha" na nova interface (D4): a primeira página-assistente da D4.
 * Quatro etapas (Público, Mensagem, Agendamento, Revisão) sobre os MESMOS
 * campos, regras e POST da janela clássica (`client-page.tsx`, que guarda o
 * estado e cria). O botão final só cria o RASCUNHO: nada é enviado daqui.
 */
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import * as React from "react";
import Link from "next/link";
import {
  IconArrowLeft,
  IconArrowRight,
  IconBrandWhatsapp,
  IconCalendarTime,
  IconCheck,
  IconCoin,
  IconLayoutList,
  IconLoader2,
  IconUsers,
  IconWorld,
} from "@tabler/icons-react";

import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";

import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { describeFilters } from "@/features/campaigns/describe-filters";
import type {
  AutomationRow,
  CampaignFilters,
  CampaignTemplateComponentsPayload,
  CampaignType,
  ChannelRow,
  SegmentRow,
  TemplateRow,
} from "@/features/campaigns/types";
import { PageTourButton } from "@/features/product-tour";

import {
  CHANNEL_PENDING,
  COST_PENDING,
  isPast,
  shortWhen,
  StepAudience,
  StepMessage,
  StepReview,
  StepSchedule,
  TYPE_OPTIONS,
  languageLabel,
  type ReviewFact,
  type StepErrors,
} from "./new-campaign-d4-steps";

export type D4Audience =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; count: number; sample: { id: string; name: string; phone: string }[] };

type Loadable<T> = { loading: boolean; error: boolean; items: T[]; onRetry: () => void };

export interface NewCampaignD4Props {
  name: string;
  onNameChange: (v: string) => void;
  type: CampaignType;
  onTypeChange: (t: CampaignType) => void;
  channels: Loadable<ChannelRow>;
  /** Canais do tipo exigido que o CRM já sabe estarem desconectados (mesmo dado da lista de Campanhas). */
  downChannels?: ChannelRow[];
  useLastConversationChannel: boolean;
  channelId: string;
  /** Há canal escolhido (ou "último canal"): libera a lista de templates. */
  channelChosen: boolean;
  onChannelChange: (next: { useLast: boolean; channelId: string }) => void;
  audienceMode: "filters" | "segment";
  onAudienceModeChange: (m: "filters" | "segment") => void;
  segments: Loadable<SegmentRow>;
  segmentId: string;
  onSegmentChange: (id: string) => void;
  filters: CampaignFilters;
  onFiltersChange: (update: (f: CampaignFilters) => CampaignFilters) => void;
  options: {
    tags: { id: string; name: string; color?: string }[];
    pipelines: { id: string; name: string; stages: { id: string; name: string }[] }[];
    users: { id: string; name: string }[];
  };
  effectiveFilters: CampaignFilters | null;
  audience: D4Audience;
  onAudienceRetry: () => void;
  templates: Loadable<TemplateRow>;
  selectedTemplate: TemplateRow | null;
  /** `nome|idioma` do template escolhido ("" = nenhum). */
  selectedTemplateKey: string;
  templateName: string;
  templateLanguage: string;
  templateComponents: CampaignTemplateComponentsPayload | null;
  mappingIncomplete: boolean;
  onTemplatePick: (t: TemplateRow) => void;
  onTemplateLanguageChange: (v: string) => void;
  /** O mapeador de variáveis (lógica única, em `template-variable-mapper.tsx`). */
  mapper: (showErrors: boolean) => React.ReactNode;
  automations: Loadable<AutomationRow>;
  automationId: string;
  onAutomationChange: (id: string) => void;
  textContent: string;
  onTextChange: (v: string) => void;
  sendRate: number;
  onSendRateChange: (n: number) => void;
  scheduledAt: string;
  onScheduledAtChange: (v: string) => void;
  pending: boolean;
  error: string | null;
  onCreate: () => void;
}

const STEP_NAMES = ["Público", "Mensagem", "Agendamento", "Revisão"] as const;
const STEP_TITLES = ["Quem vai receber", "O que será enviado", "Quando enviar", "Revise antes de criar"] as const;

type When = "now" | "date";

/** Erros de uma etapa, na ordem em que os campos aparecem (o 1º recebe o foco). */
function validateStep(n: number, p: NewCampaignD4Props, when: When): { key: string; id: string; msg: string }[] {
  const out: { key: string; id: string; msg: string }[] = [];
  if (n === 1) {
    if (!p.name.trim()) {
      out.push({ key: "name", id: "d4cn-name", msg: "Informe o nome da campanha para continuar." });
    }
    if (p.audienceMode === "segment" && !p.segmentId) {
      out.push({ key: "segment", id: "d4cn-segment-first", msg: "Selecione um segmento." });
    }
  } else if (n === 2) {
    if (!p.useLastConversationChannel && !p.channelId) {
      out.push({ key: "channel", id: "d4cn-channel-first", msg: "Selecione um canal de envio." });
    }
    if (p.type === "TEMPLATE") {
      if (!p.templateName) {
        out.push({ key: "template", id: "d4cn-template-first", msg: "Escolha um template aprovado." });
      } else {
        if (!p.templateLanguage.trim()) {
          out.push({ key: "language", id: "d4cn-lang", msg: "Informe o idioma do template." });
        }
        if (p.mappingIncomplete) {
          out.push({ key: "mapping", id: "d4cn-mapping", msg: "Preencha as variáveis do template." });
        }
      }
    } else if (p.type === "TEXT") {
      if (!p.textContent.trim()) {
        out.push({ key: "text", id: "d4cn-text", msg: "Digite a mensagem que será enviada." });
      }
    } else if (!p.automationId) {
      out.push({ key: "automation", id: "d4cn-automation-first", msg: "Selecione uma automação ativa." });
    }
  } else if (n === 3) {
    if (when === "date" && Number.isNaN(new Date(p.scheduledAt).getTime())) {
      out.push({ key: "date", id: "d4cn-date", msg: "Escolha o dia e a hora do envio." });
    }
  }
  return out;
}

function focusId(id: string) {
  const el = document.getElementById(id) ?? document.getElementById(id.replace(/-first$/, ""));
  if (!el) {
    document.getElementById("d4cn-title")?.focus();
    return;
  }
  const target = el.matches("input,select,textarea,button")
    ? el
    : (el.querySelector<HTMLElement>('[aria-invalid="true"]') ??
      el.querySelector<HTMLElement>("input,select,textarea,button"));
  (target ?? el).focus();
  (target ?? el).scrollIntoView?.({ block: "center" });
}

export function NewCampaignD4(p: NewCampaignD4Props) {
  const [step, setStep] = React.useState(1);
  const [reached, setReached] = React.useState(1);
  const [attempted, setAttempted] = React.useState<Record<number, boolean>>({});
  const [when, setWhen] = React.useState<When>(p.scheduledAt ? "date" : "now");
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const [focusReq, setFocusReq] = React.useState<{ n: number; id: string } | null>(null);

  React.useEffect(() => {
    if (focusReq) focusId(focusReq.id);
  }, [focusReq]);

  // Parado na revisão, o horário escolhido pode vencer: o aviso acompanha o relógio.
  React.useEffect(() => {
    if (when !== "date") return;
    const t = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [when]);

  const errorsOf = (n: number): StepErrors => {
    if (!attempted[n]) return {};
    const e: StepErrors = {};
    for (const x of validateStep(n, p, when)) e[x.key] = x.msg;
    return e;
  };

  function requestFocus(id: string) {
    setFocusReq((r) => ({ n: (r?.n ?? 0) + 1, id }));
  }

  /** Vai para a etapa `target`; para a frente, valida cada etapa até ela. */
  function go(target: number) {
    if (target === step) return;
    if (target < step) {
      setStep(target);
      requestFocus("d4cn-title");
      return;
    }
    for (let n = step; n < target; n += 1) {
      const bad = validateStep(n, p, when);
      if (bad.length > 0) {
        setAttempted((a) => ({ ...a, [n]: true }));
        setStep(n);
        requestFocus(bad[0].id);
        return;
      }
    }
    setNowMs(Date.now());
    setStep(target);
    setReached((r) => Math.max(r, target));
    requestFocus("d4cn-title");
  }

  function create() {
    if (p.pending) return;
    for (let n = 1; n <= 3; n += 1) {
      const bad = validateStep(n, p, when);
      if (bad.length > 0) {
        setAttempted((a) => ({ ...a, [n]: true }));
        setStep(n);
        requestFocus(bad[0].id);
        return;
      }
    }
    p.onCreate();
  }

  const tplLabel = p.selectedTemplate ? `${p.selectedTemplate.name} · ${languageLabel(p.templateLanguage) || "sem idioma"}` : p.templateName;
  const segName = p.segments.items.find((s) => s.id === p.segmentId)?.name ?? "";
  const channelName = p.useLastConversationChannel
    ? "Último canal conversado"
    : (p.channels.items.find((c) => c.id === p.channelId)?.name ?? "");
  const autName = p.automations.items.find((a) => a.id === p.automationId)?.name ?? "";
  const count = p.audience.status === "ready" ? p.audience.count : null;
  const countText = count === null ? "" : `${count.toLocaleString("pt-BR")} ${count === 1 ? "contato" : "contatos"}`;
  const audienceLabel =
    p.audienceMode === "segment"
      ? segName
        ? `Segmento ${segName}`
        : "Nenhum segmento"
      : "Filtros";
  const whenText = when === "date" && p.scheduledAt ? shortWhen(p.scheduledAt) : "Ao lançar a campanha";
  const messageText =
    p.type === "TEMPLATE"
      ? tplLabel
        ? `Template ${tplLabel}`
        : ""
      : p.type === "AUTOMATION"
        ? autName
        : p.textContent.trim()
          ? "Texto livre"
          : "";
  const typeLabel = TYPE_OPTIONS.find((o) => o.type === p.type)?.label ?? "";

  const subtitles = [
    countText || "Definir o público",
    p.type === "TEMPLATE"
      ? p.templateName || "Escolher template"
      : p.type === "AUTOMATION"
        ? autName || "Escolher automação"
        : "Texto livre",
    when === "date" && p.scheduledAt ? shortWhen(p.scheduledAt) : "Ao lançar",
    "Conferir e criar",
  ];

  const facts: ReviewFact[] = [
    { label: "Nome", value: p.name.trim() },
    { label: "Canal", value: channelName, chip: true, pending: channelName ? undefined : CHANNEL_PENDING },
    {
      label: "Público",
      value: [audienceLabel, countText].filter(Boolean).join(" · "),
      sub: describeFilters(p.effectiveFilters, p.options) || undefined,
    },
    {
      label: p.type === "AUTOMATION" ? "Automação" : "Mensagem",
      value: messageText,
      approved: p.type === "TEMPLATE" && !!p.selectedTemplate,
      sub: typeLabel ? `Tipo: ${typeLabel}` : undefined,
    },
    { label: "Quando", value: whenText, sub: `${p.sendRate} msgs/s` },
  ];
  const previewTime =
    when === "date" && p.scheduledAt
      ? (/T(\d{2}:\d{2})/.exec(p.scheduledAt)?.[1] ?? "")
      : new Date(nowMs).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  // A nota pede reconexão só quando o canal escolhido está desconectado; o aviso geral continua na revisão.
  const downNow = !p.useLastConversationChannel && (p.downChannels ?? []).some((c) => c.id === p.channelId);

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-tk-page d4-ag-page d4-cn-page min-w-0 overflow-auto">
        <D4PageHeader
          as="header"
          back={{ href: "/campaigns", label: "Campanhas", text: true, className: "d4-k1-back" }}
          title="Nova campanha"
          subtitle={`Etapa ${step} de 4 · ${STEP_NAMES[step - 1]}`}
          globalSearch={<D4Cmdk />}
          tools={<PageTourButton tourId="campaigns-create" size="sm" />}
        />

        <ol className="d4-cn-steps" aria-label="Etapas da campanha">
          {STEP_NAMES.map((label, i) => {
            const n = i + 1;
            const state = n === step ? "current" : n < step ? "done" : "todo";
            const blocked = n > reached;
            return (
              <li key={label}>
                <button
                  type="button"
                  className="d4-cn-step"
                  data-state={state}
                  aria-current={n === step ? "step" : undefined}
                  aria-disabled={blocked ? true : undefined}
                  onClick={() => {
                    if (!blocked) go(n);
                  }}
                >
                  <span className="d4-cn-step-n" aria-hidden>
                    {state === "done" ? <IconCheck /> : n}
                  </span>
                  <span className="d4-cn-step-l">
                    <strong>
                      {state === "done" ? <span className="d4-sr">Concluída: </span> : null}
                      {label}
                    </strong>
                    <span className="d4-meta">{subtitles[i]}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="d4-cn-wz">
          <section className="d4-cn-main" aria-labelledby="d4cn-title">
            <h2 id="d4cn-title" className="d4-cn-title" tabIndex={-1}>
              {STEP_TITLES[step - 1]}
            </h2>

            {step === 1 ? <StepAudience p={p} errors={errorsOf(1)} /> : null}
            {/* Fica montada e só escondida: o mapeador guarda estado próprio e perderia os campos. */}
            <div className="d4-cn-body" hidden={step !== 2}>
              <StepMessage p={p} errors={errorsOf(2)} attempted={!!attempted[2]} />
            </div>
            {step === 3 ? (
              <StepSchedule
                p={p}
                errors={errorsOf(3)}
                when={when}
                nowMs={nowMs}
                onTouch={() => setNowMs(Date.now())}
                onWhenChange={(w) => {
                  setWhen(w);
                  if (w === "now") p.onScheduledAtChange("");
                }}
              />
            ) : null}
            {step === 4 ? <StepReview p={p} facts={facts} time={previewTime} past={when === "date" && isPast(p.scheduledAt, nowMs)} /> : null}

            <div className="d4-cn-foot">
              <div className="d4-cn-foot-l">
              {step === 1 ? (
                <Link href="/campaigns" className="d4-btn">
                  <span>Cancelar</span>
                </Link>
              ) : (
                <button type="button" className="d4-btn" onClick={() => go(step - 1)}>
                  <IconArrowLeft aria-hidden />
                  <span>Voltar</span>
                </button>
              )}
              <button type="button" className="d4-btn" data-variant="ghost" disabled>
                <span>Salvar rascunho</span>
              </button>
              <D4PendingBadge title="Ainda não dá para guardar a campanha pela metade: ela só é criada no último passo, em Criar campanha." />
              </div>
              {step < 4 ? (
                <button
                  type="button"
                  className="d4-btn d4-btn-primary d4-cn-next"
                  data-tour="campaign-create-next"
                  onClick={() => go(step + 1)}
                >
                  <span>Continuar</span>
                  <IconArrowRight aria-hidden />
                </button>
              ) : (
                <>
                <span className="d4-meta d4-cn-why">
                  {downNow ? "Reconecte o WhatsApp para continuar." : "Nada é enviado agora: a campanha é criada como rascunho."}
                </span>
                <button
                  type="button"
                  className="d4-btn d4-btn-primary d4-cn-next"
                  aria-disabled={p.pending ? true : undefined}
                  onClick={create}
                >
                  {p.pending ? <IconLoader2 aria-hidden className="d4-cn-spin animate-spin" /> : null}
                  <span>{p.pending ? "Criando…" : "Criar campanha"}</span>
                </button>
                </>
              )}
            </div>
          </section>

          <aside className="d4-cn-sum" aria-label="Resumo da campanha">
            <h2 className="d4-cn-sum-t">{p.name.trim() || "Campanha sem nome"}</h2>
            <dl>
              <div>
                <dt>
                  <IconUsers aria-hidden /> Público
                </dt>
                <dd>{[audienceLabel, countText].filter(Boolean).join(" · ")}</dd>
              </div>
              <div>
                <dt>
                  <IconLayoutList aria-hidden /> Mensagem
                </dt>
                <dd>{messageText || "Ainda não escolhida"}</dd>
              </div>
              <div>
                <dt>
                  <IconWorld aria-hidden /> Canal
                </dt>
                <dd>{channelName || "Ainda não escolhido"}</dd>
              </div>
              <div>
                <dt>
                  <IconCalendarTime aria-hidden /> Quando
                </dt>
                <dd>{whenText}</dd>
              </div>
              <div>
                <dt>
                  <IconCoin aria-hidden /> Custo estimado
                  {messageText ? <D4PendingBadge title={COST_PENDING} /> : null}
                </dt>
                <dd>{messageText ? "—" : "Depende do template"}</dd>
              </div>
            </dl>
            {p.audienceMode === "filters" && p.effectiveFilters ? (
              <p className="d4-meta">{describeFilters(p.effectiveFilters, p.options)}</p>
            ) : null}
            <p className="d4-cn-chip">
              <IconBrandWhatsapp aria-hidden />
              <span>
                {p.useLastConversationChannel
                  ? "WhatsApp · canal de cada contato"
                  : channelName
                    ? `WhatsApp · ${channelName}`
                    : "WhatsApp · número"}
              </span>
              {!p.useLastConversationChannel && !channelName ? <D4PendingBadge title={CHANNEL_PENDING} /> : null}
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
