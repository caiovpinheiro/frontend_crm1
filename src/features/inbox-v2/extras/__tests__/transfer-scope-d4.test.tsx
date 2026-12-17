/** @vitest-environment jsdom */
/**
 * Inbox parte C na nova interface (D4): busca "Buscar pessoa…" no campo
 * `.search` do kit, "Transferir também o dono do negócio?" no segmentado
 * `.seg` e o popover de Transferir com o visual de menu D4.
 */
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  transfer: vi.fn(),
  users: [
    { id: "u1", name: "Thiago Souza", email: "t@x", imageUrl: null, type: "HUMAN" },
    { id: "u2", name: "Rafael Lima", email: "r@x", imageUrl: null, type: "HUMAN" },
  ],
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/auth/require-permission", () => ({
  RequirePermission: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/features/inbox-v2/hooks", () => ({
  useTeamUsers: () => ({ data: h.users, isLoading: false }),
  useAssignConversation: () => ({ mutate: vi.fn(), isPending: false }),
  useTransferConversation: () => ({ mutate: h.transfer, isPending: false }),
}));
vi.mock("@/features/conversations-settings/hooks/use-departments", () => ({
  useDepartments: () => ({ data: [{ id: "d1", name: "Vendas", color: "#2563eb" }], isLoading: false }),
}));
vi.mock("@tanstack/react-query", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-query")>()),
  useQueryClient: () => ({ getQueriesData: () => [] }),
}));

import { DealOwnerScopeChoice } from "../deal-owner-scope-choice";
import { TransferPopover } from "../transfer-popover";

function setD4(on: boolean) {
  document.documentElement.classList.toggle("ui-d4", on);
}

beforeEach(() => setD4(true));
afterEach(() => {
  cleanup();
  setD4(false);
  h.transfer.mockReset();
});

describe("DealOwnerScopeChoice (D4)", () => {
  it("rádios no segmentado, com rótulo ligado ao grupo", () => {
    const onChange = vi.fn();
    render(<DealOwnerScopeChoice keepDealOwner={false} onChange={onChange} />);
    const group = screen.getByRole("radiogroup", { name: "Transferir também o dono do negócio?" });
    expect(group.className).toContain("d4-seg");
    const both = screen.getByRole("radio", { name: "Conversa e negócio" });
    const only = screen.getByRole("radio", { name: "Só a conversa" });
    expect(both.getAttribute("aria-checked")).toBe("true");
    expect(only.className).toBe("d4-seg-item");
    fireEvent.click(only);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("fora da D4 mantém o seletor atual", () => {
    setD4(false);
    render(<DealOwnerScopeChoice keepDealOwner={false} onChange={() => {}} />);
    expect(screen.getByRole("radiogroup").className).not.toContain("d4-seg");
  });
});

describe("TransferPopover (D4)", () => {
  function open() {
    const r = render(<TransferPopover conversationId="c1" hideTrigger openRequest={0} />);
    r.rerender(<TransferPopover conversationId="c1" hideTrigger openRequest={1} />);
    return r;
  }

  it("diálogo D4 com busca, pessoas como botões alternáveis e rodapé", () => {
    open();
    const dialog = screen.getByRole("dialog", { name: "Transferir conversa" });
    expect(dialog.className).toContain("d4-xfer");
    const search = screen.getByRole("searchbox", { name: "Buscar pessoa" });
    expect(search.closest(".d4-search")).toBeTruthy();
    fireEvent.change(search, { target: { value: "rafa" } });
    expect(screen.queryByRole("button", { name: /Thiago/ })).toBeNull();
    const rafael = screen.getByRole("button", { name: /Rafael Lima/ });
    expect(rafael.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(rafael);
    expect(rafael.getAttribute("aria-pressed")).toBe("true");
    const confirm = screen.getByRole("button", { name: "Transferir" });
    expect(confirm.className).toContain("d4-btn-primary");
    expect((confirm as HTMLButtonElement).disabled).toBe(false);
  });

  it("Esc fecha o diálogo", () => {
    open();
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Transferir conversa" }), { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Transferir conversa" })).toBeNull();
  });
});
