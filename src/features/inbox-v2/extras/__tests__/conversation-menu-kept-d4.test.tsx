/** @vitest-environment jsdom */
/**
 * A janela "Transferir conversa" não tira nada do menu ⋯ da nova interface: "Assumir conversa",
 * "Devolver à IA" e "Distribuir para departamento" continuam, sem exigir permissão nova.
 */
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ assign: vi.fn(), distribute: vi.fn(), asked: new Set<string>() }));

vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "me" } } }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
// Usuário sem NENHUMA permissão: o que continuar aparecendo não depende de permissão na tela.
vi.mock("@/components/auth/require-permission", () => ({
  RequirePermission: ({ permission }: { permission: string; children: ReactNode }) => {
    h.asked.add(permission);
    return null;
  },
}));
vi.mock("@/features/inbox-v2/hooks", () => ({
  useAssignConversation: () => ({ mutate: h.assign, isPending: false }),
}));
vi.mock("@/features/distribution/hooks", () => ({
  useExecuteDistribution: () => ({ mutate: h.distribute, isPending: false }),
}));
vi.mock("@/features/team-chat/send-to-chat-dialog", () => ({ useSendToChat: () => ({ openShare: vi.fn() }) }));
vi.mock("@/components/crm/chat-timeline", () => ({
  useHideChatEvents: () => ({ hideEvents: false, toggleHideEvents: vi.fn() }),
}));
vi.mock("../deal-owner-scope-choice", () => ({
  DealOwnerScopeChoice: () => null,
  useCachedConversationDepartmentId: () => null,
  useDepartmentKeepsDealOwner: () => false,
}));
vi.mock("@/features/conversations-settings/hooks/use-departments", () => ({ useDepartments: () => ({ data: [], isLoading: false }) }));

import { AssumeConversationButtonD4, ConversationActionsMenu } from "../conversation-actions-menu";

function openMenu(props: { assigneeType?: string; isResolved?: boolean } = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(["inbox-ai-agents-active"], { agents: [{ userId: "ai1", name: "Bia" }] });
  qc.setQueryData(["inbox-distribute-departments"], [{ id: "d1", name: "Vendas", requireTabulationOnClose: false }]);
  render(
    <QueryClientProvider client={qc}>
      <ConversationActionsMenu
        conversationId="c1"
        contactId="ct1"
        isResolved={props.isResolved ?? false}
        assigneeType={props.assigneeType}
        variant="d4"
        onTransfer={() => {}}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Mais ações da conversa" }));
}

const item = (name: string | RegExp) => screen.queryByRole("menuitem", { name });

beforeEach(() => {
  h.assign.mockReset();
  h.distribute.mockReset();
  h.asked.clear();
});
afterEach(cleanup);

describe("menu ⋯ da D4 depois da janela de Transferir", () => {
  it("sem permissão: só 'Transferir conversa' some; os outros três continuam", () => {
    openMenu();
    expect(item("Transferir conversa")).toBeNull();
    expect(item(/^Devolver à IA/)).toBeTruthy();
    expect(item("Distribuir para departamento")).toBeTruthy();
    expect([...h.asked].sort()).toEqual(["conversation:transfer", "team_chat:send"]);
  });

  it("Assumir conversa (quando a IA atende) manda a mesma atribuição", () => {
    openMenu({ assigneeType: "AI" });
    fireEvent.click(item("Assumir conversa")!);
    expect(h.assign.mock.calls[0][0]).toEqual({ conversationId: "c1", assignedToId: "me", keepDealOwner: false });
  });

  it("Assumir atendimento no cabeçalho: aparece quando o item do ⋯ aparece e manda a mesma chamada", () => {
    for (const type of [undefined, null, "HUMAN"]) {
      const { container } = render(<AssumeConversationButtonD4 conversationId="c1" assigneeType={type} />);
      expect(container.innerHTML).toBe("");
      cleanup();
    }
    openMenu({ assigneeType: "AI" });
    fireEvent.click(item("Assumir conversa")!);
    cleanup();
    render(<AssumeConversationButtonD4 conversationId="c1" assigneeType="AI" />);
    fireEvent.click(screen.getByRole("button", { name: "Assumir atendimento" }));
    expect(h.assign.mock.calls[1][0]).toEqual(h.assign.mock.calls[0][0]);
    expect([...h.asked]).not.toContain("conversation:reassign_others");
  });

  it("Assumir atendimento só com o ícone (espaço estreito): o nome acessível e a dica continuam dizendo a ação", () => {
    render(<AssumeConversationButtonD4 conversationId="c1" assigneeType="AI" />);
    const b = screen.getByRole("button", { name: "Assumir atendimento" });
    // O nome não depende do texto que some da tela.
    expect(b.getAttribute("aria-label")).toBe("Assumir atendimento");
    expect(b.getAttribute("title")).toMatch(/^Assumir atendimento/);
    expect(b.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("Devolver à IA atribui ao agente ativo", () => {
    openMenu();
    fireEvent.click(item(/^Devolver à IA/)!);
    expect(h.assign.mock.calls[0][0]).toEqual({ conversationId: "c1", assignedToId: "ai1", keepDealOwner: false });
  });

  it("Distribuir p/ departamento chama a distribuição do departamento", () => {
    openMenu();
    fireEvent.click(item("Distribuir para departamento")!);
    fireEvent.click(item("Vendas")!);
    expect(h.distribute.mock.calls[0][0]).toEqual({
      conversationId: "c1",
      contactId: "ct1",
      departmentIds: ["d1"],
      reassign: true,
      keepDealOwner: false,
    });
  });

  it("conversa encerrada: como hoje, sem distribuir", () => {
    openMenu({ isResolved: true });
    expect(item("Distribuir para departamento")).toBeNull();
    expect(item(/^Devolver à IA/)).toBeTruthy();
  });
});
