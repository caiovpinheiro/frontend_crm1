// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const updateDeal = vi.fn();
vi.mock("@/features/pipeline-v2/api/deals", async (orig) => ({
  ...(await orig<typeof import("@/features/pipeline-v2/api/deals")>()),
  updateDeal: (...a: unknown[]) => updateDeal(...a),
}));
vi.mock("@/features/pipeline-v2/hooks", async (orig) => ({
  ...(await orig<typeof import("@/features/pipeline-v2/hooks")>()),
  usePipelines: () => ({ data: [{ id: "p1", name: "Vendas" }], isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock("@/features/pipeline-v2/hooks/use-pipeline-loss-reasons", async (orig) => ({
  ...(await orig<typeof import("@/features/pipeline-v2/hooks/use-pipeline-loss-reasons")>()),
  usePipelineLossReasons: (id: string | null) => ({
    data: id ? { reasons: [{ id: "r1", label: "Sem orçamento" }] } : undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

import { DealLostReasonD4 } from "@/components/crm/deal-lost-reason-field-d4";

const setup = (value: string | null) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DealLostReasonD4 dealId="d1" value={value} />
    </QueryClientProvider>,
  );

describe("Motivo da perda (D4)", () => {
  beforeEach(() => {
    updateDeal.mockReset().mockResolvedValue({});
  });
  afterEach(cleanup);

  it("escolhe o funil, depois o motivo, e grava só o texto", async () => {
    setup(null);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar motivo da perda" }));
    fireEvent.click(await screen.findByRole("option", { name: "Vendas" }));
    expect(updateDeal).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("option", { name: "Sem orçamento" }));
    await waitFor(() => expect(updateDeal).toHaveBeenCalledWith("d1", { lostReason: "Sem orçamento" }));
  });

  it("limpa o motivo e mostra o erro embaixo do campo", async () => {
    updateDeal.mockRejectedValue(new Error("Sem permissão"));
    setup("Preço");
    fireEvent.click(screen.getByRole("button", { name: "Limpar motivo" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Sem permissão");
    expect(updateDeal).toHaveBeenCalledWith("d1", { lostReason: null });
  });
});
