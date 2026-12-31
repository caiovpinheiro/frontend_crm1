"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { refreshInboxLists } from "@/features/inbox-v2/hooks/inbox-list-refresh";
import { toast } from "sonner";
import {
  IconAlertTriangle,
  IconBolt,
  IconCopy,
  IconFileText,
  IconSend,
  IconStar,
  IconStarFilled,
  IconTemplate,
} from "@tabler/icons-react";

import { apiUrl } from "@/lib/api";

import { ButtonGlass } from "@/components/crm/button-glass";
import { InputGlass } from "@/components/crm/input-glass";
import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";
import { D4PickSearch } from "@/components/crm/janelas-d4/pick-list";
import { D4State } from "@/components/crm/d4/d4-state";
import { D4TemplatePreview, D4VarText, operatorVariableName } from "@/components/crm/d4/d4-template";
import { D4TemplateOption, D4TemplateOptionList, templateMeta } from "@/components/crm/d4/d4-template-list";
import { fetchTemplates } from "@/features/campaigns/api";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { TooltipGlass } from "@/components/crm/tooltip-glass";
import { FormDialog } from "@/components/ui/form-dialog";
import {
  listAgentEnabledTemplates,
  sendTemplate,
  type WhatsappTemplate,
} from "@/features/inbox-v2/api";
import {
  applyOutboundPreviewToInboxCaches,
  emitConversationReopened,
  messagesKey,
  useMessages,
} from "@/features/inbox-v2/hooks";
import type { InboxMessageDto } from "@/features/inbox-v2/api/types";
import { cn } from "@/lib/utils";

type CategoryFilter = "all" | "UTILITY" | "MARKETING" | "FAVORITES";

type ShortcutRow = {
  itemKind: string;
  itemId: string;
  favorite: boolean;
  useCount: number;
};

async function fetchAgentShortcuts(): Promise<ShortcutRow[]> {
  const r = await fetch(apiUrl("/api/slash-shortcuts"));
  if (!r.ok) return [];
  const data = await r.json().catch(() => ({}));
  const list = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
  return list as ShortcutRow[];
}

function favoriteMetaIds(rows: ShortcutRow[] | undefined): Set<string> {
  const ids = new Set<string>();
  for (const row of rows ?? []) {
    if (row.itemKind === "meta-template" && row.favorite && row.itemId.trim()) {
      ids.add(row.itemId);
    }
  }
  return ids;
}

interface PriorSend {
  sentAt: string;
  author: string;
  repliedAt?: string;
}

function usePriorSend(conversationId: string | null, templateName: string): PriorSend | null {
  const { data } = useMessages(conversationId);
  return useMemo(() => {
    const msgs = data?.messages ?? [];
    const outMatch = [...msgs]
      .reverse()
      .find(
        (m: InboxMessageDto) =>
          m.direction === "out" &&
          m.messageType === "template" &&
          !!(m.content ?? "").match(
            new RegExp(`\\*${templateName}\\*|📋 \\*${templateName}\\*`, "i"),
          ),
      );
    if (!outMatch) return null;

    const sentAt = outMatch.createdAt;
    const author =
      outMatch.senderName === "Automação" || !outMatch.senderName
        ? "Automação"
        : outMatch.senderName;
    const repliedMsg = msgs.find(
      (m: InboxMessageDto) =>
        m.direction === "in" &&
        (m.messageType === "interactive" ||
          (m.content ?? "").includes("Resposta do formulário")) &&
        m.createdAt > sentAt,
    );
    return { sentAt, author, repliedAt: repliedMsg?.createdAt };
  }, [data?.messages, templateName]);
}

function categoryMeta(category?: string | null): { id: "UTILITY" | "MARKETING" | "AUTHENTICATION"; label: string; color: string } | null {
  const c = (category ?? "").toUpperCase();
  if (c === "MARKETING") return { id: "MARKETING", label: "Marketing", color: "#a855f7" };
  if (c === "UTILITY") return { id: "UTILITY", label: "Utilidade", color: "#0ea5e9" };
  if (c === "AUTHENTICATION") return { id: "AUTHENTICATION", label: "Autenticação", color: "#f59e0b" };
  return null;
}

function CategoryChip({ category }: { category?: string | null }) {
  const meta = categoryMeta(category);
  if (!meta) return null;
  return (
    <span
      className="inline-flex shrink-0 items-center rounded-full border px-1.5 py-px text-[9.5px] font-bold uppercase tracking-wide"
      style={{
        background: `color-mix(in srgb, ${meta.color} 14%, white)`,
        color: `color-mix(in srgb, ${meta.color} 78%, black)`,
        borderColor: `color-mix(in srgb, ${meta.color} 38%, transparent)`,
      }}
      title={`Categoria WhatsApp: ${meta.label}`}
    >
      {meta.id === "UTILITY" ? "UTILITY" : meta.id}
    </span>
  );
}

function fmtDate(iso: string): string {
  try {
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${dd}/${mm} ${hh}:${mi}`;
  } catch {
    return iso;
  }
}

function matchesQuery(tpl: WhatsappTemplate, q: string) {
  if (!q) return true;
  const hay = `${tpl.name} ${tpl.metaTemplateName ?? ""} ${tpl.body ?? ""}`.toLowerCase();
  return hay.includes(q);
}

function TemplateCard({
  tpl,
  conversationId,
  selected,
  favorite,
  onToggleFavorite,
  onSelect,
}: {
  tpl: WhatsappTemplate;
  conversationId: string;
  selected: boolean;
  favorite: boolean;
  onToggleFavorite?: () => void;
  onSelect: () => void;
}) {
  const prior = usePriorSend(conversationId, tpl.metaTemplateName ?? tpl.name);
  const metaId = tpl.metaTemplateId?.trim() ?? "";
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "w-full rounded-[var(--radius-lg)] border px-3.5 py-3 text-left transition-colors",
        selected
          ? "border-[var(--brand-primary)]/45 bg-[var(--brand-primary)]/[0.06]"
          : "border-[var(--glass-border)] bg-[var(--glass-bg-modal)] hover:border-[var(--brand-primary)]/30",
      )}
    >
      <div className="flex items-start gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="min-w-0 truncate font-display text-[13px] font-bold text-[var(--text-primary)]">
              {tpl.name}
            </span>
            <CategoryChip category={tpl.category} />
            {tpl.language ? (
              <span className="shrink-0 rounded-full border border-[var(--glass-border-subtle)] bg-[var(--glass-bg-overlay)] px-1.5 py-px text-[9.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                {tpl.language}
              </span>
            ) : null}
            {prior ? (
              <TooltipGlass
                label={`Enviado por ${prior.author} em ${fmtDate(prior.sentAt)}${prior.repliedAt ? " · Respondido" : ""}`}
                side="top"
              >
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] px-1.5 py-px text-[9.5px] font-semibold text-[var(--color-warning)]">
                  <IconAlertTriangle size={10} />
                  {prior.repliedAt ? "respondido" : "enviado"}
                </span>
              </TooltipGlass>
            ) : null}
          </div>
          {tpl.body ? (
            <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
              {tpl.body}
            </p>
          ) : null}
        </div>
        {metaId && onToggleFavorite ? (
          <span
            role="button"
            tabIndex={-1}
            aria-label={favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}
            aria-pressed={favorite}
            title={favorite ? "Remover dos favoritos" : "Favoritar"}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleFavorite();
            }}
            className={cn(
              "mt-0.5 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors",
              favorite
                ? "text-[var(--color-warn,#f59e0b)]"
                : "text-[var(--text-muted)] hover:text-[var(--color-warn,#f59e0b)]",
            )}
          >
            {favorite ? (
              <IconStarFilled className="size-3.5" />
            ) : (
              <IconStar className="size-3.5" strokeWidth={2.2} />
            )}
          </span>
        ) : null}
        <span
          className={cn(
            "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-2",
            selected ? "border-[var(--brand-primary)]" : "border-[var(--text-muted)]/35",
          )}
          aria-hidden
        >
          {selected ? <span className="size-2 rounded-full bg-[var(--brand-primary)]" /> : null}
        </span>
      </div>
    </button>
  );
}

const bodyVarName = (tpl: WhatsappTemplate) => (key: string) => operatorVariableName(tpl.operatorVariables, "body", key);

/** Linha de modelo na nova interface: escolher e favoritar são dois botões. */
function TemplateRowD4({
  tpl,
  conversationId,
  selected,
  favorite,
  approved,
  onToggleFavorite,
  onSelect,
}: Parameters<typeof TemplateCard>[0] & { approved: boolean }) {
  const prior = usePriorSend(conversationId, tpl.metaTemplateName ?? tpl.name);
  return (
    <D4TemplateOption
      name={tpl.name}
      meta={templateMeta(tpl.category, tpl.language)}
      body={tpl.body}
      nameOf={bodyVarName(tpl)}
      approved={approved}
      selected={selected}
      onSelect={onSelect}
      badges={
        prior ? (
          <D4Badge tone="warning" icon={<IconAlertTriangle aria-hidden />}>
            {`${prior.repliedAt ? "Respondido" : "Enviado"} em ${fmtDate(prior.sentAt)} por ${prior.author}`}
          </D4Badge>
        ) : null
      }
      action={
        tpl.metaTemplateId?.trim() && onToggleFavorite ? (
          <button
            type="button"
            className="d4-jan-icbtn"
            aria-pressed={favorite}
            aria-label={`${favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}: ${tpl.name}`}
            onClick={onToggleFavorite}
          >
            {favorite ? <IconStarFilled size={18} /> : <IconStar size={18} />}
          </button>
        ) : null
      }
    />
  );
}

/**
 * Lista pesquisável de templates WhatsApp (corpo do modal).
 */
export function TemplatePickerList({
  conversationId,
  channelId,
  selectedId,
  onSelect,
  query,
  onQueryChange,
  category,
  onCategoryChange,
}: {
  conversationId: string;
  channelId?: string | null;
  selectedId: string | null;
  onSelect: (tpl: WhatsappTemplate) => void;
  query: string;
  onQueryChange: (q: string) => void;
  category: CategoryFilter;
  onCategoryChange: (c: CategoryFilter) => void;
}) {
  const qc = useQueryClient();
  const d4 = useUiD4Active();
  const { data, isLoading, error, isError } = useQuery<WhatsappTemplate[]>({
    queryKey: ["whatsapp-templates", "agent-enabled", channelId ?? "default"],
    queryFn: () => listAgentEnabledTemplates(channelId),
    staleTime: 5 * 60_000,
    retry: 1,
    enabled: !!conversationId,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });
  const shortcutsQ = useQuery({
    queryKey: ["slash-shortcuts"],
    queryFn: fetchAgentShortcuts,
    enabled: !!conversationId,
    staleTime: 30_000,
  });
  const favorites = useMemo(() => favoriteMetaIds(shortcutsQ.data), [shortcutsQ.data]);
  // Nova interface: o selo "Aprovado" só aparece no modelo que a lista de aprovados da Meta confirma
  // (a lista do agente não traz a situação). Se ela falhar, a linha fica sem selo.
  const approvedQ = useQuery({
    queryKey: ["whatsapp-templates", "approved", channelId ?? "default"],
    queryFn: () => fetchTemplates(channelId),
    enabled: d4 && !!conversationId,
    staleTime: 5 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const approvedIds = useMemo(() => new Set((approvedQ.data ?? []).map((t) => t.id)), [approvedQ.data]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter((tpl) => {
      if (category === "FAVORITES") {
        const metaId = tpl.metaTemplateId?.trim() ?? "";
        if (!metaId || !favorites.has(metaId)) return false;
      } else if (category !== "all" && (tpl.category ?? "").toUpperCase() !== category) {
        return false;
      }
      return matchesQuery(tpl, q);
    });
  }, [data, query, category, favorites]);

  function toggleFavorite(tpl: WhatsappTemplate) {
    const metaId = tpl.metaTemplateId?.trim() ?? "";
    if (!metaId) return;
    const nextFav = !favorites.has(metaId);
    qc.setQueryData<ShortcutRow[]>(["slash-shortcuts"], (old) => {
      const list = Array.isArray(old) ? [...old] : [];
      const idx = list.findIndex((s) => s.itemKind === "meta-template" && s.itemId === metaId);
      if (idx >= 0) list[idx] = { ...list[idx], favorite: nextFav };
      else list.push({ itemKind: "meta-template", itemId: metaId, favorite: nextFav, useCount: 0 });
      return list;
    });
    void fetch(apiUrl("/api/slash-shortcuts"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "favorite",
        itemKind: "meta-template",
        itemId: metaId,
        favorite: nextFav,
      }),
    })
      .catch(() => undefined)
      .finally(() => {
        void qc.invalidateQueries({ queryKey: ["slash-shortcuts"] });
      });
  }

  const chips: { id: CategoryFilter; label: string }[] = [
    { id: "all", label: "Todos" },
    { id: "UTILITY", label: "Utilidade" },
    { id: "MARKETING", label: "Marketing" },
    { id: "FAVORITES", label: "Favoritos" },
  ];

  if (d4) {
    const state = isLoading
      ? "Carregando…"
      : isError
        ? `Falha ao carregar templates. ${(error as Error)?.message ?? "Tente novamente."}`
        : !data?.length
          ? "Nenhum template habilitado para este agente. Habilite em Configurações > Templates do WhatsApp."
          : visible.length === 0
            ? category === "FAVORITES" && !query.trim()
              ? "Nenhum template favorito."
              : "Nenhum modelo nesta busca."
            : null;
    return (
      <div className="d4-jan-stack">
        <D4PickSearch value={query} onChange={onQueryChange} placeholder="Buscar por nome ou texto" label="Buscar template" autoFocus />
        <div className="d4-jan-chips" role="group" aria-label="Categoria">
          {chips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className="d4-tchip"
              aria-pressed={category === chip.id}
              // Só a estrela: o filtro é do CRM e, com o texto, caía sozinho na segunda linha.
              {...(chip.id === "FAVORITES" ? { "aria-label": chip.label, title: chip.label, "data-icon-only": "" } : {})}
              onClick={() => onCategoryChange(chip.id)}
            >
              {chip.id !== "FAVORITES" ? chip.label : category === chip.id ? <IconStarFilled aria-hidden /> : <IconStar aria-hidden />}
            </button>
          ))}
        </div>
        {state ? (
          <div className="d4-jan-empty" role={isError ? "alert" : undefined}>{state}</div>
        ) : (
          <D4TemplateOptionList label="Templates">
            {visible.map((tpl) => (
              <TemplateRowD4
                key={tpl.id}
                tpl={tpl}
                conversationId={conversationId}
                selected={selectedId === tpl.id}
                approved={!!tpl.metaTemplateId && approvedIds.has(tpl.metaTemplateId)}
                favorite={favorites.has(tpl.metaTemplateId?.trim() ?? "")}
                onToggleFavorite={() => toggleFavorite(tpl)}
                onSelect={() => onSelect(tpl)}
              />
            ))}
          </D4TemplateOptionList>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <InputGlass
        withSearch
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder="Buscar por nome ou conteúdo..."
      />
      <div className="flex flex-wrap gap-1.5">
        {chips.map((chip) => {
          const on = category === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => onCategoryChange(chip.id)}
              className={cn(
                "rounded-full px-3 py-1 text-[12px] font-semibold transition-colors",
                on
                  ? "bg-[var(--brand-primary)] text-white"
                  : "bg-[var(--glass-bg-overlay)] text-[var(--text-muted)] hover:text-[var(--text-primary)]",
              )}
            >
              {chip.label}
            </button>
          );
        })}
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
        {isLoading ? (
          <p className="py-6 text-center text-xs text-[var(--text-muted)]">Carregando…</p>
        ) : isError ? (
          <div className="py-6 text-center text-xs text-[var(--color-danger)]">
            Falha ao carregar templates
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              {(error as Error)?.message ?? "Tente novamente."}
            </p>
          </div>
        ) : !data?.length ? (
          <p className="py-6 text-center text-xs text-[var(--text-muted)]">
            Nenhum template habilitado para este agente.
            <span className="mt-1 block text-[11px] text-[var(--text-muted)]/70">
              Habilite em Configurações &gt; Templates do WhatsApp.
            </span>
          </p>
        ) : visible.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--text-muted)]">
            {category === "FAVORITES" && !query.trim()
              ? "Nenhum template favorito."
              : "Nenhum modelo nesta busca."}
          </p>
        ) : (
          visible.map((tpl) => (
            <TemplateCard
              key={tpl.id}
              tpl={tpl}
              conversationId={conversationId}
              selected={selectedId === tpl.id}
              favorite={favorites.has(tpl.metaTemplateId?.trim() ?? "")}
              onToggleFavorite={() => toggleFavorite(tpl)}
              onSelect={() => onSelect(tpl)}
            />
          ))
        )}
      </div>
    </div>
  );
}

/**
 * Modal do picker de templates WhatsApp — busca, filtro de categoria,
 * seleção e rodapé Copiar / Usar template.
 */
export function WhatsappTemplatePickerModal({
  open,
  onClose,
  conversationId,
  channelId,
  contactName,
  onPick,
  onOpenQuickReplies,
}: {
  open: boolean;
  onClose: () => void;
  conversationId: string | null;
  channelId?: string | null;
  contactName?: string | null;
  onPick?: (tpl: WhatsappTemplate) => void;
  /** Só D4: abre a janela de respostas rápidas do campo de mensagem; sem isto o botão não aparece. */
  onOpenQuickReplies?: () => void;
}) {
  const qc = useQueryClient();
  const d4 = useUiD4Active();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [selected, setSelected] = useState<WhatsappTemplate | null>(null);

  const { data } = useQuery<WhatsappTemplate[]>({
    queryKey: ["whatsapp-templates", "agent-enabled", channelId ?? "default"],
    queryFn: () => listAgentEnabledTemplates(channelId),
    staleTime: 5 * 60_000,
    enabled: open && !!conversationId,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (open) return;
    setQuery("");
    setCategory("all");
    setSelected(null);
  }, [open]);

  const sendMutation = useMutation({
    mutationFn: (tpl: WhatsappTemplate) =>
      sendTemplate(conversationId as string, {
        templateName: tpl.metaTemplateName ?? tpl.name,
        bodyPreview: tpl.body,
        languageCode: tpl.language ?? "pt_BR",
        templateGraphId: tpl.metaTemplateId ?? null,
      }),
    onSuccess: (res, tpl) => {
      toast.success("Template enviado");
      if (conversationId) {
        qc.invalidateQueries({ queryKey: messagesKey(conversationId) });
        if (res.reopenedConversationId) {
          qc.invalidateQueries({ queryKey: messagesKey(res.reopenedConversationId) });
          emitConversationReopened(res.reopenedConversationId);
          void refreshInboxLists(qc);
          qc.invalidateQueries({ queryKey: ["conversations", "tab-counts"] });
        } else {
          applyOutboundPreviewToInboxCaches(qc, conversationId, {
            content: tpl.body,
            messageType: "template",
          });
        }
      }
      onClose();
    },
    onError: (err: Error) => toast.error(err.message || "Falha ao enviar template"),
  });

  const count = data?.length ?? 0;
  const countLabel =
    count === 1 ? "1 modelo aprovado" : `${count} modelos aprovados`;
  const who = contactName?.trim();
  const description = who ? `${countLabel} · enviar para ${who}` : countLabel;

  function useSelected() {
    if (!selected) return;
    if (onPick) {
      onPick(selected);
      onClose();
      return;
    }
    sendMutation.mutate(selected);
  }

  async function copySelected() {
    const text = selected?.body?.trim();
    if (!text) {
      toast.error("Este modelo não tem texto para copiar.");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Texto do template copiado");
    } catch {
      toast.error("Não foi possível copiar.");
    }
  }

  if (d4) {
    // Na prévia, {{1}} vira o nome do contato; as demais aparecem com o nome da variável.
    return (
      <FormDialog
        open={open && !!conversationId}
        onOpenChange={(v) => {
          if (!v) onClose();
        }}
        size="lg"
        className="d4-jan-tpldlg"
        busy={sendMutation.isPending}
        title="Templates do WhatsApp"
        description={who ? `Mensagens aprovadas pela Meta para enviar a ${who}. ${countLabel}.` : `Mensagens aprovadas pela Meta. ${countLabel}.`}
        footer={
          <>
            {onOpenQuickReplies ? (
              <ButtonGlass
                type="button"
                variant="glass"
                className="d4-btn-p d4-jan-start"
                data-d4-role="cancel"
                disabled={sendMutation.isPending}
                onClick={() => {
                  onClose();
                  onOpenQuickReplies();
                }}
              >
                <IconBolt size={16} aria-hidden />
                Respostas rápidas
              </ButtonGlass>
            ) : null}
            <ButtonGlass type="button" variant="glass" className="d4-btn-p" data-d4-role="cancel" disabled={sendMutation.isPending} onClick={onClose}>
              Cancelar
            </ButtonGlass>
            <ButtonGlass type="button" variant="primary" className="d4-btn-p d4-jan-go" disabled={!selected || sendMutation.isPending} onClick={useSelected}>
              <IconSend size={16} aria-hidden />
              {sendMutation.isPending ? "Enviando…" : onPick ? "Usar template" : "Enviar template"}
            </ButtonGlass>
          </>
        }
      >
        {open && conversationId ? (
          <div className="d4-jan-2col">
            <TemplatePickerList
              conversationId={conversationId}
              channelId={channelId}
              selectedId={selected?.id ?? null}
              onSelect={setSelected}
              query={query}
              onQueryChange={setQuery}
              category={category}
              onCategoryChange={setCategory}
            />
            <div className="d4-jan-preview" data-empty={!selected} aria-live="polite">
              {selected ? (
                <>
                  <p className="d4-jan-label">Prévia</p>
                  <D4TemplatePreview
                    compact
                    name={selected.name}
                    header={
                      selected.headerText?.trim() ? (
                        <D4VarText format text={selected.headerText} nameOf={(k) => operatorVariableName(selected.operatorVariables, "header", k)} />
                      ) : null
                    }
                    body={
                      selected.body ? (
                        <D4VarText format text={selected.body} nameOf={bodyVarName(selected)} valueFor={(k) => (k === "1" ? who : null)} />
                      ) : null
                    }
                    placeholder="Este modelo não tem texto."
                    buttons={(selected.buttons ?? []).map((b) => ({ text: b.text ?? "", type: b.type }))}
                  />
                  <p className="d4-meta">A variável {"{{1}}"} é preenchida com o nome do contato.</p>
                  <button type="button" className="d4-btn" disabled={!selected.body || sendMutation.isPending} onClick={() => void copySelected()}>
                    <IconCopy size={16} aria-hidden />
                    <span>Copiar texto</span>
                  </button>
                </>
              ) : (
                <D4State
                  icon={IconTemplate}
                  headingLevel={3}
                  title="Escolha um template"
                  text={who ? `A prévia aparece aqui, com o nome de ${who} preenchido.` : "A prévia aparece aqui."}
                />
              )}
            </div>
          </div>
        ) : null}
      </FormDialog>
    );
  }

  return (
    <FormDialog
      open={open && !!conversationId}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
      size="lg"
      busy={sendMutation.isPending}
      title={
        <span className="flex items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,#25d366_18%,white)] text-[#128c4a]">
            <IconFileText size={16} stroke={2} />
          </span>
          Templates do WhatsApp
        </span>
      }
      description={description}
      bodyClassName="flex min-h-[min(52vh,420px)] flex-col gap-0 space-y-0 overflow-hidden px-6 py-4"
      footer={
        <div className="flex w-full flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <ButtonGlass
              type="button"
              variant="glass"
              disabled={!selected?.body || sendMutation.isPending}
              onClick={() => void copySelected()}
            >
              <IconCopy size={15} />
              Copiar
            </ButtonGlass>
            <ButtonGlass
              type="button"
              variant="primary"
              disabled={!selected || sendMutation.isPending}
              onClick={useSelected}
            >
              <IconSend size={15} />
              {sendMutation.isPending ? "Enviando…" : "Usar template"}
            </ButtonGlass>
          </div>
          <p className="text-center text-[11px] text-[var(--text-muted)]">
            A variável {"{{1}}"} é preenchida com o nome do contato
          </p>
        </div>
      }
    >
      {open && conversationId ? (
        <TemplatePickerList
          conversationId={conversationId}
          channelId={channelId}
          selectedId={selected?.id ?? null}
          onSelect={setSelected}
          query={query}
          onQueryChange={setQuery}
          category={category}
          onCategoryChange={setCategory}
        />
      ) : null}
    </FormDialog>
  );
}
