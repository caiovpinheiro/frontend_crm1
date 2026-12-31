"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  IconPlus,
  IconPaperclip,
  IconCamera,
  IconMicrophone,
  IconFileText,
  IconClock,
  IconCheckbox,
  IconCircleCheck,
  IconRotateClockwise,
  IconMessageCode,
  IconBolt,
  IconPhone,
  IconSettingsAutomation,
  IconTemplate,
} from "@tabler/icons-react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { refreshInboxLists } from "@/features/inbox-v2/hooks/inbox-list-refresh";
import { toast } from "sonner";
import { CallPermissionTemplateDialog } from "@/components/inbox/call-permission-template-dialog";
import { applyOutboundPreviewToInboxCaches } from "@/features/inbox-v2/hooks/apply-outbound-inbox-card";
import { emitConversationReopened, messagesKey } from "@/features/inbox-v2/hooks/use-messages";
import {
  CALL_PERMISSION_TPL_STORAGE,
  fetchCallPermissionTemplates,
  sendCallPermissionTemplate,
} from "@/lib/wa-call-permission-send";

import { ButtonGlass } from "@/components/crm/button-glass";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { useResolveConversationFlow } from "./use-resolve-conversation-flow";
import type { InternalTemplateContext } from "@/lib/internal-template-variables";
import type { WhatsappTemplate } from "@/features/inbox-v2/api";

import { WhatsappTemplatePickerModal } from "./template-picker-popover";
import { ScheduleDialog } from "./schedule-dialog";
import { TaskDialog } from "./task-dialog";
import { AgentAutomationPickerModal } from "./agent-automation-picker-modal";
import { InternalTemplatePickerModal } from "./internal-template-picker-modal";
import { d4Scale } from "@/lib/ui-variant";

/** Faixa horizontal em que o menu aparece inteiro: a janela (8px de folga) menos o que os
 *  antepassados com `overflow` cortam. */
function clipBounds(el: HTMLElement): { left: number; right: number } {
  let left = 8;
  let right = window.innerWidth - 8;
  for (let p = el.parentElement; p; p = p.parentElement) {
    const overflow = getComputedStyle(p).overflowX;
    if (!overflow || overflow === "visible") continue;
    const r = p.getBoundingClientRect();
    left = Math.max(left, r.left);
    right = Math.min(right, r.right);
  }
  return { left, right };
}

/**
 * Menu unificado "+" do composer (estilo WhatsApp). Reúne as ações
 * do composer do /inbox v1:
 *  - Anexar arquivo
 *  - Templates WhatsApp
 *  - Nota interna (toggle — só quando onToggleNote é passado)
 *  - Agendar mensagem
 *  - Nova tarefa
 *  - Finalizar / Reabrir conversa (só quando isResolved é definido)
 */
export function ComposerMenu({
  conversationId,
  channelId,
  className,
  noteMode,
  onToggleNote,
  isResolved,
  contactId,
  contactName,
  dealId,
  dealTitle,
  deals,
  templateContext,
  onPickInternal,
  onPickTemplate,
  onReopenNewConversation,
  onResolved,
  onFollowedUp,
  departmentId,
  assignedToId,
  requireTabulationOnClose,
  outboundDisabled,
  onOutboundBlocked,
  onStageFiles,
  enableCallPermission,
  scheduleTemplateFallback = true,
  showWhatsappTemplates = true,
  showAttachments = true,
  onRecordAudio,
  onOpenQuickReplies,
}: {
  conversationId: string | null;
  /** Canal de envio atual — filtra templates WhatsApp da WABA correta. */
  channelId?: string | null;
  className?: string;
  noteMode?: boolean;
  onToggleNote?: () => void;
  isResolved?: boolean;
  contactId?: string | null;
  contactName?: string | null;
  /** Negócio exibido (padrão ao criar tarefa). */
  dealId?: string | null;
  dealTitle?: string | null;
  /** Negócios do contato — permite trocar o vínculo da tarefa. */
  deals?: { id: string; title: string }[];
  templateContext?: InternalTemplateContext;
  /** Insere o texto do modelo interno (interpolado) no composer para edição.
   *  Se o modelo tiver anexo(s), `media` é repassado pro composer enviar junto
   *  (um ou mais arquivos, na ordem do modelo). */
  onPickInternal?: (
    text: string,
    media?: Array<{
      url: string;
      name: string | null;
      mimeType?: string | null;
      messageBefore: string | null;
    }> | null,
  ) => void;
  /** Abre o painel de validação do template do WhatsApp no composer. */
  onPickTemplate?: (tpl: WhatsappTemplate) => void;
  /** Callback quando "Reabrir" cria novo ticket (modelo de ticket). Ver
   *  ConversationActionsMenu e useToggleConversationResolve. */
  onReopenNewConversation?: (newConversationId: string) => void;
  onResolved?: (conversationId: string) => void;
  onFollowedUp?: (conversationId: string) => void;
  /** Departamento vinculado — abre modal de tabulacao quando encerrar. */
  departmentId?: string | null;
  assignedToId?: string | null;
  requireTabulationOnClose?: boolean;
  /** Bloqueia anexos/foto/agenda de texto livre (sessão 24h encerrada). Templates seguem ok. */
  outboundDisabled?: boolean;
  beforeOutboundSend?: () => boolean | Promise<boolean>;
  onOutboundBlocked?: () => void;
  /** Encosta os arquivos escolhidos no composer (preview + legenda) em vez de enviar na hora. */
  onStageFiles?: (files: File[]) => void;
  /** WhatsApp Cloud API — item "Pedir permissão de ligação". */
  enableCallPermission?: boolean;
  /** Agendar: oferece template fallback (24h). `false` em canal Baileys. */
  scheduleTemplateFallback?: boolean;
  /** Item "Templates WhatsApp". `false` em conversas Webchat. */
  showWhatsappTemplates?: boolean;
  /** Itens "Anexar arquivo" / "Tirar foto". `false` em conversas Webchat. */
  showAttachments?: boolean;
  /** Nova interface: "Gravar áudio" fica neste menu (no protótipo não há microfone na barra). */
  onRecordAudio?: () => void;
  /** Só D4: janela "Respostas rápidas" do campo de mensagem, a partir de "Templates do WhatsApp". */
  onOpenQuickReplies?: () => void;
}) {
  const d4 = useUiD4Active();
  const [open, setOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [automationOpen, setAutomationOpen] = useState(false);
  const [internalOpen, setInternalOpen] = useState(false);
  const [callPermissionOpen, setCallPermissionOpen] = useState(false);
  // Inputs fora do popover: o menu fecha ao abrir o seletor do SO, e um
  // <input> dentro do popover seria desmontado antes do `change`.
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const callTemplatesQuery = useQuery({
    queryKey: ["call-permission-templates", conversationId],
    queryFn: () => fetchCallPermissionTemplates(conversationId),
    retry: false,
    enabled: callPermissionOpen && !!conversationId && !!enableCallPermission,
    staleTime: 5 * 60_000,
  });
  const sendCallPermission = useMutation({
    mutationFn: async (chosenTemplate?: string) => {
      if (!conversationId) throw new Error("Conversa inválida.");
      let stored = "";
      try {
        stored = sessionStorage.getItem(CALL_PERMISSION_TPL_STORAGE)?.trim() ?? "";
      } catch {
        /* ignore */
      }
      const templateName = (chosenTemplate ?? "").trim() || stored;
      if (!templateName) {
        throw new Error(
          "Configure um template aprovado da Meta em Configurações → WhatsApp Templates.",
        );
      }
      const tpl = (callTemplatesQuery.data ?? []).find((t) => t.name === templateName);
      return sendCallPermissionTemplate({ conversationId, templateName, tpl });
    },
    onSuccess: (j) => {
      toast.success(
        j?.pending
          ? "Enviando template de ligação…"
          : "Solicitação de voz enviada ao cliente",
      );
      setCallPermissionOpen(false);
      if (typeof j?.reopenedConversationId === "string" && j.reopenedConversationId) {
        emitConversationReopened(j.reopenedConversationId);
        queryClient.invalidateQueries({
          queryKey: messagesKey(j.reopenedConversationId),
        });
        void refreshInboxLists(queryClient);
        queryClient.invalidateQueries({ queryKey: ["conversations", "tab-counts"] });
      } else {
        applyOutboundPreviewToInboxCaches(queryClient, conversationId, {
          messageType: "template",
        });
      }
      queryClient.invalidateQueries({ queryKey: ["calling-context", conversationId] });
      queryClient.invalidateQueries({ queryKey: messagesKey(conversationId) });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const popoverRef = useRef<HTMLDivElement>(null);
  const { handleToggleResolve: resolveFlow, toggleResolve, dialogs } =
    useResolveConversationFlow({
      conversationId,
      isResolved,
      departmentId,
      assignedToId,
      requireTabulationOnClose,
      contactId,
      contactName,
      dealId,
      onReopenNewConversation,
      onResolved,
      onFollowedUp,
    });

  function openNativePicker(input: HTMLInputElement | null) {
    if (!conversationId) {
      toast.error("Selecione uma conversa antes de anexar");
      return;
    }
    if (outboundDisabled) {
      onOutboundBlocked?.();
      return;
    }
    input?.click();
    closeMenu();
  }

  function takeStagedFiles(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    onStageFiles?.(files);
  }

  function closeMenu() {
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        closeMenu();
      }
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") closeMenu();
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  // Nova interface: o menu nasce no "+" e desliza para a esquerda o que faltar para caber
  // na tela, com 8px de folga (protótipo d4.html, `openPop`). O cartão da conversa corta o
  // que passa da borda dele: aí o menu alinha a direita com a do "+" (d4-b.js, `openMenu`).
  useLayoutEffect(() => {
    const el = popoverRef.current;
    if (!open || !d4 || !el) return;
    const place = () => {
      el.style.left = "0px";
      const r = el.getBoundingClientRect();
      let x = Math.max(8, Math.min(r.left, window.innerWidth - r.width - 8));
      const clip = clipBounds(el);
      if (x + r.width > clip.right) {
        const anchor = el.parentElement?.getBoundingClientRect();
        x = Math.max(clip.left, Math.min(anchor?.right ?? clip.right, clip.right) - r.width);
      }
      // O menu mora dentro da área com zoom: o deslocamento é em px de layout.
      el.style.left = `${(x - r.left) / d4Scale()}px`;
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, d4]);

  function handleToggleResolve() {
    closeMenu();
    resolveFlow();
  }

  // Nova interface: o menu do protótipo (d4.html "cp-more") com as peças D4 (.d4-menu/.d4-menu-item),
  // descrições e ícones dele. Mesmos itens e mesmas ações.
  const itemClass = d4
    ? "d4-menu-item"
    : "flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-left text-[12.5px] text-[var(--text-primary)] hover:bg-primary/8 hover:text-primary transition-colors [&>svg]:transition-colors hover:[&>svg]:text-primary";
  const label = (text: string, desc: string) =>
    d4 ? (
      <span className="d4-menu-t">
        <span className="d4-menu-l">{text}</span>
        <span className="d4-menu-d">{desc}</span>
      </span>
    ) : (
      text
    );

  return (
    <div className="relative">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        aria-hidden
        onChange={(e) => {
          takeStagedFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        aria-hidden
        onChange={(e) => {
          takeStagedFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <D4Tip>
        <ButtonGlass
          type="button"
          variant="icon"
          size="icon"
          className={className}
          onClick={(e) => {
            e.stopPropagation();
            setOpen((v) => !v);
          }}
          onMouseDown={(e) => e.stopPropagation()}
          disabled={!conversationId}
          title="Anexos e mais opções"
          aria-label="Anexos e mais opções"
          aria-expanded={open}
        >
          <IconPlus size={22} />
        </ButtonGlass>
      </D4Tip>

      {open && conversationId ? (
        <div
          ref={popoverRef}
          className="absolute bottom-12 left-0 z-50"
          // Os itens são botões comuns: na nova interface o papel é de grupo, não de menu.
          role={d4 ? "group" : "menu"}
          aria-label={d4 ? "Anexos e mais opções" : undefined}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div
            style={d4 ? undefined : { backgroundColor: "var(--dropdown-solid-bg)" }}
            className={
              d4
                ? "d4-menu d4-cp-menu"
                : "flex w-56 flex-col gap-px rounded-[var(--radius-lg)] border border-border p-1.5 shadow-2xl ring-1 ring-black/10 dark:ring-white/10"
            }
          >
              {showAttachments ? (
                <>
                  <button
                    type="button"
                    className={itemClass}
                    onClick={() => openNativePicker(fileInputRef.current)}
                  >
                    <IconPaperclip size={15} /> Anexar arquivo
                  </button>

                  <button
                    type="button"
                    className={itemClass}
                    onClick={() => openNativePicker(cameraInputRef.current)}
                  >
                    <IconCamera size={15} /> Tirar foto
                  </button>

                  {onRecordAudio ? (
                    <button
                      type="button"
                      className={itemClass}
                      onClick={() => {
                        closeMenu();
                        onRecordAudio();
                      }}
                    >
                      <IconMicrophone size={15} /> Gravar áudio
                    </button>
                  ) : null}
                </>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  setInternalOpen(true);
                  closeMenu();
                }}
                className={itemClass}
              >
                <IconMessageCode size={15} />{" "}
                {label("Modelos internos", "Respostas prontas da equipe")}
              </button>

              {showWhatsappTemplates ? (
                <button
                  type="button"
                  onClick={() => {
                    setTemplateModalOpen(true);
                    closeMenu();
                  }}
                  className={itemClass}
                >
                  {d4 ? <IconTemplate size={15} /> : <IconFileText size={15} />} {label("Templates WhatsApp", "Aprovados pela Meta")}
                </button>
              ) : null}

              {enableCallPermission ? (
                <button
                  type="button"
                  onClick={() => {
                    setCallPermissionOpen(true);
                    closeMenu();
                  }}
                  className={itemClass}
                >
                  <IconPhone size={15} />{" "}
                  {label("Pedir permissão de ligação", "O cliente autoriza a ligar pelo WhatsApp")}
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  setAutomationOpen(true);
                  closeMenu();
                }}
                className={itemClass}
              >
                {d4 ? <IconSettingsAutomation size={15} /> : <IconBolt size={15} />} Executar automação
              </button>

              {/* Nota interna removida do menu: agora é tab no composer */}

              <button
                type="button"
                onClick={() => {
                  if (outboundDisabled) {
                    onOutboundBlocked?.();
                    return;
                  }
                  setScheduleOpen(true);
                  closeMenu();
                }}
                className={itemClass}
              >
                <IconClock size={15} /> Agendar mensagem
              </button>

              <button
                type="button"
                onClick={() => {
                  setTaskOpen(true);
                  closeMenu();
                }}
                className={itemClass}
              >
                <IconCheckbox size={15} /> Nova tarefa
              </button>

              {isResolved !== undefined ? (
                <>
                  <div className={d4 ? "d4-menu-sep" : "my-1 h-px bg-border/60"} />
                  <button
                    type="button"
                    disabled={toggleResolve.isPending}
                    onClick={handleToggleResolve}
                    className={`${itemClass} disabled:opacity-50`}
                  >
                    {isResolved ? (
                      <>
                        <IconRotateClockwise size={15} /> Reabrir conversa
                      </>
                    ) : (
                      <>
                        <IconCircleCheck size={15} /> {d4 ? "Encerrar conversa" : "Finalizar conversa"}
                      </>
                    )}
                  </button>
                </>
              ) : null}
            </div>
        </div>
      ) : null}

      <ScheduleDialog
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        conversationId={conversationId}
        channelId={channelId}
        contactName={contactName}
        allowTemplateFallback={scheduleTemplateFallback}
      />
      <TaskDialog
        open={taskOpen}
        onClose={() => setTaskOpen(false)}
        contactId={contactId}
        contactName={contactName}
        dealId={dealId}
        dealTitle={dealTitle}
        deals={deals}
      />
      {dialogs}
      <AgentAutomationPickerModal
        open={automationOpen}
        onClose={() => setAutomationOpen(false)}
        conversationId={conversationId}
        contactId={contactId}
        dealId={dealId}
        contactName={contactName}
      />
      {conversationId ? (
        <InternalTemplatePickerModal
          open={internalOpen}
          onClose={() => setInternalOpen(false)}
          conversationId={conversationId}
          templateContext={templateContext}
          contactName={contactName}
          onPick={onPickInternal}
          onOpenWhatsappTemplates={
            showWhatsappTemplates
              ? () => {
                  setInternalOpen(false);
                  setTemplateModalOpen(true);
                }
              : undefined
          }
        />
      ) : null}
      <WhatsappTemplatePickerModal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        conversationId={conversationId}
        channelId={channelId}
        contactName={contactName}
        onPick={onPickTemplate}
        onOpenQuickReplies={onOpenQuickReplies}
      />
      <CallPermissionTemplateDialog
        open={callPermissionOpen}
        onOpenChange={setCallPermissionOpen}
        contactName={contactName}
        templates={callTemplatesQuery.data ?? []}
        loading={callTemplatesQuery.isLoading}
        error={callTemplatesQuery.error?.message ?? null}
        sending={sendCallPermission.isPending}
        onSubmit={(name) => sendCallPermission.mutate(name)}
      />
    </div>
  );
}
