/** @vitest-environment jsdom */
/**
 * Grupos WhatsApp na nova interface (D4): aviso sem QR Code com "Ir para Canais",
 * lista com busca, não lidas e Atualizar (protótipo d4-wg.js).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/crm/page-header", () => ({
  usePublishStickyChromeHeight: () => {},
  PAGE_HEADER_STICKY_ATTR: "data-sticky",
}));

vi.mock("@/features/whatsapp-groups/group-info-panel", () => ({ GroupInfoPanel: () => null }));
vi.mock("@/features/inbox-v2/extras/composer/signature-control", () => ({ SignatureControl: () => null }));
const thread = vi.hoisted(() => ({ over: {} as Record<string, unknown> }));
vi.mock("@/features/whatsapp-groups/use-group-thread", async () => {
  const React = await import("react");
  return {
    groupErrorText: () => "",
    useOpenGroupMember: () => ({ openIn: vi.fn(), pending: false }),
    useGroupThread: () => ({
      draft: "", setDraft: () => {}, inputRef: React.useRef(null), listRef: React.useRef(null), scrollRef: React.useRef(null), endRef: React.useRef(null), replyTo: null, setReplyTo: () => {},
      recording: false, setRecState: () => {}, thread: { isLoading: false, isError: false }, memberCount: 2, emojiOpen: false, setEmojiOpen: () => {}, emojiWrapRef: React.useRef(null), agentName: "", convFeatures: {},
      signature: {}, send: () => {}, insertEmoji: () => {}, sendFile: () => {}, startReply: () => {}, react: () => {},
      messages: [{ id: "m1", fromJid: "x", fromName: null, fromPhone: "5531988887777", fromMe: false, text: "Bom dia", messageType: "text", mediaUrl: null, mimeType: null, fileName: null, reactions: [], replyTo: null, canReact: false, createdAt: "2026-12-09T12:00:00Z" }],
      ...thread.over,
    }),
  };
});

import { TooltipProvider } from "@/components/ui/tooltip";
import { GruposWhatsAppD4, type GruposWhatsAppD4Props } from "../grupos-whatsapp-d4";

const onSelect = vi.fn();
const onQ = vi.fn();
const onSync = vi.fn();

const base = (over: Partial<GruposWhatsAppD4Props> = {}): GruposWhatsAppD4Props => ({
  loading: false,
  connected: true,
  accountPhone: "553134567800",
  groups: [
    { id: "g1", jid: "1@g.us", name: "Implantação CRM", description: null, ownerJid: null, participantCount: 4, syncedAt: "", lastMessageAt: null, lastMessagePreview: null, lastMessageAuthor: null, lastMessageFromMe: false, unreadCount: 0 },
    { id: "g2", jid: "2@g.us", name: "Rede Farma", description: null, ownerJid: null, participantCount: 1, syncedAt: "", lastMessageAt: null, lastMessagePreview: null, lastMessageAuthor: null, lastMessageFromMe: false, unreadCount: 3 },
  ],
  q: "",
  onQ,
  selectedId: null,
  openedId: null,
  onSelect,
  mobileThread: false,
  onBack: () => {},
  syncing: false,
  onSync,
  group: undefined,
  detailLoading: false,
  detailError: null,
  membersOpen: false,
  onToggleMembers: () => {},
  ...over,
});

describe("GruposWhatsAppD4", () => {
  beforeEach(() => {
    onSelect.mockReset();
    onQ.mockReset();
    onSync.mockReset();
  });
  afterEach(() => cleanup());

  it("sem QR Code: aviso e atalho para Canais, sem Atualizar", () => {
    render(<GruposWhatsAppD4 {...base({ connected: false, groups: [] })} />);
    expect(screen.getByText("Nenhum WhatsApp QR Code conectado")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Ir para Canais/ }).getAttribute("href")).toBe("/settings/channels");
    expect(screen.queryByRole("button", { name: /Atualizar/ })).toBeNull();
  });

  it("lista: participantes, não lidas, busca, escolha e Atualizar", () => {
    render(<GruposWhatsAppD4 {...base()} />);
    expect(screen.getByText("4 participantes")).toBeTruthy();
    expect(screen.getByText("1 participante")).toBeTruthy();
    expect(screen.getByLabelText("3 mensagens não lidas")).toBeTruthy();
    expect(screen.getByText("Conta +55 (31) 3456-7800")).toBeTruthy();
    expect(screen.getByText("Selecione um grupo")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Buscar grupos"), { target: { value: "farma" } });
    expect(onQ).toHaveBeenCalledWith("farma");
    fireEvent.click(screen.getByText("Rede Farma"));
    expect(onSelect).toHaveBeenCalledWith("g2");
    fireEvent.click(screen.getByRole("button", { name: /Atualizar/ }));
    expect(onSync).toHaveBeenCalled();
  });

  it("sincronizando: botão ocupado não chama de novo e a lista vazia avisa", () => {
    render(<GruposWhatsAppD4 {...base({ syncing: true, groups: [] })} />);
    const b = screen.getByRole("button", { name: /Atualizar/ });
    expect((b as HTMLButtonElement).disabled).toBe(true);
    expect(b.closest(".d4-ph-do")?.querySelector("[role=status]")?.textContent).toBe("Atualizando grupos");
    fireEvent.click(b);
    expect(onSync).not.toHaveBeenCalled();
    expect(screen.getByText("Sincronizando grupos…")).toBeTruthy();
  });

  it("participantes e autor da mensagem: telefone com a máscara de Canais", () => {
    const member = { id: "p1", jid: "5511987654321@s.whatsapp.net", name: null, phone: "5511987654321", isAdmin: false, isSuperAdmin: false };
    const group = { ...base().groups[0], company: null, members: [member, { ...member, id: "p2", jid: "2", name: "Helena", phone: "553134567800" }] };
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { enabled: false } } })}>
        <TooltipProvider>
          <GruposWhatsAppD4 {...base({ selectedId: "g1", openedId: "g1", membersOpen: true, accountPhone: null, group: group as unknown as GruposWhatsAppD4Props["group"] })} />
        </TooltipProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByText("+55 (11) 98765-4321")).toBeTruthy();
    expect(screen.getByText("+55 (31) 3456-7800")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Abrir +55 (11) 98765-4321 no Inbox", hidden: true })).toBeTruthy();
    expect(screen.getByText("+55 (31) 98888-7777")).toBeTruthy();
  });

  describe("caixa de escrever: a barra da Inbox, com as teclas e os envios de sempre", () => {
    const abre = (over: Record<string, unknown>) => {
      thread.over = over;
      const group = { ...base().groups[0], company: null, members: [] };
      return render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { enabled: false } } })}>
          <TooltipProvider>
            <GruposWhatsAppD4 {...base({ selectedId: "g1", openedId: "g1", group: group as unknown as GruposWhatsAppD4Props["group"] })} />
          </TooltipProvider>
        </QueryClientProvider>,
      );
    };
    const campo = () => screen.getByLabelText("Mensagem para Implantação CRM", { selector: "textarea" });
    afterEach(() => {
      thread.over = {};
    });

    it("mesma peça da Inbox: campo, ferramentas e botão redondo", () => {
      abre({ draft: "Oi", convFeatures: { agentSignatureEnabled: true } });
      expect(campo().closest("form")!.className).toBe("d4-cp d4-wg-cp");
      expect(campo().closest(".d4-cp-row > .d4-cp-field")).toBeTruthy();
      expect(campo().hasAttribute("data-d4-cp-text")).toBe(true);
      const enviar = screen.getByRole("button", { name: "Enviar mensagem" }) as HTMLButtonElement;
      expect(enviar.className).toBe("d4-cp-send");
      expect(enviar.disabled).toBe(false);
      expect(screen.getByRole("button", { name: "Emoji" })).toBeTruthy();
      expect(screen.getByLabelText("Anexar arquivo")).toBeTruthy();
    });

    it("Enter envia, Shift+Enter e texto em composição não; o botão envia uma vez", () => {
      const send = vi.fn();
      abre({ draft: "Oi", send });
      fireEvent.keyDown(campo(), { key: "Enter", shiftKey: true });
      fireEvent.keyDown(campo(), { key: "Enter", isComposing: true });
      expect(send).not.toHaveBeenCalled();
      fireEvent.keyDown(campo(), { key: "Enter" });
      expect(send).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));
      expect(send).toHaveBeenCalledTimes(2);
    });

    it("sem texto o Enviar desliga; gravando, sobra só a gravação e o rascunho fica guardado", () => {
      const { unmount } = abre({ draft: "  " });
      expect((screen.getByRole("button", { name: "Enviar mensagem" }) as HTMLButtonElement).disabled).toBe(true);
      unmount();
      abre({ draft: "", recording: true });
      expect((campo() as HTMLTextAreaElement).hidden).toBe(true);
      expect(screen.queryByRole("button", { name: "Enviar mensagem" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Emoji" })).toBeNull();
    });
  });
});
