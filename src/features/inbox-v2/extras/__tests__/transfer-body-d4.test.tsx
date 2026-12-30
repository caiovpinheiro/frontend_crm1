/** @vitest-environment jsdom */
/**
 * Janela "Transferir conversa" (D4) com pessoa escolhida e a aba Departamento aberta: o que sai na rede,
 * com o hook de verdade. Os corpos esperados são os da produção (9d527c29: `transfer-popover.tsx`
 * `handleConfirm` e `use-conversation-actions.ts` `useTransferConversation`).
 */
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: { permissions: ["*"] } }), useCan: () => true }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "eu" } } }) }));
vi.mock("@/components/crm/tooltip-glass", () => ({ TooltipGlass: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/features/inbox-v2/hooks", async () => ({
  useTeamUsers: () => ({ data: [{ id: "u2", name: "Rafael Lima", email: "r@x" }], isLoading: false }),
  useTransferConversation: (
    await vi.importActual<typeof import("@/features/inbox-v2/hooks/use-conversation-actions")>(
      "@/features/inbox-v2/hooks/use-conversation-actions",
    )
  ).useTransferConversation,
}));
vi.mock("@/features/conversations-settings/hooks/use-departments", () => ({
  useDepartments: () => ({ data: [{ id: "d2", name: "Suporte", keepDealOwner: true }], isLoading: false }),
}));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import { TransferPopover } from "../transfer-popover";

const bodies: unknown[] = [];
beforeEach(() => {
  bodies.length = 0;
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === "POST") bodies.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ conversation: {}, distribution: null }), { status: 200 });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const q = { hidden: true } as const;
const dialog = () => document.querySelector("dialog") as HTMLDialogElement;
const inDialog = () => within(dialog());
const go = () => dialog().querySelector<HTMLButtonElement>(".d4-jan-go")!;

function openWithPerson() {
  const client = new QueryClient();
  const tree = (openRequest: number) => (
    <QueryClientProvider client={client}>
      <TransferPopover conversationId="c1" currentAssigneeId={null} currentDepartmentId={null} hideTrigger openRequest={openRequest} />
    </QueryClientProvider>
  );
  // Como no ⋯: a janela abre quando o pedido muda.
  render(tree(0)).rerender(tree(1));
  fireEvent.click(inDialog().getByRole("radio", { ...q, name: /Rafael Lima/ }));
  fireEvent.click(inDialog().getByRole("button", { ...q, name: "Departamento" }));
}
const remove = () => inDialog().queryByRole("button", { ...q, name: "Tirar Rafael Lima da transferência" });

describe("Transferir: pessoa escolhida vista na aba Departamento", () => {
  it("confirmar envia o mesmo corpo da produção", async () => {
    openWithPerson();
    expect(dialog().textContent).toContain("Pessoa escolhida: Rafael Lima");
    fireEvent.click(inDialog().getByRole("radio", { ...q, name: /Suporte/ }));
    fireEvent.click(go());
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({ action: "transfer", assignedToId: "u2", departmentId: "d2", keepDealOwner: true });
  });

  it("o × tira a pessoa do envio", async () => {
    openWithPerson();
    fireEvent.click(inDialog().getByRole("radio", { ...q, name: /Suporte/ }));
    fireEvent.click(remove()!);
    expect(remove()).toBeNull();
    fireEvent.click(go());
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({ action: "transfer", departmentId: "d2", keepDealOwner: true });
  });

  it("o × sem mais nada escolhido desliga o confirmar e deixa o foco na aba", () => {
    openWithPerson();
    expect(go().disabled).toBe(false);
    fireEvent.click(remove()!);
    expect(go().disabled).toBe(true);
    expect(document.activeElement?.textContent).toBe("Departamento");
    expect(bodies).toHaveLength(0);
  });
});
