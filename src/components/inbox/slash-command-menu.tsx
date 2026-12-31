"use client";

/**
 * Slash Command Menu — quando o operador digita "/" no composer do
 * inbox, este menu aparece listando atalhos de mensagem prontos:
 *
 *   - Modelos internos (`/api/templates`) — texto livre + variáveis dotted-path
 *     (`{{contato.nome}}`, `{{negocio.titulo}}`...) interpoladas client-side.
 *   - Templates WhatsApp (Meta WABA, `/api/whatsapp-template-configs/agent-enabled`)
 *     — disparam o `pendingTemplate` flow existente (preview + variáveis Meta
 *     + envio via Cloud API). Não inserem texto livre porque o canal exige
 *     fluxo aprovado.
 *
 * Quem fica responsável pelo quê:
 *   - `useSlashMenu` (hook abaixo) detecta abertura/fechamento, mantém a
 *     lista filtrada, gerencia índice ativo e aplica seleção. Devolve um
 *     `onKeyDown` que o composer chama ANTES dos handlers de envio/escape;
 *     ele retorna `true` quando consumiu o evento (Up/Down/Enter/Esc enquanto
 *     o menu está aberto).
 *   - `SlashCommandMenu` (componente) é puramente apresentação: recebe
 *     `state` + `onSelectItem`.
 *
 * Compat: o menu só abre quando "/" está no INÍCIO do draft ou após
 * whitespace, e fecha automaticamente assim que o token deixa de
 * existir (ex.: o usuário apaga). Isso preserva o comportamento atual
 * de quem digita "/" no meio de uma URL.
 */

import * as React from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  IconBolt as Bolt,
  IconFileText as FileText,
  IconLoader2 as Loader2,
  IconMessageQuestion as MessageSquareQuote,
          IconMessage2,
  IconClipboardList as ClipboardList,
  IconNote,
  IconPlus,
  IconSearch,
  IconTemplate,
  IconSparkles,
  IconStar,
  IconStarFilled,
  IconX,
} from "@tabler/icons-react";

import { apiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { useUserRole } from "@/hooks/use-user-role";
import { D4State } from "@/components/crm/d4/d4-state";
import { operatorVariableName } from "@/components/crm/d4/d4-template";
import { D4QrGroup, D4QrItem, firstName, templateShortcut } from "@/features/inbox-v2/extras/internal-template-picker-d4";
import {
  InboxPickerDialogD4,
  InboxPickerSearchD4,
  InboxPickerStateD4,
} from "@/features/inbox-v2/extras/inbox-picker-d4";
import {
  interpolateInternalTemplate,
  interpolateInternalTemplateAttachments,
  type InternalTemplateContext,
} from "@/lib/internal-template-variables";
import type { OperatorVariableMeta } from "@/lib/meta-whatsapp/operator-template-variables";
import type { TemplateButtonInfo } from "@/components/automations/template-variables";
import { fetchAgentAutomations } from "@/features/automations-v2/api";
import { applyOutboundPreviewToInboxCaches } from "@/features/inbox-v2/hooks/apply-outbound-inbox-card";

// ─────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────

export type SlashItemKind =
  | "internal-template"
  | "quick-reply"
  | "meta-template"
  | "wa-flow"
  | "automation"
  | "keep";

/** Metadados de destaque (favorito / uso) anexados a qualquer item. */
type SlashItemHighlight = {
  /** Marcado como favorito pelo agente (persistido por-usuário). */
  favorite?: boolean;
  /** Quantas vezes ESTE agente já usou o item (ordena os "mais usados"). */
  useCount?: number;
};

export type SlashItem = SlashItemHighlight &
  (   | {
      kind: "internal-template";
      id: string;
      name: string;
      content: string;
      category: string | null;
      channelType: string | null;
      mediaUrl: string | null;
      mediaType: string | null;
      mediaName: string | null;
      attachments?: InternalAttachment[] | null;
    }
  | {
      kind: "quick-reply";
      id: string;
      name: string;
      content: string;
      category: string | null;
      attachmentUrl: string | null;
    }
  | {
      kind: "meta-template";
      id: string;
      name: string;
      label: string;
      bodyPreview: string;
      headerPreview?: string;
      category: string | null;
      language: string;
      hasButtons: boolean;
      buttonTypes: string[];
      hasVariables: boolean;
      flowAction: string | null;
      flowId: string | null;
      operatorVariables: OperatorVariableMeta[] | null;
      /**
       * Botões na ordem do template. Sem eles o painel de envio não pede o
       * final do link de um botão URL dinâmico e a Meta recusa (131008).
       */
      buttons?: TemplateButtonInfo[] | null;
    }
  | {
      kind: "wa-flow";
      id: string;
      name: string;
    }
  | {
      kind: "automation";
      id: string;
      name: string;
      description: string | null;
      messagePreview: string | null;
      stepCount: number;
      category: string;
      categoryLabel: string;
    }
  | {
      kind: "keep";
      id: string;
      name: string;
      content: string;
    } );

export type SlashSelectionResult =
  | { kind: "insert-text"; text: string }
  | { kind: "open-meta-template"; item: Extract<SlashItem, { kind: "meta-template" }> };

// ─────────────────────────────────────────────────────────────────
// Detecção de "/" no draft
// ─────────────────────────────────────────────────────────────────

/**
 * Verifica se a posição do cursor está dentro de um token "/...".
 * Retorna `{ start, end, query }` se sim, `null` se não.
 *
 *   - "/abc|"          → { start: 0, end: 4, query: "abc" }
 *   - "oi /abc|"       → { start: 3, end: 7, query: "abc" }
 *   - "url://foo|"     → null  (depois de letra+":" não conta como atalho)
 *   - "  /  "          → null  (espaço quebra o token)
 */
export function detectSlashTokenAt(
  text: string,
  cursorPos: number,
): { start: number; end: number; query: string } | null {
  if (cursorPos < 1 || cursorPos > text.length) return null;
  // Walk backwards finding the slash that opens the token.
  let start = -1;
  for (let i = cursorPos - 1; i >= 0; i--) {
    const ch = text[i];
    if (ch === "/") {
      // Verifica se o caractere anterior é início ou whitespace.
      const prev = i === 0 ? "" : text[i - 1];
      if (i === 0 || /\s/.test(prev)) {
        start = i;
        break;
      }
      return null;
    }
    if (/\s/.test(ch)) {
      // Quebrou o token sem achar "/".
      return null;
    }
  }
  if (start === -1) return null;
  // Walk forward from cursor pra achar o fim do token (até whitespace).
  let end = cursorPos;
  while (end < text.length && !/\s/.test(text[end])) end++;
  const query = text.slice(start + 1, end);
  return { start, end, query };
}

// ─────────────────────────────────────────────────────────────────
// Fetchers
// ─────────────────────────────────────────────────────────────────

type InternalAttachment = {
  url: string;
  name?: string | null;
  mimeType?: string | null;
  messageBefore?: string | null;
};

type InternalRow = {
  id: string;
  name: string;
  content: string;
  category: string | null;
  language?: string;
  status?: string;
  channelType: string | null;
  mediaUrl?: string | null;
  mediaType?: string | null;
  mediaName?: string | null;
  /** Multi-anexo (com messageBefore opcional a partir do 2º). */
  attachments?: InternalAttachment[] | null;
};
type QuickReplyRow = {
  id: string;
  title: string;
  content: string;
  attachmentUrl?: string | null;
  group?: { name?: string | null } | null;
};
type MetaRow = {
  id: string;
  metaTemplateId: string;
  metaTemplateName: string;
  label: string;
  agentEnabled?: boolean;
  language: string;
  category: string | null;
  bodyPreview: string;
  headerPreview?: string;
  hasButtons?: boolean;
  hasVariables?: boolean;
  buttonTypes?: string[];
  flowAction?: string | null;
  flowId?: string | null;
  operatorVariables?: OperatorVariableMeta[] | null;
  buttons?: TemplateButtonInfo[] | null;
};

async function fetchInternalTemplates(): Promise<InternalRow[]> {
  const r = await fetch(apiUrl("/api/templates"));
  if (!r.ok) return [];
  const data = await r.json().catch(() => []);
  return Array.isArray(data) ? data : [];
}

async function fetchMetaTemplates(channelId?: string | null): Promise<MetaRow[]> {
  const qs = channelId?.trim()
    ? `?channelId=${encodeURIComponent(channelId.trim())}`
    : "";
  const r = await fetch(apiUrl(`/api/whatsapp-template-configs/agent-enabled${qs}`));
  if (!r.ok) return [];
  const data = await r.json().catch(() => []);
  return Array.isArray(data) ? data : [];
}

async function fetchQuickReplies(): Promise<QuickReplyRow[]> {
  const r = await fetch(apiUrl("/api/settings/quick-replies"));
  if (!r.ok) return [];
  const data = await r.json().catch(() => []);
  const list = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
  return list as QuickReplyRow[];
}

type PublishedFlowRow = {
  id: string;
  shortId?: string | null;
  name: string;
};

async function fetchPublishedFlows(): Promise<PublishedFlowRow[]> {
  const r = await fetch(apiUrl("/api/whatsapp-flow-definitions/published"));
  if (!r.ok) return [];
  const data = await r.json().catch(() => []);
  return Array.isArray(data) ? (data as PublishedFlowRow[]) : [];
}

async function sendWaFlowRequest(
  conversationId: string,
  flowDefinitionId: string,
): Promise<{ reopenedConversationId?: string }> {
  const res = await fetch(apiUrl(`/api/conversations/${conversationId}/flow`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ flowDefinitionId }),
  });
  const json = (await res.json().catch(() => ({}))) as {
    message?: string;
    reopenedConversationId?: string;
  };
  if (!res.ok) {
    throw new Error(typeof json?.message === "string" ? json.message : "Falha ao enviar formulário");
  }
  return { reopenedConversationId: json.reopenedConversationId };
}

/**
 * Dispara uma automação manual na conversa atual — mesmo mecanismo do
 * `AgentAutomationPickerModal` (POST /api/automations/:id/run com
 * contactId + conversationId). Usado quando o operador escolhe um item
 * da seção "Automações" no menu "/".
 */
async function runAutomationRequest(
  automationId: string,
  payload: { contactId: string; conversationId?: string | null; dealId?: string | null },
): Promise<{ automationName?: string }> {
  const res = await fetch(apiUrl(`/api/automations/${automationId}/run`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contactId: payload.contactId,
      conversationId: payload.conversationId ?? undefined,
      dealId: payload.dealId ?? undefined,
    }),
  });
  const json = (await res.json().catch(() => ({}))) as {
    automationName?: string;
    message?: string;
  };
  if (!res.ok) {
    throw new Error(typeof json?.message === "string" ? json.message : "Falha ao executar");
  }
  return { automationName: json.automationName };
}

// ─────────────────────────────────────────────────────────────────
// Busca (accent-insensitive) e preferências do agente (favoritos + uso)
// ─────────────────────────────────────────────────────────────────

/** Normaliza para busca accent-insensitive (igual ao resto do app). */
function normalizeSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Título exibido/pesquisável de um item (meta usa label, senão o name). */
function slashItemTitle(item: SlashItem): string {
  return item.kind === "meta-template" ? item.label || item.name : item.name;
}

/** Tipos de item que suportam favorito/uso (automação fica de fora). */
type ShortcutKind = "internal-template" | "quick-reply" | "meta-template";

const SHORTCUT_KINDS: ReadonlySet<SlashItemKind> = new Set<SlashItemKind>([
  "internal-template",
  "quick-reply",
  "meta-template",
]);

type ShortcutRow = {
  itemKind: string;
  itemId: string;
  favorite: boolean;
  useCount: number;
};

type ShortcutPref = { favorite: boolean; useCount: number };

/** Chave estável no mapa de preferências. */
function shortcutKey(kind: SlashItemKind, id: string): string {
  return `${kind}:${id}`;
}

type FavoriteKeep = { id: string; title: string; plainText: string };

async function fetchFavoriteKeeps(): Promise<FavoriteKeep[]> {
  const r = await fetch(apiUrl("/api/keeps?folder=notes&favorite=1"), { credentials: "include" });
  if (!r.ok) return [];
  const data = await r.json().catch(() => ({}));
  return Array.isArray(data?.items) ? (data.items as FavoriteKeep[]) : [];
}

function isKeepsQuery(query: string): boolean {
  const q = normalizeSearch(query);
  return q === "keeps" || q === "keep";
}

async function fetchAgentShortcuts(): Promise<ShortcutRow[]> {
  const r = await fetch(apiUrl("/api/slash-shortcuts"));
  if (!r.ok) return [];
  const data = await r.json().catch(() => ({}));
  const list = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
  return list as ShortcutRow[];
}

async function postAgentShortcut(payload: {
  action: "favorite" | "use";
  itemKind: ShortcutKind;
  itemId: string;
  favorite?: boolean;
}): Promise<ShortcutRow | null> {
  const r = await fetch(apiUrl("/api/slash-shortcuts"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!r.ok) return null;
  return (await r.json().catch(() => null)) as ShortcutRow | null;
}

// ─────────────────────────────────────────────────────────────────
// Hook de estado
// ─────────────────────────────────────────────────────────────────

export type SlashMenuState = {
  open: boolean;
  /** Query EFETIVA aplicada ao filtro (campo da modal ou token "/..."). */
  query: string;
  /** Texto cru digitado no campo de busca da modal (controlado). */
  search: string;
  /** Lista plana já filtrada/ordenada que o componente renderiza. */
  items: SlashItem[];
  activeIndex: number;
  isLoading: boolean;
  /** Estado isolado da seção "Automações" (degradação graciosa). */
  automations: {
    /** Seção só aparece quando há conversa + contato. */
    visible: boolean;
    isLoading: boolean;
    isError: boolean;
  };
};

export type UseSlashMenuOptions = {
  draft: string;
  setDraft: (next: string) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  /** Contexto pra interpolação dos modelos internos. */
  templateContext?: InternalTemplateContext;
  /** Disparado quando o operador escolhe um template Meta — pai abre o flow. */
  onPickMetaTemplate: (item: Extract<SlashItem, { kind: "meta-template" }>) => void;
  /**
   * Quando fornecido, SUBSTITUI a ação padrão de selecionar um item
   * (inserir texto / abrir flow). O hook só remove o token "/..." do draft
   * e delega TODO o resto ao consumidor — usado pelo composer v2 para
   * ENVIAR direto o modelo/template. Aplica-se tanto a clique quanto a
   * teclado (Enter/Tab), mantendo o comportamento consistente.
   */
  onSelectOverride?: (item: SlashItem) => void;
  /**
   * Chamado quando o item escolhido tem mídia anexada (modelo interno ou
   * mensagem rápida). O composer usa isso para "encostar" o anexo que será
   * enviado junto com o texto no envio. Ignorado quando `onSelectOverride`
   * está definido (esse caminho cuida do envio por conta própria).
   */
  onInsertMedia?: (
    media:
      | {
          url: string;
          name: string | null;
          mimeType?: string | null;
          messageBefore?: string | null;
        }
      | Array<{
          url: string;
          name: string | null;
          mimeType?: string | null;
          messageBefore?: string | null;
        }>,
  ) => void;
  /**
   * Conversa/contato atuais — necessários para a seção "Automações".
   * Quando ausentes, a seção fica oculta (não dá pra disparar automação
   * sem saber em qual contato/conversa aplicar).
   */
  conversationId?: string | null;
  contactId?: string | null;
  /** Negócio aberto na tela, enviado no disparo manual. */
  dealId?: string | null;
  /** Canal Cloud API — filtra templates Meta da WABA correta. */
  channelId?: string | null;
  /** Desliga totalmente o atalho (ex.: modo nota, anexo pendente). */
  disabled?: boolean;
  /**
   * Templates Meta e WhatsApp Flows. `false` em canais sem WhatsApp
   * (ex.: Webchat) — some do menu e nem busca. Default `true`.
   */
  whatsappFeatures?: boolean;
  /**
   * Canal aceita anexos. `false` (ex.: Webchat) esconde modelos internos e
   * mensagens rápidas com mídia — o visitante veria uma bolha vazia. Default `true`.
   */
  mediaEnabled?: boolean;
};

/** Modelo interno / mensagem rápida que leva arquivo junto. */
export function slashRowHasMedia(row: {
  mediaUrl?: string | null;
  attachments?: InternalAttachment[] | null;
  attachmentUrl?: string | null;
}): boolean {
  if (typeof row.mediaUrl === "string" && row.mediaUrl.trim()) return true;
  if (typeof row.attachmentUrl === "string" && row.attachmentUrl.trim()) return true;
  return (
    Array.isArray(row.attachments) &&
    row.attachments.some((a) => typeof a?.url === "string" && a.url.trim() !== "")
  );
}

export function useSlashMenu({
  draft,
  setDraft,
  textareaRef,
  templateContext,
  onPickMetaTemplate,
  onSelectOverride,
  onInsertMedia,
  conversationId,
  contactId,
  dealId,
  channelId,
  disabled = false,
  whatsappFeatures = true,
  mediaEnabled = true,
}: UseSlashMenuOptions) {
  const [open, setOpen] = React.useState(false);
  const [token, setToken] = React.useState<{ start: number; end: number; query: string } | null>(
    null,
  );
  const [activeIndex, setActiveIndex] = React.useState(0);
  // Texto digitado NO campo de busca da modal. Fonte de verdade da busca
  // quando preenchido; senão cai no token "/..." do composer (os dois
  // caminhos filtram a mesma lista — ver `effectiveQuery`).
  const [search, setSearch] = React.useState("");
  const queryClient = useQueryClient();

  const queriesEnabled = open && !disabled;

  const internalsQ = useQuery({
    queryKey: ["slash-internal-templates"],
    queryFn: fetchInternalTemplates,
    enabled: queriesEnabled,
    staleTime: 60_000,
  });
  const metasQ = useQuery({
    queryKey: ["slash-meta-templates", channelId ?? "default"],
    queryFn: () => fetchMetaTemplates(channelId),
    enabled: queriesEnabled && whatsappFeatures,
    staleTime: 60_000,
  });
  const quickRepliesQ = useQuery({
    queryKey: ["slash-quick-replies"],
    queryFn: fetchQuickReplies,
    enabled: queriesEnabled,
    staleTime: 60_000,
  });
  const flowsQ = useQuery({
    queryKey: ["slash-published-flows"],
    queryFn: fetchPublishedFlows,
    enabled: queriesEnabled && whatsappFeatures,
    staleTime: 60_000,
  });

  // Preferências do agente (favoritos + contador de uso) para destacar/ordenar.
  const shortcutsQ = useQuery({
    queryKey: ["slash-shortcuts"],
    queryFn: fetchAgentShortcuts,
    enabled: queriesEnabled,
    staleTime: 30_000,
  });
  const shortcutMap = React.useMemo(() => {
    const m = new Map<string, ShortcutPref>();
    for (const s of shortcutsQ.data ?? []) {
      if (!SHORTCUT_KINDS.has(s.itemKind as SlashItemKind)) continue;
      m.set(shortcutKey(s.itemKind as SlashItemKind, s.itemId), {
        favorite: !!s.favorite,
        useCount: Number(s.useCount) || 0,
      });
    }
    return m;
  }, [shortcutsQ.data]);

  // Automações só fazem sentido com conversa + contato definidos (o run
  // precisa dos dois). Sem eles a seção fica oculta.
  const automationsVisible = !!conversationId && !!contactId;
  const automationsEnabled = queriesEnabled && automationsVisible;
  const automationsQ = useQuery({
    queryKey: ["slash-agent-automations"],
    queryFn: fetchAgentAutomations,
    enabled: automationsEnabled,
    staleTime: 0,
    refetchOnMount: "always",
  });

  // Busca unificada: o campo da modal tem prioridade; sem ele, usa o
  // token "/..." do composer. Accent-insensitive, prioriza TÍTULO.
  const effectiveQuery = (search.trim() || token?.query || "").trim();
  const keepsMode = isKeepsQuery(effectiveQuery);
  const keepsQ = useQuery({
    queryKey: ["slash-favorite-keeps"],
    queryFn: fetchFavoriteKeeps,
    enabled: queriesEnabled && keepsMode,
    staleTime: 0,
  });

  const isLoading = keepsMode
    ? queriesEnabled && keepsQ.isLoading
    : queriesEnabled &&
      (internalsQ.isLoading || metasQ.isLoading || quickRepliesQ.isLoading || flowsQ.isLoading);

  const items = React.useMemo<SlashItem[]>(() => {
    const q = normalizeSearch(effectiveQuery);
    if (keepsMode) {
      return (keepsQ.data ?? []).map((note) => {
        const body = (note.plainText ?? "").trim();
        const title = (note.title ?? "").trim() || body.split("\n")[0] || "Nota sem título";
        return {
          kind: "keep" as const,
          id: note.id,
          name: title,
          content: body || title,
        };
      });
    }
    // `title` = casa no título (peso alto); `sec` = descrição/preview/categoria.
    const hitTitle = (s: string) => q === "" ? false : normalizeSearch(s).includes(q);
    const hitSec = (s: string) => q === "" ? false : normalizeSearch(s).includes(q);
    const pref = (kind: SlashItemKind, id: string): ShortcutPref =>
      shortcutMap.get(shortcutKey(kind, id)) ?? { favorite: false, useCount: 0 };

    const out: SlashItem[] = [];

    for (const t of internalsQ.data ?? []) {
      if (!mediaEnabled && slashRowHasMedia(t)) continue;
      const title = t.name;
      if (q === "" || hitTitle(title) || hitSec(t.content) || hitSec(t.category ?? "")) {
        const p = pref("internal-template", t.id);
        out.push({
          kind: "internal-template",
          id: t.id,
          name: t.name,
          content: t.content,
          category: t.category,
          channelType: t.channelType,
          mediaUrl: t.mediaUrl ?? null,
          mediaType: t.mediaType ?? null,
          mediaName: t.mediaName ?? null,
          attachments: Array.isArray(t.attachments) ? t.attachments : null,
          favorite: p.favorite,
          useCount: p.useCount,
        });
      }
    }

    for (const q2 of quickRepliesQ.data ?? []) {
      if (!mediaEnabled && slashRowHasMedia(q2)) continue;
      const title = q2.title;
      if (q === "" || hitTitle(title) || hitSec(q2.content) || hitSec(q2.group?.name ?? "")) {
        const p = pref("quick-reply", q2.id);
        out.push({
          kind: "quick-reply",
          id: q2.id,
          name: q2.title,
          content: q2.content,
          category: q2.group?.name ?? null,
          attachmentUrl: q2.attachmentUrl ?? null,
          favorite: p.favorite,
          useCount: p.useCount,
        });
      }
    }

    for (const m of whatsappFeatures ? (metasQ.data ?? []) : []) {
      const name = m.label || m.metaTemplateName;
      if (q === "" || hitTitle(name) || hitSec(m.bodyPreview ?? "") || hitSec(m.category ?? "")) {
        const p = pref("meta-template", m.metaTemplateId);
        out.push({
          kind: "meta-template",
          id: m.metaTemplateId,
          name: m.metaTemplateName,
          label: m.label,
          bodyPreview: m.bodyPreview ?? "",
          headerPreview: m.headerPreview ?? "",
          category: m.category,
          language: m.language,
          hasButtons: m.hasButtons === true,
          buttonTypes: Array.isArray(m.buttonTypes)
            ? m.buttonTypes.filter((x): x is string => typeof x === "string")
            : [],
          hasVariables: m.hasVariables === true,
          flowAction: m.flowAction ?? null,
          flowId: m.flowId ?? null,
          operatorVariables: Array.isArray(m.operatorVariables) ? m.operatorVariables : null,
          buttons: Array.isArray(m.buttons) ? m.buttons : null,
          favorite: p.favorite,
          useCount: p.useCount,
        });
      }
    }

    for (const f of whatsappFeatures ? (flowsQ.data ?? []) : []) {
      const title = f.name;
      if (q === "" || hitTitle(title)) {
        out.push({
          kind: "wa-flow",
          id: f.id,
          name: f.name,
        });
      }
    }

    if (automationsEnabled) {
      for (const a of automationsQ.data?.items ?? []) {
        if (
          q === "" ||
          hitTitle(a.name) ||
          hitSec(a.description ?? "") ||
          hitSec(a.messagePreview ?? "")
        ) {
          out.push({
            kind: "automation",
            id: a.id,
            name: a.name,
            description: a.description,
            messagePreview: a.messagePreview,
            stepCount: a.stepCount,
            category: a.category,
            categoryLabel: a.categoryLabel,
          });
        }
      }
    }

    // Ordenação/destaque. `Destaques` (favoritos + mais usados) vão para o
    // topo; o resto mantém o agrupamento por tipo (KIND_ORDER). Dentro de
    // cada bucket, quem casa no TÍTULO vem antes de quem só casou em
    // descrição/preview (busca "primariamente por título").
    const titleRank = (it: SlashItem): number => {
      if (q === "") return 0;
      return hitTitle(slashItemTitle(it)) ? 0 : 1;
    };
    const isDestaque = (it: SlashItem): boolean =>
      SHORTCUT_KINDS.has(it.kind) && (!!it.favorite || (it.useCount ?? 0) > 0);

    const destaque: SlashItem[] = [];
    const rest: SlashItem[] = [];
    for (const it of out) (isDestaque(it) ? destaque : rest).push(it);

    destaque.sort(
      (a, b) =>
        (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) ||
        (b.useCount ?? 0) - (a.useCount ?? 0) ||
        titleRank(a) - titleRank(b),
    );
    rest.sort(
      (a, b) =>
        KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
        titleRank(a) - titleRank(b),
    );

    return [...destaque, ...rest];
  }, [
    internalsQ.data,
    metasQ.data,
    quickRepliesQ.data,
    flowsQ.data,
    whatsappFeatures,
    mediaEnabled,
    automationsQ.data,
    automationsEnabled,
    effectiveQuery,
    shortcutMap,
    keepsMode,
    keepsQ.data,
  ]);

  // Reset activeIndex sempre que a query muda — sem isso o índice
  // pode cair fora do range da nova lista.
  React.useEffect(() => {
    setActiveIndex(0);
  }, [effectiveQuery, items.length]);

  // Ao fechar a modal, limpa a busca digitada no campo — senão ela
  // persistiria e filtraria a próxima abertura de forma inesperada.
  React.useEffect(() => {
    if (!open) setSearch("");
  }, [open]);

  // Recalcula token sempre que `draft` muda. Isso roda também quando o
  // componente monta com texto pré-existente (paste, restore de draft, etc.).
  const recompute = React.useCallback(() => {
    if (disabled) {
      if (open) setOpen(false);
      setToken(null);
      return;
    }
    const el = textareaRef.current;
    const cursor = el?.selectionStart ?? draft.length;
    const found = detectSlashTokenAt(draft, cursor);
    if (found) {
      setToken(found);
      if (!open) setOpen(true);
    } else {
      setToken(null);
      if (open) setOpen(false);
    }
  }, [draft, textareaRef, disabled, open]);

  // Hook chama recompute em todo render — barato (string scan curto).
  React.useEffect(() => {
    recompute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, disabled]);

  const close = React.useCallback(() => {
    setOpen(false);
    setToken(null);
    setSearch("");
  }, []);

  // Incrementa o contador de uso do item (favoritos/mais usados). Otimista
  // no cache do react-query + POST; o servidor é a fonte final via refetch.
  const recordUsage = React.useCallback(
    (kind: SlashItemKind, id: string) => {
      if (!SHORTCUT_KINDS.has(kind)) return;
      queryClient.setQueryData<ShortcutRow[]>(["slash-shortcuts"], (old) => {
        const list = Array.isArray(old) ? [...old] : [];
        const idx = list.findIndex((s) => s.itemKind === kind && s.itemId === id);
        if (idx >= 0) list[idx] = { ...list[idx], useCount: (list[idx].useCount ?? 0) + 1 };
        else list.push({ itemKind: kind, itemId: id, favorite: false, useCount: 1 });
        return list;
      });
      void postAgentShortcut({ action: "use", itemKind: kind as ShortcutKind, itemId: id })
        .then(() => queryClient.invalidateQueries({ queryKey: ["slash-shortcuts"] }))
        .catch(() => queryClient.invalidateQueries({ queryKey: ["slash-shortcuts"] }));
    },
    [queryClient],
  );

  // Marca/desmarca favorito (otimista + POST). Ignora automações.
  const toggleFavorite = React.useCallback(
    (item: SlashItem) => {
      if (!SHORTCUT_KINDS.has(item.kind)) return;
      const kind = item.kind;
      const id = item.id;
      const nextFav = !item.favorite;
      queryClient.setQueryData<ShortcutRow[]>(["slash-shortcuts"], (old) => {
        const list = Array.isArray(old) ? [...old] : [];
        const idx = list.findIndex((s) => s.itemKind === kind && s.itemId === id);
        if (idx >= 0) list[idx] = { ...list[idx], favorite: nextFav };
        else list.push({ itemKind: kind, itemId: id, favorite: nextFav, useCount: 0 });
        return list;
      });
      void postAgentShortcut({
        action: "favorite",
        itemKind: kind as ShortcutKind,
        itemId: id,
        favorite: nextFav,
      })
        .then((row) => {
          if (!row) queryClient.invalidateQueries({ queryKey: ["slash-shortcuts"] });
        })
        .catch(() => queryClient.invalidateQueries({ queryKey: ["slash-shortcuts"] }));
    },
    [queryClient],
  );

  const applyItem = React.useCallback(
    (item: SlashItem) => {
      if (!token) return;

      // Automação: NÃO insere texto — dispara o run na conversa atual
      // (mesmo mecanismo do AgentAutomationPickerModal) e fecha o menu.
      if (item.kind === "automation") {
        const before = draft.slice(0, token.start);
        const after = draft.slice(token.end);
        setDraft(before + after);
        close();
        if (!contactId) {
          toast.error("Sem contato associado a esta conversa.");
          return;
        }
        void runAutomationRequest(item.id, { contactId, conversationId, dealId })
          .then((res) =>
            toast.success(`Automação disparada: ${res.automationName ?? item.name}`),
          )
          .catch((err) =>
            toast.error(
              err instanceof Error ? err.message : "Erro ao executar automação",
            ),
          );
        return;
      }

      if (item.kind === "wa-flow") {
        const before = draft.slice(0, token.start);
        const after = draft.slice(token.end);
        setDraft(before + after);
        close();
        if (!conversationId) {
          toast.error("Abra uma conversa para enviar o formulário.");
          return;
        }
        void sendWaFlowRequest(conversationId, item.id)
          .then((res) => {
            toast.success(`Formulário enviado: ${item.name}`);
            queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
            applyOutboundPreviewToInboxCaches(queryClient, conversationId);
            if (res.reopenedConversationId) {
              queryClient.invalidateQueries({
                queryKey: ["messages", res.reopenedConversationId],
              });
            }
          })
          .catch((err) =>
            toast.error(
              err instanceof Error ? err.message : "Erro ao enviar formulário",
            ),
          );
        return;
      }

      // Contabiliza uso (favoritos/mais usados) — todos os caminhos abaixo
      // efetivamente "usam" o item (insert, abrir flow Meta ou override v2).
      recordUsage(item.kind, item.id);

      // Override (composer v2): remove o "/token" e delega o envio ao pai.
      if (onSelectOverride) {
        const before = draft.slice(0, token.start);
        const after = draft.slice(token.end);
        setDraft(before + after);
        close();
        onSelectOverride(item);
        return;
      }

      if (item.kind === "meta-template") {
        // Substitui o "/query" por nada — o pai vai abrir o pendingTemplate
        // panel; deixar o token no draft só atrapalha.
        const before = draft.slice(0, token.start);
        const after = draft.slice(token.end);
        setDraft(before + after);
        close();
        onPickMetaTemplate(item);
        return;
      }

      // internal-template → interpola variáveis; quick-reply → texto literal.
      const replacement =
        item.kind === "internal-template"
          ? interpolateInternalTemplate(item.content, templateContext ?? {})
          : item.content;

      const before = draft.slice(0, token.start);
      const after = draft.slice(token.end);
      const next = before + replacement + after;
      setDraft(next);
      close();

      // Encosta a(s) mídia(s) pra ir junto no envio. Modelos internos usam
      // `attachments` (multi-arquivo + messageBefore); legado cai em mediaUrl.
      if (item.kind === "internal-template") {
        const fromAtt = Array.isArray(item.attachments)
          ? interpolateInternalTemplateAttachments(
              item.attachments
                .filter(
                  (a) =>
                    (typeof a?.url === "string" && a.url.trim()) ||
                    Boolean(a?.messageBefore?.trim()),
                )
                .map((a) => ({
                  url: (a.url ?? "").trim(),
                  name: a.name ?? null,
                  mimeType: a.mimeType ?? item.mediaType ?? null,
                  messageBefore: a.messageBefore ?? null,
                })),
              templateContext ?? {},
            )
          : [];
        if (fromAtt.length > 0) {
          onInsertMedia?.(fromAtt);
        } else if (item.mediaUrl) {
          onInsertMedia?.({
            url: item.mediaUrl,
            name: item.mediaName ?? null,
            mimeType: item.mediaType ?? null,
          });
        }
      } else if (item.kind === "quick-reply" && item.attachmentUrl) {
        onInsertMedia?.({ url: item.attachmentUrl, name: null });
      }

      // Move o cursor pro fim do texto inserido.
      const pos = (before + replacement).length;
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(pos, pos);
      });
    },
    [draft, setDraft, token, close, onPickMetaTemplate, onSelectOverride, onInsertMedia, templateContext, textareaRef, contactId, conversationId, dealId, recordUsage, queryClient],
  );

  const applyActive = React.useCallback(() => {
    const item = items[activeIndex];
    if (item) applyItem(item);
  }, [items, activeIndex, applyItem]);

  /**
   * Handler de teclado pro composer. Retorna `true` quando consumiu o
   * evento — o pai deve dar `e.preventDefault()` e PARAR o handler de
   * envio/etc dele.
   */
  const onKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLElement>): boolean => {
      if (!open || items.length === 0) {
        if (open && e.key === "Escape") {
          e.preventDefault();
          close();
          return true;
        }
        return false;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => (i + 1) % items.length);
        return true;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => (i - 1 + items.length) % items.length);
        return true;
      }
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        applyActive();
        return true;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return true;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        applyActive();
        return true;
      }
      return false;
    },
    [open, items.length, applyActive, close],
  );

  const state: SlashMenuState = {
    open: open && !!token,
    query: effectiveQuery,
    search,
    items,
    activeIndex,
    isLoading: !!isLoading,
    automations: {
      visible: automationsVisible,
      isLoading: automationsEnabled && automationsQ.isLoading,
      isError: automationsEnabled && automationsQ.isError,
    },
  };

  return {
    state,
    onKeyDown,
    onSelectItem: applyItem,
    setActiveIndex,
    setSearch,
    toggleFavorite,
    close,
  };
}

// ─────────────────────────────────────────────────────────────────
// Componente visual — modal central (padrão AgentAutomationPickerModal)
// ─────────────────────────────────────────────────────────────────
//
// Refatorado do popover pequeno para uma modal central grande, espelhando
// o visual da AgentAutomationPickerModal (card glass centralizado, header
// com ícone gradiente + título + subtítulo + busca + fechar, corpo com
// <section>s agrupadas por eyebrow header e grid de cards).
//
// IMPORTANTE — o comportamento é 100% preservado: a busca continua sendo o
// que o operador digita APÓS "/" no textarea, e a navegação por teclado
// (↑/↓/Enter/Esc/Tab) continua sendo tratada pelo `useSlashMenu.onKeyDown`
// que o composer chama no textarea. Por isso o foco NUNCA sai do textarea:
// o campo de busca do header é apenas um reflexo de `state.query` e todos os
// cliques usam `onMouseDown preventDefault` para manter o foco no textarea.

const KIND_ORDER: SlashItemKind[] = [
  "internal-template",
  "quick-reply",
  "meta-template",
  "wa-flow",
  "automation",
  "keep",
];

const KIND_GROUP_LABEL: Record<SlashItemKind, string> = {
  "internal-template": "Modelos internos do CRM",
  "quick-reply": "Mensagens rápidas",
  "meta-template": "Templates WhatsApp (Meta)",
  "wa-flow": "Formulários WhatsApp",
  automation: "Automações",
  keep: "Keeps favoritos",
};

const KIND_GROUP_HINT: Record<SlashItemKind, string> = {
  "internal-template": "Mensagem do CRM com variáveis preenchidas no envio",
  "quick-reply": "Resposta pronta — envia o texto (e o anexo, se houver)",
  "meta-template": "Modelo aprovado na Meta — abre painel para confirmar envio",
  "wa-flow": "Formulário publicado — envia na janela de 24h e abre no WhatsApp",
  automation: "Dispara a automação permitida nesta conversa",
  keep: "Texto da nota entra na mensagem",
};

const KIND_ICON: Record<SlashItemKind, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  "internal-template": FileText,
  "quick-reply": Bolt,
  "meta-template": MessageSquareQuote,
  "wa-flow": ClipboardList,
  automation: Bolt,
  keep: IconNote,
};

/** Visual (fg/bg) por tipo — mesmos tokens glass da modal de automação. */
const KIND_VISUAL: Record<SlashItemKind, { fg: string; bg: string }> = {
  "internal-template": {
    fg: "text-[var(--color-info)]",
    bg: "bg-[var(--color-primary)]/8",
  },
  "quick-reply": {
    fg: "text-[var(--color-warn)]",
    bg: "bg-[var(--color-warn-bg)]",
  },
  "meta-template": {
    fg: "text-[var(--color-success)]",
    bg: "bg-[var(--color-success-soft,rgba(16,185,129,0.1))]",
  },
  "wa-flow": {
    fg: "text-[var(--color-lavender)]",
    bg: "bg-[var(--color-lavender)]/10",
  },
  automation: {
    fg: "text-[var(--color-lavender)]",
    bg: "bg-[var(--color-lavender-soft)]",
  },
  keep: {
    fg: "text-amber-600 dark:text-amber-300",
    bg: "bg-amber-500/12",
  },
};

/**
 * D4: margens do menu "/" para ele ficar acima do campo de mensagem, na largura
 * dele (px de tela, no <dialog>, que não tem zoom). Acompanha a tela ao redimensionar.
 */
function useAnchorBox(
  active: boolean,
  anchorRef: React.RefObject<HTMLElement | null> | undefined,
): React.CSSProperties | null {
  const [box, setBox] = React.useState<React.CSSProperties | null>(null);
  React.useLayoutEffect(() => {
    const el = anchorRef?.current;
    if (!active || !el) {
      setBox(null);
      return;
    }
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox({
        "--d4-slash-l": `${Math.max(8, Math.round(r.left))}px`,
        "--d4-slash-r": `${Math.max(8, Math.round(window.innerWidth - r.right))}px`,
        "--d4-slash-b": `${Math.max(8, Math.round(window.innerHeight - r.top + 8))}px`,
      } as React.CSSProperties);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active, anchorRef]);
  return box;
}

export function SlashCommandMenu({
  open,
  state,
  onSelectItem,
  onHover,
  onClose,
  onSearchChange,
  onSearchKeyDown,
  onToggleFavorite,
  anchorRef,
  contactName,
  className: _className,
}: {
  /** Controla a exibição da modal (com animação de entrada/saída). */
  open?: boolean;
  state: SlashMenuState;
  onSelectItem: (item: SlashItem) => void;
  /** Atualiza activeIndex quando o mouse passa por um item. */
  onHover?: (index: number) => void;
  /** Fecha a modal (backdrop / botão / ESC). */
  onClose?: () => void;
  /** Aceito por callers legado (popover); a modal atual é portal no body. */
  className?: string;
  /** Atualiza o texto de busca digitado no campo da modal. */
  onSearchChange?: (value: string) => void;
  /** Navegação por teclado quando o campo de busca está focado (↑/↓/Enter/Esc/Tab). */
  onSearchKeyDown?: (e: React.KeyboardEvent<HTMLElement>) => boolean;
  /** Marca/desmarca favorito de um item (star toggle). */
  onToggleFavorite?: (item: SlashItem) => void;
  /** Só D4: campo de mensagem; a janela abre acima dele, sem cobrir o texto digitado. */
  anchorRef?: React.RefObject<HTMLElement | null>;
  /** Só D4: nome do contato ("Insira no campo de mensagem para Ana."). */
  contactName?: string | null;
}) {
  const isOpen = open ?? state.open;
  const d4 = useUiD4Active();
  const { isManagerUp } = useUserRole();
  const anchorBox = useAnchorBox(!!isOpen && d4, anchorRef);
  const [portalTarget, setPortalTarget] = React.useState<HTMLElement | null>(null);

  React.useEffect(() => {
    setPortalTarget(document.body);
  }, []);

  // ESC fecha (paridade com a modal de automação). O composer também escuta
  // ESC/onKeyDown — chamadas duplicadas de onClose são idempotentes.
  React.useEffect(() => {
    // Na D4 a Janela da base já fecha no Esc.
    if (!isOpen || d4) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, d4, onClose]);

  // D4: o item ativo (↑/↓ no campo de busca) acompanha a rolagem da lista.
  React.useEffect(() => {
    if (!isOpen || !d4) return;
    document.getElementById(`slash-opt-${state.activeIndex}`)?.scrollIntoView?.({ block: "nearest" });
  }, [isOpen, d4, state.activeIndex]);

  // Agrupa os itens por tipo na ordem fixa KIND_ORDER, mantendo o
  // índice GLOBAL de cada item (essencial pra que ↑/↓ continuem
  // navegando linearmente entre todos os itens, mesmo separados em
  // cabeçalhos de seção).
  type IndexedItem = { item: SlashItem; globalIndex: number };
  const byKind: Record<SlashItemKind, IndexedItem[]> = {
    "internal-template": [],
    "quick-reply": [],
    "meta-template": [],
    "wa-flow": [],
    automation: [],
    keep: [],
  };
  // "Destaques" = favoritos + mais usados do agente (topo). Esses itens saem
  // das seções por tipo para não duplicar; o `globalIndex` (ordem em
  // state.items) já vem com os destaques primeiro, então ↑/↓ navega na mesma
  // ordem visual (Destaques → seções por tipo).
  const destaque: IndexedItem[] = [];
  state.items.forEach((item, i) => {
    const highlighted =
      item.kind !== "automation" &&
      item.kind !== "wa-flow" &&
      item.kind !== "keep" &&
      (!!item.favorite || (item.useCount ?? 0) > 0);
    if (highlighted) destaque.push({ item, globalIndex: i });
    else byKind[item.kind].push({ item, globalIndex: i });
  });

  // Estado isolado da seção "Automações": mostrada mesmo com 0 itens quando
  // está carregando ou deu erro (degradação graciosa — não quebra o resto).
  const auto = state.automations;
  const autoStateOnly =
    auto.visible && byKind.automation.length === 0 && (auto.isLoading || auto.isError);
  const hasContent = state.items.length > 0 || autoStateOnly;
  const anyAboveAutomation =
    destaque.length > 0 ||
    byKind["internal-template"].length > 0 ||
    byKind["quick-reply"].length > 0 ||
    byKind["meta-template"].length > 0;

  if (d4) {
    // Protótipo d4-c2.js `qrView()`: o "/" abre a janela "Respostas rápidas" ("Digite / no campo
    // de mensagem para abrir aqui"). Mesma casca, busca, linhas (atalho + título + texto + lápis),
    // dica de teclado e rodapé da janela irmã `RespostasRapidasD4` (Modelos internos).
    const count = state.items.length;
    const nome = contactName ? firstName(contactName) : "";
    const description = nome
      ? `Insira no campo de mensagem para ${nome}. Você ainda pode editar antes de enviar.`
      : "Insira no campo de mensagem. Você ainda pode editar antes de enviar.";
    const NEW_HREF = "/settings/message-models?tab=internal&new=1";
    const newButton = (label: string, small = false) =>
      isManagerUp ? (
        <Link href={NEW_HREF} className="d4-qr-btn" data-d4-qr={small ? "sm" : "secondary"} onClick={() => onClose?.()}>
          <IconPlus aria-hidden />
          {label}
        </Link>
      ) : (
        <button type="button" className="d4-qr-btn" data-d4-qr={small ? "sm" : "secondary"} aria-disabled="true" title="Só gestores criam modelos">
          <IconPlus aria-hidden />
          {label}
        </button>
      );
    const waButton = isManagerUp ? (
      <Link href="/settings/message-models?tab=whatsapp" className="d4-qr-btn d4-qr-start" data-d4-qr="ghost" onClick={() => onClose?.()}>
        <IconTemplate aria-hidden />
        Templates do WhatsApp
      </Link>
    ) : (
      <button type="button" className="d4-qr-btn d4-qr-start" data-d4-qr="ghost" aria-disabled="true" title="Só gestores abrem os templates do WhatsApp">
        <IconTemplate aria-hidden />
        Templates do WhatsApp
      </button>
    );
    const preview = (item: SlashItem) =>
      item.kind === "meta-template"
        ? item.bodyPreview
        : item.kind === "automation"
          ? item.messagePreview || item.description || ""
          : item.kind === "wa-flow"
            ? "Envia o formulário agora (janela de 24h)"
            : item.content;
    const row = ({ item, globalIndex }: IndexedItem) => {
      const title = item.kind === "meta-template" ? item.label || item.name : item.name;
      const editable = item.kind === "internal-template" && isManagerUp;
      return (
        <D4QrItem
          key={`${item.kind}-${item.id}`}
          id={`slash-opt-${globalIndex}`}
          selected={globalIndex === state.activeIndex}
          onMouseEnter={() => onHover?.(globalIndex)}
          keepFocus
          shortcut={templateShortcut(title)}
          title={title}
          body={preview(item) || "Sem preview."}
          nameOf={item.kind === "meta-template" ? (key) => operatorVariableName(item.operatorVariables, "body", key) : undefined}
          onPick={() => onSelectItem(item)}
          favorite={!!item.favorite}
          onToggleFavorite={
            onToggleFavorite && SHORTCUT_KINDS.has(item.kind) ? () => onToggleFavorite(item) : undefined
          }
          editHref={editable ? `/settings/message-models?tab=internal&edit=${encodeURIComponent(item.id)}` : undefined}
          editHint={isManagerUp ? "Só modelos internos são editados por aqui (em breve os demais)" : "Só gestores editam modelos"}
          onEditNavigate={() => onClose?.()}
        />
      );
    };
    let body: React.ReactNode;
    if (state.isLoading && !hasContent) {
      body = (
        <div>
          <InboxPickerStateD4 loading />
        </div>
      );
    } else if (!hasContent && !state.query) {
      body = (
        <div>
          <D4State
            kind="empty"
            icon={Bolt}
            title="Nenhuma resposta rápida ainda"
            text="Salve as frases que você mais repete e insira com um atalho."
            actions={newButton("Criar a primeira", true)}
          />
        </div>
      );
    } else if (!hasContent) {
      body = (
        <div className="d4-qr-none-li">
          <p className="d4-qr-none">
            <IconSearch aria-hidden />
            {isKeepsQuery(state.query)
              ? "Nenhum Keep favoritado. Marque a estrela na nota em Bwipo Keeps."
              : `Nenhuma resposta para “${state.query}”.`}
          </p>
          {isKeepsQuery(state.query) ? null : newButton("Criar resposta com este atalho", true)}
        </div>
      );
    } else {
      body = (
        <>
          {destaque.length > 0 ? (
            <D4QrGroup label="Destaques" count={destaque.length} hint="Favoritas e mais usadas por você">
              {destaque.map(row)}
            </D4QrGroup>
          ) : null}
          {KIND_ORDER.map((kind) =>
            byKind[kind].length > 0 ? (
              <D4QrGroup
                key={kind}
                label={KIND_GROUP_LABEL[kind]}
                count={byKind[kind].length}
                hint={KIND_GROUP_HINT[kind]}
              >
                {byKind[kind].map(row)}
              </D4QrGroup>
            ) : null,
          )}
        </>
      );
    }
    return (
      <InboxPickerDialogD4
        open={!!isOpen}
        onClose={() => onClose?.()}
        title="Respostas rápidas"
        description={description}
        maxHeight={666}
        dialogClassName={anchorBox ? "d4-slash-dlg" : undefined}
        dialogStyle={anchorBox ?? undefined}
        panelClassName={anchorBox ? "d4-slash" : undefined}
        footer={
          <>
            {waButton}
            {newButton("Nova resposta")}
          </>
        }
      >
        <div className="d4-qr">
          <InboxPickerSearchD4
            value={state.search}
            onChange={(v) => onSearchChange?.(v)}
            label="Buscar resposta rápida"
            placeholder={state.query && !state.search ? state.query : "Buscar por atalho ou texto"}
            listId="slash-listbox"
            popup="grid"
            activeId={count > 0 ? `slash-opt-${state.activeIndex}` : undefined}
            onKeyDown={(e) => {
              onSearchKeyDown?.(e);
            }}
          />
          <div
            className="d4-qr-list"
            id="slash-listbox"
            role={count > 0 ? "grid" : undefined}
            aria-label={count > 0 ? "Respostas rápidas" : undefined}
          >
            {body}
          </div>
          {/* Fora da grade: é um aviso, não uma linha que se escolhe. */}
          {hasContent && autoStateOnly ? (
            <D4QrGroup role="group" label={KIND_GROUP_LABEL.automation} hint={KIND_GROUP_HINT.automation}>
              <div className="d4-qr-none-li" role={auto.isError ? "alert" : "status"}>
                <p className="d4-qr-none">
                  {auto.isLoading ? <Loader2 className="animate-spin" aria-hidden /> : null}
                  {auto.isLoading ? "Carregando automações…" : "Não foi possível carregar as automações."}
                </p>
              </div>
            </D4QrGroup>
          ) : null}
          <p className="d4-qr-hint">
            <span>
              <kbd className="d4-qr-kbd">↑</kbd> <kbd className="d4-qr-kbd">↓</kbd> escolher
            </span>
            <span>
              <kbd className="d4-qr-kbd">Enter</kbd> inserir
            </span>
            <span>
              Digite <kbd className="d4-qr-kbd">/</kbd> no campo de mensagem para abrir aqui
            </span>
          </p>
        </div>
      </InboxPickerDialogD4>
    );
  }

  if (!portalTarget) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen ? (
        <>
          <motion.div
            key="slash-bg"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onMouseDown={() => onClose?.()}
            className="fixed inset-0 z-70 bg-black/30 backdrop-blur-sm"
            aria-hidden
          />

          <motion.div
            key="slash-modal"
            role="listbox"
            aria-label="Mensagens prontas"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            className={cn(
              "fixed left-1/2 top-1/2 z-71 -translate-x-1/2 -translate-y-1/2",
              "w-[min(720px,calc(100vw-32px))] max-h-[min(80vh,720px)]",
              "flex flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--glass-border)]",
              "bg-[var(--glass-bg-modal)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl",
            )}
            // Mantém o foco no textarea (o input real de envio/busca).
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="shrink-0 border-b border-[var(--glass-border-subtle)] bg-[var(--glass-bg-overlay)] px-6 pt-6 pb-5 backdrop-blur-md sm:px-7">
              <div className="flex items-start gap-4">
                <span
                  className={cn(
                    "flex size-11 shrink-0 items-center justify-center rounded-2xl",
                    "bg-linear-to-br from-[var(--brand-primary)] to-[var(--brand-primary-dark)] text-white",
                    "shadow-[var(--glass-shadow)] ring-1 ring-white/40",
                  )}
                >
                  <IconMessage2 className="size-5" strokeWidth={2.4} />
                </span>

                <div className="min-w-0 flex-1">
                  <h2 className="text-[20px] font-bold leading-tight tracking-tighter text-[var(--text-primary)] sm:text-[22px]">
                    Mensagens prontas
                  </h2>
                  <p className="mt-0.5 text-[12px] font-medium tracking-tight text-[var(--text-muted)]">
                    Escolha um modelo ou template para inserir na conversa.
                  </p>
                </div>

                <div className="hidden items-center gap-2 sm:flex">
                  <SlashSearchBox
                    value={state.search}
                    query={state.query}
                    count={state.items.length}
                    onChange={onSearchChange}
                    onKeyDown={onSearchKeyDown}
                  />
                  <SlashCloseButton onClose={onClose} />
                </div>
                <div className="sm:hidden">
                  <SlashCloseButton onClose={onClose} />
                </div>
              </div>

              <div className="mt-3 sm:hidden">
                <SlashSearchBox
                  value={state.search}
                  query={state.query}
                  count={state.items.length}
                  onChange={onSearchChange}
                  onKeyDown={onSearchKeyDown}
                />
              </div>
            </div>

            {/* Body */}
            <div className="scrollbar-thin flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
              {state.isLoading && !hasContent ? (
                <div className="flex items-center justify-center py-14">
                  <Loader2 className="size-6 animate-spin text-[var(--text-muted)]" />
                </div>
              ) : !hasContent ? (
                <div className="py-12 text-center text-[13px] tracking-tight text-[var(--text-muted)]">
                  {isKeepsQuery(state.query)
                    ? "Nenhum Keep favoritado. Marque a estrela na nota em Bwipo Keeps."
                    : state.query
                      ? `Nenhuma mensagem pronta encontrada para "${state.query}".`
                      : "Nenhuma mensagem pronta disponível."}
                </div>
              ) : (
                <>
                  {/* Destaques — favoritos + mais usados do agente (topo). */}
                  {destaque.length > 0 ? (
                    <section aria-label="Destaques" className="mb-1">
                      <SlashDestaqueHeader count={destaque.length} />
                      <div className="flex flex-col gap-2">
                        {destaque.map(({ item, globalIndex }) => (
                          <SlashItemCard
                            key={`destaque-${item.kind}-${item.id}`}
                            item={item}
                            active={globalIndex === state.activeIndex}
                            onHover={() => onHover?.(globalIndex)}
                            onSelect={() => onSelectItem(item)}
                            onToggleFavorite={onToggleFavorite}
                          />
                        ))}
                      </div>
                    </section>
                  ) : null}

                  {KIND_ORDER.map((kind, idx) => {
                    const group = byKind[kind];
                    if (group.length === 0) return null;
                    return (
                      <section
                        key={kind}
                        aria-label={KIND_GROUP_LABEL[kind]}
                        className={cn((idx > 0 || destaque.length > 0) && "mt-6")}
                      >
                        <SlashSectionHeader kind={kind} count={group.length} />

                        {/* 1 mensagem por linha — coluna única (otimiza espaço). */}
                        <div className="flex flex-col gap-2">
                          {group.map(({ item, globalIndex }) => (
                            <SlashItemCard
                              key={`${item.kind}-${item.id}`}
                              item={item}
                              active={globalIndex === state.activeIndex}
                              onHover={() => onHover?.(globalIndex)}
                              onSelect={() => onSelectItem(item)}
                              onToggleFavorite={onToggleFavorite}
                            />
                          ))}
                        </div>
                      </section>
                    );
                  })}

                  {/* Automações: loading/erro inline (sem itens) — não quebra o resto. */}
                  {autoStateOnly ? (
                    <section
                      aria-label={KIND_GROUP_LABEL.automation}
                      className={cn(anyAboveAutomation && "mt-6")}
                    >
                      <SlashSectionHeader kind="automation" />
                      {auto.isLoading ? (
                        <div className="flex items-center gap-2 px-1 py-3 text-[12px] tracking-tight text-[var(--text-muted)]">
                          <Loader2 className="size-4 animate-spin" />
                          Carregando automações…
                        </div>
                      ) : (
                        <div className="px-1 py-3 text-[12px] tracking-tight text-[var(--color-danger)]">
                          Não foi possível carregar as automações.
                        </div>
                      )}
                    </section>
                  ) : null}
                </>
              )}
            </div>

            {/* Footer — dicas de teclado */}
            <div className="flex shrink-0 items-center justify-between border-t border-[var(--glass-border-subtle)] bg-[var(--glass-bg-overlay)] px-6 py-3 text-[10.5px] tracking-tight text-[var(--text-muted)] sm:px-7">
              <span>
                <kbd className="rounded bg-[var(--glass-bg-strong)] px-1 py-0.5 font-mono text-[10px]">↑</kbd>{" "}
                <kbd className="rounded bg-[var(--glass-bg-strong)] px-1 py-0.5 font-mono text-[10px]">↓</kbd> navegar ·{" "}
                <kbd className="rounded bg-[var(--glass-bg-strong)] px-1 py-0.5 font-mono text-[10px]">Enter</kbd> inserir
              </span>
              <span>
                <kbd className="rounded bg-[var(--glass-bg-strong)] px-1 py-0.5 font-mono text-[10px]">Esc</kbd> fechar
              </span>
            </div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>,
    portalTarget,
  );
}

function SlashSectionHeader({ kind, count }: { kind: SlashItemKind; count?: number }) {
  const Icon = KIND_ICON[kind];
  const visual = KIND_VISUAL[kind];
  return (
    <div className="mb-2.5 flex items-center gap-2">
      <span
        className={cn(
          "inline-flex size-5 shrink-0 items-center justify-center rounded-md",
          visual.bg,
          visual.fg,
        )}
      >
        <Icon className="size-3" strokeWidth={2.6} />
      </span>
      <span
        className={cn(
          "text-[10px] font-semibold uppercase tracking-widest",
          visual.fg,
        )}
      >
        {KIND_GROUP_LABEL[kind]}
      </span>
      {typeof count === "number" ? (
        <span className="shrink-0 rounded-full bg-[var(--glass-bg-strong)] px-1.5 py-0.5 text-[9px] tabular-nums text-[var(--text-muted)]">
          {count}
        </span>
      ) : null}
      <span className="ml-auto hidden truncate text-[10px] tracking-tight text-[var(--text-muted)] sm:inline">
        {KIND_GROUP_HINT[kind]}
      </span>
    </div>
  );
}

function SlashItemCard({
  item,
  active,
  onHover,
  onSelect,
  onToggleFavorite,
}: {
  item: SlashItem;
  active: boolean;
  onHover: () => void;
  onSelect: () => void;
  onToggleFavorite?: (item: SlashItem) => void;
}) {
  const Icon = KIND_ICON[item.kind];
  const visual = KIND_VISUAL[item.kind];
  const title = item.kind === "meta-template" ? item.label || item.name : item.name;
  // Favorito/uso só se aplicam a modelos/mensagens/templates (não automações).
  const canFavorite = SHORTCUT_KINDS.has(item.kind) && !!onToggleFavorite;
  const isFav = !!item.favorite;
  const preview =
    item.kind === "meta-template"
      ? item.bodyPreview
      : item.kind === "automation"
        ? item.messagePreview || item.description || ""
        : item.kind === "wa-flow"
          ? "Envia o formulário agora (janela de 24h)"
          : item.content;
  const tag =
    item.kind === "automation"
      ? item.categoryLabel || null
      : "category" in item
        ? (item.category ?? null)
        : null;
  const hasMedia =
    (item.kind === "internal-template" && !!item.mediaUrl) ||
    (item.kind === "quick-reply" && !!item.attachmentUrl);

  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      // Evita perder o foco do textarea (o input real de envio/busca).
      onMouseDown={(e) => e.preventDefault()}
      onMouseEnter={onHover}
      onClick={onSelect}
      className={cn(
        "group/card flex w-full items-start gap-3 rounded-2xl border bg-[var(--glass-bg-overlay)]",
        "px-3.5 py-2.5 text-left transition-all duration-150",
        active
          ? "border-[var(--brand-primary)]/40 shadow-[var(--glass-shadow)] ring-1 ring-[var(--brand-primary)]/30"
          : "border-[var(--glass-border-subtle)] hover:border-[var(--brand-primary)]/30 hover:shadow-[var(--glass-shadow)]",
      )}
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          "ring-1 ring-[var(--glass-border-subtle)] transition-all",
          visual.bg,
          visual.fg,
        )}
      >
        <Icon className="size-[18px]" strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="min-w-0 flex-1 truncate text-[13.5px] font-bold tracking-tight text-[var(--text-primary)]">
            {title}
          </p>
          {hasMedia ? (
            <span className="shrink-0 text-[11px]" title="Inclui anexo">
              📎
            </span>
          ) : null}
          {tag ? (
            <span className="shrink-0 rounded-full bg-[var(--glass-bg-strong)] px-1.5 py-px text-[9px] uppercase tracking-wide text-[var(--text-muted)]">
              {tag}
            </span>
          ) : null}
          {canFavorite ? (
            <span
              role="button"
              tabIndex={-1}
              aria-label={isFav ? "Remover dos favoritos" : "Adicionar aos favoritos"}
              aria-pressed={isFav}
              title={isFav ? "Remover dos favoritos" : "Favoritar"}
              // Não seleciona o item nem tira o foco do textarea ao clicar.
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleFavorite?.(item);
              }}
              className={cn(
                "shrink-0 cursor-pointer rounded-full p-0.5 transition-colors",
                isFav
                  ? "text-[var(--color-warn,#f59e0b)]"
                  : "text-[var(--text-muted)] opacity-0 hover:text-[var(--color-warn,#f59e0b)] group-hover/card:opacity-100",
              )}
            >
              {isFav ? (
                <IconStarFilled className="size-3.5" />
              ) : (
                <IconStar className="size-3.5" strokeWidth={2.2} />
              )}
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 line-clamp-2 text-[11.5px] font-medium leading-snug tracking-tight text-[var(--text-muted)]">
          {preview || "Sem preview."}
        </p>
      </div>
    </button>
  );
}

/**
 * Cabeçalho da seção "Destaques" (favoritas + mais usadas do agente).
 */
function SlashDestaqueHeader({ count }: { count: number }) {
  return (
    <div className="mb-2.5 flex items-center gap-2">
      <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-md bg-[var(--color-warn-bg,rgba(245,158,11,0.12))] text-[var(--color-warn,#f59e0b)]">
        <IconSparkles className="size-3" strokeWidth={2.6} />
      </span>
      <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-warn,#f59e0b)]">
        Destaques
      </span>
      <span className="shrink-0 rounded-full bg-[var(--glass-bg-strong)] px-1.5 py-0.5 text-[9px] tabular-nums text-[var(--text-muted)]">
        {count}
      </span>
      <span className="ml-auto hidden truncate text-[10px] tracking-tight text-[var(--text-muted)] sm:inline">
        Favoritas e mais usadas por você
      </span>
    </div>
  );
}

/**
 * Campo de busca do header — EDITÁVEL. Filtra a lista por título (e, como
 * fallback, descrição/preview). Unificado com o token "/..." do composer:
 * quando vazio, mostra/filtra pelo que foi digitado após "/"; ao digitar
 * aqui, a busca da modal assume o controle. Navegação por teclado (↑/↓/
 * Enter/Esc/Tab) funciona com o campo focado via `onKeyDown`.
 */
function SlashSearchBox({
  value,
  query,
  count,
  onChange,
  onKeyDown,
}: {
  value: string;
  query: string;
  count: number;
  onChange?: (value: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLElement>) => boolean;
}) {
  return (
    <div
      className={cn(
        "relative flex h-9 items-center gap-1.5 rounded-full border border-[var(--glass-border)]",
        "bg-[var(--input-bg)] pl-3 pr-3 transition-colors focus-within:border-[var(--brand-primary)]/50",
        query && "border-[var(--brand-primary)]/50",
      )}
    >
      <IconSearch className="size-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={2.2} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        onKeyDown={(e) => {
          onKeyDown?.(e);
        }}
        aria-label="Buscar mensagens prontas por título"
        placeholder={query && !value ? query : "Buscar por título…"}
        className={cn(
          "h-full w-[200px] min-w-0 flex-1 border-0 bg-transparent text-[13px]",
          "tracking-tight text-[var(--text-primary)] outline-none",
          "placeholder:font-medium placeholder:text-[var(--text-muted)]",
        )}
      />
      <span className="shrink-0 rounded-full bg-[var(--glass-bg-strong)] px-1.5 py-0.5 text-[10px] tabular-nums text-[var(--text-muted)]">
        {count} {count === 1 ? "resultado" : "resultados"}
      </span>
    </div>
  );
}

function SlashCloseButton({ onClose }: { onClose?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      onMouseDown={(e) => e.preventDefault()}
      aria-label="Fechar"
      className={cn(
        "inline-flex size-9 items-center justify-center rounded-full",
        "border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] text-[var(--text-muted)]",
        "transition-colors hover:bg-[var(--glass-bg-strong)] hover:text-[var(--text-primary)] active:scale-95",
      )}
    >
      <IconX className="size-4" strokeWidth={2.2} />
    </button>
  );
}
