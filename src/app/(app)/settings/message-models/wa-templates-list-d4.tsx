"use client";

/**
 * Lista de Templates do WhatsApp na nova interface (protótipo
 * `#/settings/templates-do-whatsapp`): cartão com aviso de reprovado, filtro por
 * status, busca e cartões de template em 2 colunas (nome, categoria · idioma ·
 * variáveis, status, texto com as variáveis, motivo da reprovação, Abrir e ⋯).
 *
 * Dados, mutações e janelas continuam na tela clássica (`whatsapp-templates.tsx`).
 * O que só o CRM tem fica depois dos blocos do protótipo:
 * - canal: seletor discreto na linha do número (subtítulo);
 * - ⋯ do cartão: categoria (filtro extra), "Só liberados para agentes", ocultos,
 *   Clonar entre canais e a documentação da Meta;
 * - ⋯ do template: apelido, agente, copiar ID, ocultar/reexibir, Excluir.
 */
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  IconAlertCircle,
  IconBook2,
  IconCircleCheck,
  IconCircleX,
  IconClipboard,
  IconCopy,
  IconDots,
  IconEye,
  IconEyeOff,
  IconFilter,
  IconHourglass,
  IconPencil,
  IconPlus,
  IconRobot,
  IconSearch,
  IconTemplate,
  IconTrash,
  type Icon,
} from "@tabler/icons-react";

import { D4Menu, D4SettingsCard, D4State } from "@/components/crm/d4";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { formatPhoneText } from "@/components/crm/d4/d4-field-format";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4CfgRefresh, D4CfgSearch, D4CfgSeg, D4CfgToolbar, pendingTitle } from "@/components/crm/d4/d4-config-j2";
import { ButtonGlass } from "@/components/crm/button-glass";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { apiUrl } from "@/lib/api";
import { formatMetaChannelLabel } from "@/lib/meta-whatsapp/meta-cloud-channels";

export type WaTplRowD4 = {
  id: string;
  name: string;
  status: string;
  category?: string;
  sub_category?: string;
  language?: string;
  components?: unknown[];
  quality_score?: { score?: string };
  rejected_reason?: string;
  hiddenInCrm?: boolean;
};

type StatusKey = "Aprovado" | "Em análise" | "Reprovado";
type Filter = "all" | StatusKey;
type Cat = "all" | "UTILITY" | "MARKETING" | "AUTHENTICATION";

const FIX_PENDING = pendingTitle("a API ainda não edita um template na Meta; para corrigir, crie outro");
const AUTO_PENDING = pendingTitle("nenhuma automação usa este template, ou o CRM não conseguiu saber qual");

const DOCS = [
  { label: "API de templates (Meta)", href: "https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/message_templates/" },
  { label: "Componentes do template", href: "https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates/components/" },
  {
    label: "Permissão de ligação",
    href: "https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates/marketing-templates/call-permission-request-message-template",
  },
];

export const CATEGORY_PT: Record<string, string> = { UTILITY: "Utilidade", MARKETING: "Marketing", AUTHENTICATION: "Autenticação" };
export const LANG_PT: Record<string, string> = {
  pt_BR: "Português (BR)",
  pt_PT: "Português (PT)",
  en_US: "Inglês (EUA)",
  en: "Inglês",
  es: "Espanhol",
  es_ES: "Espanhol (ES)",
};
const QUALITY_PT: Record<string, string> = { GREEN: "alta", YELLOW: "média", RED: "baixa" };

/** Status da Meta → os três do protótipo; o resto (Pausado, Desativado…) aparece com o próprio nome em "Todos". */
export function statusOf(s: string): { key: StatusKey | null; label: string; tone: "success" | "warning" | "danger" | "neutral"; icon: Icon } {
  if (s === "APPROVED") return { key: "Aprovado", label: "Aprovado", tone: "success", icon: IconCircleCheck };
  if (s === "PENDING" || s === "PENDING_APPROVAL" || s === "IN_APPEAL")
    return { key: "Em análise", label: s === "IN_APPEAL" ? "Em recurso" : "Em análise", tone: "warning", icon: IconHourglass };
  if (s === "REJECTED") return { key: "Reprovado", label: "Reprovado", tone: "danger", icon: IconCircleX };
  const other: Record<string, string> = { PAUSED: "Pausado", DISABLED: "Desativado", LIMIT_EXCEEDED: "Limite excedido" };
  return { key: null, label: other[s] ?? s, tone: "neutral", icon: IconAlertCircle };
}

function plural(n: number, one: string, other: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : other}`;
}
function norm(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

type Comp = { type?: string; text?: string; example?: { body_text?: string[][] } };
function comps(row: WaTplRowD4): Comp[] {
  return Array.isArray(row.components) ? (row.components as Comp[]) : [];
}
function bodyOf(row: WaTplRowD4): { text: string; examples: string[] } {
  const b = comps(row).find((c) => (c.type ?? "").toUpperCase() === "BODY");
  return { text: b?.text ?? "", examples: b?.example?.body_text?.[0] ?? [] };
}
function varCount(row: WaTplRowD4): number {
  const all = comps(row)
    .map((c) => c.text ?? "")
    .join(" ");
  return new Set(all.match(/\{\{\s*[\w.]+\s*\}\}/g) ?? []).size;
}
export function reasonOf(row: WaTplRowD4): string | null {
  const r = (row.rejected_reason ?? "").trim();
  return !r || /^none$/i.test(r) ? null : r;
}

/** Texto do template com as variáveis realçadas; usa o exemplo enviado à Meta quando existe. */
function TplBody({ text, examples }: { text: string; examples: string[] }) {
  if (!text.trim()) return <span className="d4-j2-ph">Sem texto no corpo.</span>;
  const parts = text.split(/(\{\{\s*[\w.]+\s*\}\})/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\{\{\s*([\w.]+)\s*\}\}$/);
        if (!m) return <React.Fragment key={i}>{part}</React.Fragment>;
        const n = Number(m[1]);
        const ex = Number.isInteger(n) && n > 0 ? examples[n - 1] : undefined;
        return (
          <span key={i} className="d4-j2-var" title={ex ? `Exemplo de ${part}` : undefined}>
            {ex ?? part}
          </span>
        );
      })}
    </>
  );
}

type Usage = { automations?: Array<{ id: string; name: string; active: boolean }> };

/** "Nome · +55 (11) 98765-4321": o rótulo de sempre, com o número na mesma máscara de Canais. */
export const waChannelLabel = (c: Parameters<typeof formatMetaChannelLabel>[0]) =>
  formatMetaChannelLabel({ ...c, phoneNumber: c.phoneNumber ? (formatPhoneText(c.phoneNumber) ?? c.phoneNumber) : c.phoneNumber });

export type WaTemplatesListD4Props = {
  rows: WaTplRowD4[];
  loading: boolean;
  error: string | null;
  fetching: boolean;
  channels: { id: string; label: string }[];
  channelId: string;
  onChannel: (id: string) => void;
  showHidden: boolean;
  hiddenCount: number;
  onToggleHidden: () => void;
  configFor: (id: string) => { label?: string; agentEnabled?: boolean } | undefined;
  onRefresh: () => void;
  onCreate: () => void;
  onClone: (() => void) | null;
  onOpen: (row: WaTplRowD4) => void;
  onDuplicate: (row: WaTplRowD4) => void;
  onSaveLabel: (row: WaTplRowD4, label: string) => void;
  onToggleAgent: (row: WaTplRowD4) => void;
  onCopyId: (row: WaTplRowD4) => void;
  onHide: (row: WaTplRowD4) => void;
  onUnhide: (row: WaTplRowD4) => void;
  onDelete: (row: WaTplRowD4) => void;
};

export function WaTemplatesListD4(p: WaTemplatesListD4Props) {
  const [filter, setFilter] = React.useState<Filter>("all");
  const [cat, setCat] = React.useState<Cat>("all");
  const [agentOnly, setAgentOnly] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [labelRow, setLabelRow] = React.useState<WaTplRowD4 | null>(null);

  const count = (k: StatusKey) => p.rows.filter((r) => statusOf(r.status).key === k).length;
  const catCount = (c: Exclude<Cat, "all">) => p.rows.filter((r) => (r.category ?? "").toUpperCase() === c).length;
  const approved = count("Aprovado");
  const agentCount = p.rows.filter((r) => p.configFor(r.id)?.agentEnabled).length;
  const bad = p.rows.find((r) => r.status === "REJECTED");
  const channel = p.channels.find((c) => c.id === p.channelId);

  // "Ver automação": o CRM sabe quais automações usam o template (mesma consulta de "Ocultar").
  const { data: badUsage } = useQuery({
    queryKey: ["whatsapp-template-usage", bad?.name ?? ""],
    queryFn: async () => {
      const r = await fetch(apiUrl(`/api/whatsapp-template-configs/hidden?name=${encodeURIComponent(bad?.name ?? "")}`));
      if (!r.ok) return null;
      return (await r.json()) as Usage;
    },
    enabled: Boolean(bad?.name),
    staleTime: 60_000,
  });
  const badAuto = badUsage?.automations?.[0] ?? null;

  const q = norm(search.trim());
  const list = p.rows.filter((r) => {
    if (filter !== "all" && statusOf(r.status).key !== filter) return false;
    if (cat !== "all" && (r.category ?? "").toUpperCase() !== cat) return false;
    const cfg = p.configFor(r.id);
    if (agentOnly && !cfg?.agentEnabled) return false;
    if (!q) return true;
    return norm(`${r.name} ${bodyOf(r).text} ${r.category ?? ""} ${CATEGORY_PT[(r.category ?? "").toUpperCase()] ?? ""} ${cfg?.label ?? ""}`).includes(q);
  });
  const extraFilter = cat !== "all" || agentOnly;

  const createBtn = (
    <button type="button" className="d4-btn d4-btn-primary" onClick={p.onCreate} disabled={!p.channelId}>
      <IconPlus aria-hidden />
      Criar template
    </button>
  );

  const catItem = (value: Cat, label: string, n: number) => ({
    label,
    description: plural(n, "template", "templates"),
    radio: true,
    checked: cat === value,
    onSelect: () => setCat(value),
  });

  return (
    <>
      <D4SettingsCard
        icon={IconTemplate}
        title="Templates do WhatsApp"
        meta={
          <span className="d4-j2-tplmeta">
            {plural(p.rows.length, "template", "templates")} · {plural(approved, "aprovado", "aprovados")} pela Meta
            {p.channels.length > 1 ? (
              <>
                {" · "}
                <D4Select
                  aria-label="Número do WhatsApp"
                  className="d4-j2-tplch"
                  options={p.channels.map((c) => ({ value: c.id, label: c.label }))}
                  value={p.channelId}
                  onValueChange={p.onChannel}
                />
              </>
            ) : channel ? (
              ` · ${channel.label}`
            ) : null}
          </span>
        }
        actions={
          <>
            <D4CfgRefresh label="Templates do WhatsApp" onClick={p.onRefresh} busy={p.fetching && !p.loading} />
            <D4Menu
              label="Mais ações de templates"
              menuLabel="Ações de templates"
              icon={IconDots}
              align="end"
              items={[
                {
                  label: "Categoria",
                  description: cat === "all" ? "Todas" : CATEGORY_PT[cat],
                  icon: IconFilter,
                  children: [
                    catItem("all", "Todas", p.rows.length),
                    catItem("UTILITY", "Utilidade", catCount("UTILITY")),
                    catItem("MARKETING", "Marketing", catCount("MARKETING")),
                    catItem("AUTHENTICATION", "Autenticação", catCount("AUTHENTICATION")),
                  ],
                },
                {
                  label: "Só liberados para agentes de IA",
                  description: plural(agentCount, "template liberado", "templates liberados"),
                  icon: IconRobot,
                  checked: agentOnly,
                  onSelect: () => setAgentOnly((v) => !v),
                },
                {
                  label: "Mostrar ocultos no CRM",
                  description: p.hiddenCount ? plural(p.hiddenCount, "template oculto", "templates ocultos") : "Nenhum template oculto",
                  icon: IconEyeOff,
                  checked: p.showHidden,
                  disabled: !p.hiddenCount && !p.showHidden,
                  onSelect: p.onToggleHidden,
                },
                ...(p.onClone
                  ? [{ label: "Clonar entre canais", description: "Copia templates de um número para outro", icon: IconCopy, separated: true, onSelect: p.onClone }]
                  : []),
                {
                  label: "Documentação da Meta",
                  icon: IconBook2,
                  separated: !p.onClone,
                  children: DOCS.map((d) => ({
                    label: d.label,
                    description: "Abre em outra aba",
                    onSelect: () => window.open(d.href, "_blank", "noopener,noreferrer"),
                  })),
                },
              ]}
            />
            {createBtn}
          </>
        }
        foot={
          p.rows.length > 0 ? (
            <p className="d4-meta">
              Templates são necessários para iniciar uma conversa ou responder depois de 24 horas da última mensagem do contato.
            </p>
          ) : undefined
        }
      >
        {bad ? (
          <div className="d4-j2-callout" data-tone="danger" role="status">
            <IconAlertCircle aria-hidden />
            <div className="d4-j2-callb">
              <p className="d4-j2-callt">Template “{bad.name}” reprovado pela Meta</p>
              <p className="d4-j2-callx">
                {badAuto
                  ? `A automação “${badAuto.name}” ${badAuto.active ? "não consegue enviar" : "usa este template"} até ele ser corrigido e aprovado.`
                  : (reasonOf(bad) ?? "Revise o texto conforme as políticas da Meta.")}
              </p>
            </div>
            <div className="d4-j2-calla">
              {badAuto ? (
                <a className="d4-btn" data-variant="ghost" href={`/automations/${encodeURIComponent(badAuto.id)}`}>
                  Ver automação
                </a>
              ) : (
                <button type="button" className="d4-btn" data-variant="ghost" aria-disabled="true" title={AUTO_PENDING} onClick={(e) => e.preventDefault()}>
                  Ver automação<span className="d4-sr"> (indisponível)</span>
                </button>
              )}
              <button type="button" className="d4-btn" aria-disabled="true" title={FIX_PENDING} onClick={(e) => e.preventDefault()}>
                Corrigir<span className="d4-sr"> (indisponível)</span>
              </button>
            </div>
          </div>
        ) : null}

        {p.rows.length > 0 ? (
          <D4CfgToolbar>
            <D4CfgSeg<Filter>
              label="Filtrar por status"
              value={filter}
              onChange={setFilter}
              items={[
                { value: "all", label: "Todos", count: p.rows.length },
                { value: "Aprovado", label: "Aprovados", count: approved },
                { value: "Em análise", label: "Em análise", count: count("Em análise") },
                { value: "Reprovado", label: "Reprovados", count: count("Reprovado") },
              ]}
            />
            <span className="d4-j2-spacer" />
            <D4CfgSearch value={search} onChange={setSearch} placeholder="Buscar template" />
          </D4CfgToolbar>
        ) : null}

        {!p.channelId && !p.loading ? (
          <D4State
            icon={IconTemplate}
            title="Nenhum número do WhatsApp conectado"
            text="Conecte um número da API oficial em Canais para criar e usar templates."
            headingLevel={3}
          />
        ) : p.loading ? (
          <D4State kind="loading" title="Carregando templates…" headingLevel={3} />
        ) : p.error ? (
          <D4State
            kind="error"
            title="Não foi possível falar com a Meta"
            text={p.error}
            headingLevel={3}
            actions={
              <button type="button" className="d4-btn" onClick={p.onRefresh}>
                Tentar de novo
              </button>
            }
          />
        ) : p.rows.length === 0 ? (
          <D4State
            icon={IconTemplate}
            title="Nenhum template ainda"
            text="Templates são mensagens aprovadas pela Meta para iniciar conversas fora da janela de 24 horas."
            headingLevel={3}
            actions={createBtn}
          />
        ) : list.length === 0 ? (
          <D4State
            kind="noresults"
            icon={IconSearch}
            title={q ? `Nada encontrado para “${search.trim()}”` : "Nenhum template neste filtro"}
            text={q ? "Confira a grafia ou limpe a busca para ver todos os templates." : "Troque o filtro para ver os outros templates."}
            headingLevel={3}
            actions={
              <button
                type="button"
                className="d4-btn"
                onClick={() => {
                  setSearch("");
                  setFilter("all");
                  setCat("all");
                  setAgentOnly(false);
                }}
              >
                {q ? "Limpar busca" : "Ver todos"}
              </button>
            }
          />
        ) : (
          <>
            {extraFilter ? (
              <p className="d4-meta d4-j2-tplfilt" role="status">
                Filtro extra: {[cat !== "all" ? CATEGORY_PT[cat] : null, agentOnly ? "liberados para agentes" : null].filter(Boolean).join(" · ")}.{" "}
                <button
                  type="button"
                  className="d4-j2-link"
                  onClick={() => {
                    setCat("all");
                    setAgentOnly(false);
                  }}
                >
                  Tirar filtro
                </button>
              </p>
            ) : null}
            <ul className="d4-j2-tpls">
              {list.map((r) => {
                const st = statusOf(r.status);
                const b = bodyOf(r);
                const n = varCount(r);
                const catLabel = r.category ? (CATEGORY_PT[r.category.toUpperCase()] ?? r.category) : null;
                const lang = r.language ? (LANG_PT[r.language] ?? r.language) : null;
                const cfg = p.configFor(r.id);
                const quality = QUALITY_PT[(r.quality_score?.score ?? "").toUpperCase()];
                const crm = [
                  cfg?.label ? `Apelido: ${cfg.label}` : null,
                  cfg?.agentEnabled ? "Liberado para agentes de IA" : null,
                  quality ? `Qualidade ${quality}` : null,
                  r.hiddenInCrm ? "Oculto no CRM" : null,
                ].filter(Boolean);
                return (
                  <li key={r.id} className="d4-j2-tpl" data-status={st.tone}>
                    <div className="d4-j2-tpltop">
                      <div className="d4-j2-tplt">
                        <h3 className="d4-j2-tpln">
                          <code className="d4-j2-code">{r.name}</code>
                        </h3>
                        <p className="d4-meta">{[catLabel, lang, plural(n, "variável", "variáveis")].filter(Boolean).join(" · ")}</p>
                      </div>
                      <span className="d4-j2-badge" data-tone={st.tone}>
                        <st.icon aria-hidden />
                        {st.label}
                      </span>
                    </div>
                    <p className="d4-j2-tplbody">
                      <TplBody text={b.text} examples={b.examples} />
                    </p>
                    {st.key === "Reprovado" ? (
                      <div className="d4-j2-reason" role="note">
                        <IconAlertCircle aria-hidden />
                        <div>
                          <strong>Template “{r.name}” reprovado pela Meta</strong>
                          <span>{reasonOf(r) ?? "Revise o texto conforme as políticas da Meta."}</span>
                        </div>
                      </div>
                    ) : null}
                    {st.key === "Em análise" ? (
                      <p className="d4-meta d4-j2-tplnote">
                        <IconHourglass aria-hidden />
                        Enviado para a Meta. A resposta costuma chegar em até 24 horas.
                      </p>
                    ) : null}
                    {crm.length ? <p className="d4-meta d4-j2-tplcrm">{crm.join(" · ")}</p> : null}
                    <div className="d4-j2-tplact">
                      {st.key === "Reprovado" ? (
                        <button type="button" className="d4-btn d4-btn-primary" aria-disabled="true" aria-label={`Corrigir e reenviar ${r.name} (indisponível)`} title={FIX_PENDING} onClick={(e) => e.preventDefault()}>
                          <IconPencil aria-hidden />
                          {/* Sem <span>: no celular a regra geral encolheria o botão. */}
                          Corrigir e reenviar
                        </button>
                      ) : (
                        <button type="button" className="d4-btn" onClick={() => p.onOpen(r)}>
                          <IconEye aria-hidden />
                          Abrir<span className="d4-sr"> {r.name}</span>
                        </button>
                      )}
                      <span className="d4-j2-spacer" />
                      <D4Menu
                        label={`Mais ações de ${r.name}`}
                        menuLabel={`Ações de ${r.name}`}
                        icon={IconDots}
                        align="end"
                        items={[
                          ...(st.key === "Reprovado" ? [{ label: "Abrir", icon: IconEye, onSelect: () => p.onOpen(r) }] : []),
                          {
                            label: "Duplicar",
                            description: r.components?.length ? "Abre uma cópia para mudar e enviar" : "A Meta não devolveu o conteúdo",
                            icon: IconCopy,
                            disabled: !r.components?.length,
                            onSelect: () => p.onDuplicate(r),
                          },
                          {
                            label: "Apelido no CRM",
                            description: cfg?.label ? cfg.label : "Nome curto para a equipe achar o template",
                            icon: IconPencil,
                            separated: true,
                            onSelect: () => setLabelRow(r),
                          },
                          {
                            label: "Liberar para agentes de IA",
                            description: r.status === "APPROVED" ? "O agente pode enviar este template" : "Só templates aprovados",
                            icon: IconRobot,
                            checked: Boolean(cfg?.agentEnabled),
                            disabled: r.status !== "APPROVED",
                            onSelect: () => p.onToggleAgent(r),
                          },
                          { label: "Copiar ID da Meta", icon: IconClipboard, onSelect: () => p.onCopyId(r) },
                          r.hiddenInCrm
                            ? { label: "Reexibir no CRM", icon: IconEye, onSelect: () => p.onUnhide(r) }
                            : { label: "Ocultar no CRM", description: "Não mexe na Meta", icon: IconEyeOff, onSelect: () => p.onHide(r) },
                          {
                            label: "Excluir",
                            description: "Remove também na Meta",
                            icon: IconTrash,
                            tone: "danger" as const,
                            separated: true,
                            onSelect: () => p.onDelete(r),
                          },
                        ]}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </D4SettingsCard>

      {labelRow ? (
        <LabelDialogD4
          row={labelRow}
          initial={p.configFor(labelRow.id)?.label ?? ""}
          onClose={() => setLabelRow(null)}
          onSave={(v) => {
            p.onSaveLabel(labelRow, v);
            setLabelRow(null);
          }}
        />
      ) : null}
    </>
  );
}

function LabelDialogD4({ row, initial, onClose, onSave }: { row: WaTplRowD4; initial: string; onClose: () => void; onSave: (v: string) => void }) {
  const [v, setV] = React.useState(initial);
  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      size="sm"
      title="Apelido no CRM"
      description={`Nome curto para ${row.name}. Não muda nada na Meta.`}
      footer={
        <>
          <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} onClick={onClose}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass variant="primary" type="submit" form="d4-tpl-label" className={formDialogPrimaryClass}>
            Salvar
          </ButtonGlass>
        </>
      }
    >
      <form
        id="d4-tpl-label"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(v.trim());
        }}
      >
        <D4Field label="Apelido" optional hint="Vazio, a equipe vê o nome do template.">
          <D4Input value={v} maxLength={80} autoFocus autoComplete="off" onChange={(e) => setV(e.target.value)} />
        </D4Field>
      </form>
    </FormDialog>
  );
}
