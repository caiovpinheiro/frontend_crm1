/** @vitest-environment jsdom */
/**
 * Ações da Lista D4: reaproveitam os menus do Kanban D4 (mover de etapa,
 * responsável, "⋯") com as mesmas permissões, e a Lista recarrega quando
 * uma alteração termina.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const perms = vi.hoisted(() => ({ set: new Set<string>(["deal:edit", "deal:transfer_owner"]) }));
const seen = vi.hoisted(() => ({ move: [] as Record<string, unknown>[], owner: [] as Record<string, unknown>[], more: [] as Record<string, unknown>[] }));

vi.mock("@/hooks/use-my-permissions", () => ({ useCan: (p: string) => perms.set.has(p) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/link", () => ({
  default: ({ children, href }: { children?: ReactNode; href: string }) => <a href={href}>{children}</a>,
}));
vi.mock("@/components/sales-hub/deal-actions", () => ({
  DealMoveStageButton: (p: Record<string, unknown>) => {
    seen.move.push(p);
    return <button type="button">mover</button>;
  },
}));
vi.mock("@/features/pipeline-v2/extras", () => ({
  AssigneePopover: (p: Record<string, unknown>) => {
    seen.owner.push(p);
    return <button type="button">dono</button>;
  },
  DealActionsMenu: (p: Record<string, unknown>) => {
    seen.more.push(p);
    return <button type="button">mais</button>;
  },
}));

import type { DealListRow } from "@/components/crm/deal-list-table";
import { useDealListRowActionsD4 } from "../list-row-actions-d4";

afterEach(() => {
  cleanup();
  seen.move.length = 0;
  seen.owner.length = 0;
  seen.more.length = 0;
  perms.set = new Set(["deal:edit", "deal:transfer_owner"]);
});

const row = (over: Partial<DealListRow> = {}): DealListRow => ({
  id: "d1",
  number: 7,
  dealTitle: "Acme",
  contactName: "Ana",
  contactInitials: "A",
  avatarColor: "#123",
  value: "R$ 1",
  stageName: "Proposta",
  stageColor: "#a0a",
  stageId: "st-3",
  stagePosition: 2,
  ownerId: "u1",
  ownerName: "Gestor",
  createdAt: "",
  lastInteractionAt: null,
  status: "OPEN",
  ...over,
});

const stages = [
  { id: "st-1", name: "Novo", color: "#00f", position: 0 },
  { id: "st-3", name: "Proposta", color: null, position: 2, isLost: false },
];

function setup(enabled = true) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  const hook = renderHook(
    () => useDealListRowActionsD4({ enabled, pipelineId: "pl-1", pipelineStages: stages, statusFilter: "OPEN" }),
    { wrapper },
  );
  const show = (node: ReactNode) => render(<>{node}</>, { wrapper });
  return { qc, actions: hook.result.current, show };
}

describe("useDealListRowActionsD4", () => {
  it("fora da nova interface não monta ações", () => {
    expect(setup(false).actions).toBeUndefined();
  });

  it("etapa: botão D4 de mover com as etapas do funil e o pedido do \"⋯\"", () => {
    const { actions, show } = setup();
    show(actions!.stage(row(), { openRequest: 3 }));
    const p = seen.move[0];
    expect(p.deal).toEqual({ id: "d1", stageId: "st-3" });
    expect(p.d4).toEqual({ name: "Proposta", tone: 3 });
    expect(p.openRequest).toBe(3);
    expect((p.stages as { id: string; color: string; pipelineId: string }[]).map((s) => [s.id, s.color, s.pipelineId])).toEqual([
      ["st-1", "#00f", "pl-1"],
      ["st-3", "", "pl-1"],
    ]);
  });

  it("etapa sem id vira pílula só de leitura", () => {
    const { actions, show } = setup();
    const { container } = show(actions!.stage(row({ stageId: null }), { openRequest: 0 }));
    expect(seen.move).toHaveLength(0);
    expect(container.querySelector("button")).toBeNull();
    expect(container.textContent).toContain("Proposta");
  });

  it("responsável: mesmo popover do Kanban, com \"+ Responsável\" quando não há dono", () => {
    const { actions, show } = setup();
    show(actions!.owner(row({ ownerId: null, ownerName: null }), { openRequest: 1 }));
    const p = seen.owner[0];
    expect(p).toMatchObject({ dealId: "d1", currentOwnerId: null, pipelineId: "pl-1", statusFilter: "OPEN", openRequest: 1 });
    const t = render(<>{p.trigger as ReactNode}</>);
    expect(t.container.textContent).toBe("+ Responsável");
  });

  it("\"⋯\": trocar responsável segue as permissões do Kanban D4", () => {
    const fns = { onMoveStage: vi.fn(), onChangeOwner: vi.fn() };
    let { actions, show } = setup();
    show(actions!.more(row(), fns));
    expect(seen.more[0]).toMatchObject({ variant: "d4", dealId: "d1", currentStatus: "OPEN", ariaLabel: "Mais ações de Acme" });
    expect(seen.more[0].onChangeOwner).toBe(fns.onChangeOwner);
    expect(seen.more[0].onMoveStage).toBe(fns.onMoveStage);

    cleanup();
    perms.set = new Set(["deal:edit"]);
    ({ actions, show } = setup());
    show(actions!.more(row(), fns));
    expect(seen.more[1].onChangeOwner).toBeUndefined();
    show(actions!.more(row({ ownerId: null }), fns));
    expect(seen.more[2].onChangeOwner).toBe(fns.onChangeOwner);
    show(actions!.more(row({ stageId: null }), fns));
    expect(seen.more[3].onMoveStage).toBeUndefined();
  });

  it("recarrega a Lista quando uma alteração termina", async () => {
    const { qc } = setup();
    const spy = vi.spyOn(qc, "invalidateQueries");
    await act(async () => {
      await qc.getMutationCache().build(qc, { mutationFn: async () => "ok" }).execute(undefined);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["deals-list"] });
  });
});
