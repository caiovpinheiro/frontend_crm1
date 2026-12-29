/** @vitest-environment jsdom */
/**
 * Inbox parte C na nova interface (D4): busca "Buscar pessoa…" no campo
 * `.search` do kit, "Transferir também o dono do negócio?" no segmentado
 * `.seg`.
 * A janela de Transferir é testada em `transfer-dialog-d4.test.tsx`.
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
