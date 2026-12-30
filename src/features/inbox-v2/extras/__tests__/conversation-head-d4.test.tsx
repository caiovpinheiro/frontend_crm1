/** @vitest-environment jsdom */
/**
 * Cabeçalho da conversa na nova interface (protótipo `.ix-head`): Responsável
 * (`ix-own`), Encerrar (`ix-resolve`), menu ⋯ (`conv-menu`) com Transferir e
 * assinatura (decisão do dono), e o popover de Transferir aberto pelo menu.
 */
import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  denied: "",
  toggle: vi.fn(),
  users: [{ id: "u1", name: "Thiago Souza", email: "t@x", imageUrl: null, type: "HUMAN" }],
}));

vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: { permissions: ["*"] } }), useCan: () => true }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "me", name: "Ana" } }, status: "authenticated" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/auth/require-permission", () => ({
  RequirePermission: ({ permission, children }: { permission: string; children: ReactNode }) =>
    h.denied === permission ? null : <>{children}</>,
}));
vi.mock("@/features/inbox-v2/hooks", () => ({
  useTeamUsers: (open: boolean) => ({ data: open ? h.users : [], isLoading: false }),
  useAssignConversation: () => ({ mutate: vi.fn(), isPending: false }),
  useTransferConversation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/features/conversations-settings/hooks/use-departments", () => ({
  useDepartments: () => ({ data: [], isLoading: false }),
}));
vi.mock("@/features/distribution/hooks", () => ({
  useExecuteDistribution: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/features/team-chat/send-to-chat-dialog", () => ({
  useSendToChat: () => ({ openShare: vi.fn() }),
}));
vi.mock("@/components/crm/chat-timeline", () => ({
  useHideChatEvents: () => ({ hideEvents: false, toggleHideEvents: vi.fn() }),
}));
vi.mock("../deal-owner-scope-choice", () => ({
  DealOwnerScopeChoice: () => null,
  useCachedConversationDepartmentId: () => null,
  useDepartmentKeepsDealOwner: () => false,
}));
vi.mock("../use-resolve-conversation-flow", () => ({
  useResolveConversationFlow: () => ({
    handleToggleResolve: h.toggle,
    toggleResolve: { isPending: false },
    dialogs: null,
  }),
}));

import { AssigneePopover } from "../assignee-popover";
import { ConversationResolveButton } from "../conversation-resolve-button";
import { ConversationActionsMenu } from "../conversation-actions-menu";
import { TransferPopover } from "../transfer-popover";
import { useComposerSignature } from "../composer/use-composer-signature";

function withQuery(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
  return <QueryClientProvider client={qc}>{ui}</QueryClientProvider>;
}

afterEach(() => {
  cleanup();
  h.toggle.mockReset();
  window.localStorage.clear();
});

describe("AssigneePopover variant d4-head", () => {
  it("pílula com primeiro nome e nome completo no rótulo acessível", () => {
    render(
      <AssigneePopover conversationId="c1" currentAssigneeId="u1" currentAssigneeName="Thiago Souza" variant="d4-head" />,
    );
    const btn = document.querySelector(".d4-ix-own")!;
    expect(btn.getAttribute("aria-label")).toBe("Responsável: Thiago Souza");
    expect(btn.querySelector(".d4-ix-own-n")?.textContent).toBe("Thiago");
  });

  it("sem responsável mostra Atribuir", () => {
    render(<AssigneePopover conversationId="c1" variant="d4-head" />);
    const btn = document.querySelector(".d4-ix-own")!;
    expect(btn.getAttribute("aria-label")).toBe("Responsável: ninguém");
    expect(btn.textContent).toContain("Atribuir");
  });
});

describe("ConversationResolveButton variant d4", () => {
  it("Encerrar com rótulo visível e texto para leitor de tela", () => {
    render(<ConversationResolveButton conversationId="c1" variant="d4" />);
    const btn = document.querySelector(".d4-ix-resolve") as HTMLButtonElement;
    expect(btn.textContent).toBe("Encerrar conversa");
    expect(btn.querySelector(".d4-ix-resolve-x")?.textContent).toBe("Encerrar");
    fireEvent.click(btn);
    expect(h.toggle).toHaveBeenCalled();
  });

  it("conversa encerrada vira Reabrir", () => {
    render(<ConversationResolveButton conversationId="c1" isResolved variant="d4" />);
    expect(document.querySelector(".d4-ix-resolve-x")?.textContent).toBe("Reabrir");
  });
});

describe("ConversationActionsMenu variant d4", () => {
  it("abre menu com foco no primeiro item, setas navegam e Esc devolve o foco", () => {
    render(
      withQuery(
        <ConversationActionsMenu
          conversationId="c1"
          isResolved={false}
          variant="d4"
          onTransfer={() => {}}
          onSearchInConversation={() => {}}
        />,
      ),
    );
    const trigger = screen.getByRole("button", { name: "Mais ações da conversa" });
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const menu = screen.getByRole("menu", { name: "Ações da conversa" });
    expect(menu.closest(".d4-menu")).toBeTruthy();
    // itens desabilitados (ex.: "Devolver à IA" sem agente de IA) ficam fora do foco
    const items = screen
      .getAllByRole("menuitem")
      .filter((el) => !(el as HTMLButtonElement).disabled);
    expect(screen.getByRole("menuitem", { name: "Transferir conversa" })).toBeTruthy();
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(menu, { key: "End" });
    expect(document.activeElement).toBe(items[items.length - 1]);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("Transferir chama onTransfer e fecha; rodapé de assinatura aparece", () => {
    const onTransfer = vi.fn();
    render(
      withQuery(
        <ConversationActionsMenu
          conversationId="c1"
          isResolved={false}
          variant="d4"
          onTransfer={onTransfer}
          d4Footer={<div data-testid="sig">Assinatura</div>}
        />,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Mais ações da conversa" }));
    expect(screen.getByTestId("sig")).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "Transferir conversa" }));
    expect(onTransfer).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("Encerrar vem primeiro, na ordem do protótipo, e a assinatura fica fora do menu", () => {
    const onToggleResolve = vi.fn();
    render(
      withQuery(
        <ConversationActionsMenu
          conversationId="c1"
          isResolved={false}
          variant="d4"
          onToggleResolve={onToggleResolve}
          onOpenFavorites={() => {}}
          onTransfer={() => {}}
          d4Footer={<div data-testid="sig">Assinatura</div>}
        />,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Mais ações da conversa" }));
    const menu = screen.getByRole("menu", { name: "Ações da conversa" });
    expect(screen.getAllByRole("menuitem").map((el) => el.querySelector("span > span")?.textContent ?? el.textContent)).toEqual([
      "Encerrar conversa",
      "Ocultar eventos",
      "Copiar link da conversa",
      "Enviar para o Bwipo Chat",
      "Mensagens favoritas",
      "Distribuir para departamento",
      "Devolver à IA",
      "Transferir conversa",
      "Buscar na conversa",
    ]);
    expect(menu.contains(screen.getByTestId("sig"))).toBe(false);
    expect(menu.querySelector('[role="radio"]')).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Encerrar conversa" }));
    expect(onToggleResolve).toHaveBeenCalledTimes(1);
  });

  it("Buscar na conversa do ⋯ abre a busca e fecha o menu", () => {
    const onSearch = vi.fn();
    render(withQuery(<ConversationActionsMenu conversationId="c1" isResolved={false} variant="d4" onSearchInConversation={onSearch} />));
    fireEvent.click(screen.getByRole("button", { name: "Mais ações da conversa" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Buscar na conversa" }));
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("Encerrar do ⋯ e do cabeçalho pedem a mesma permissão", () => {
    h.denied = "conversation:resolve";
    render(
      withQuery(
        <>
          <ConversationResolveButton variant="d4" conversationId="c1" isResolved={false} />
          <ConversationActionsMenu conversationId="c1" isResolved={false} variant="d4" onToggleResolve={vi.fn()} />
        </>,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Mais ações da conversa" }));
    expect(screen.getAllByRole("menuitem").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Encerrar/)).toBeNull();
    h.denied = "";
  });

  it("o pedido do ⋯ faz o mesmo que clicar em Encerrar", () => {
    const { rerender } = render(<ConversationResolveButton conversationId="c1" variant="d4" openRequest={0} />);
    expect(h.toggle).not.toHaveBeenCalled();
    rerender(<ConversationResolveButton conversationId="c1" variant="d4" openRequest={1} />);
    expect(h.toggle).toHaveBeenCalledTimes(1);
  });

  it("conversa encerrada não oferece Transferir", () => {
    render(
      withQuery(<ConversationActionsMenu conversationId="c1" isResolved variant="d4" onTransfer={() => {}} />),
    );
    fireEvent.click(screen.getByRole("button", { name: "Mais ações da conversa" }));
    expect(screen.queryByRole("menuitem", { name: "Transferir conversa" })).toBeNull();
  });
});

describe("TransferPopover hideTrigger + openRequest", () => {
  it("sem gatilho próprio; abre quando o pedido muda", () => {
    const { rerender } = render(<TransferPopover conversationId="c1" hideTrigger openRequest={0} />);
    expect(screen.queryByRole("button", { name: "Transferir conversa" })).toBeNull();
    expect(screen.queryByText("Escolha um agente e/ou um departamento.")).toBeNull();
    rerender(<TransferPopover conversationId="c1" hideTrigger openRequest={1} />);
    expect(screen.getByText("Escolha um agente e/ou um departamento.")).toBeTruthy();
  });
});

describe("useComposerSignature — sincronia entre instâncias", () => {
  it("mudar em uma instância (⋯ do cabeçalho) atualiza a outra (composer)", () => {
    const a = renderHook(() => useComposerSignature({ agentName: "Ana", signatureAllowed: true }));
    const b = renderHook(() => useComposerSignature({ agentName: "Ana", signatureAllowed: true }));
    const before = b.result.current.sigEnabled;
    act(() => a.result.current.persistSigEnabled(!before));
    expect(b.result.current.sigEnabled).toBe(!before);
    act(() => a.result.current.persistSigValue("Ana · Vendas"));
    expect(b.result.current.sigValue).toBe("Ana · Vendas");
  });
});
