/** @vitest-environment jsdom */
/** Etiquetas do negócio na D4: marcar, desmarcar e Limpar usam as chamadas de sempre. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ listTags: vi.fn(), addDealTag: vi.fn(), removeDealTag: vi.fn() }));
vi.mock("@/features/pipeline-v2/api/deal-tags", () => api);

import { DealTagsD4 } from "@/features/pipeline-v2/extras/deal-tags-d4";

const tag = (n: string) => ({ id: n, name: n, color: "#ef4444" });

function abrir(board = false) {
  api.listTags.mockResolvedValue(["Quente", "VIP", "Novo", "Frio"].map(tag));
  api.addDealTag.mockResolvedValue({});
  api.removeDealTag.mockResolvedValue({});
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DealTagsD4 board={board} dealId="d1" currentTags={["Quente", "VIP", "Novo"].map(tag)} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Editar tags do negócio" }));
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("DealTagsD4", () => {
  it("mostra duas e o resto em +N", () => {
    abrir();
    expect(screen.getByText("+1").getAttribute("title")).toBe("Novo");
  });

  it("marcar grava só a tag escolhida", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("option", { name: /Frio/ }));
    await waitFor(() => expect(api.addDealTag).toHaveBeenCalledWith("d1", { tagId: "Frio" }));
    expect(api.removeDealTag).not.toHaveBeenCalled();
  });

  it("desmarcar tira só a escolhida", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("option", { name: /VIP/ }));
    await waitFor(() => expect(api.removeDealTag.mock.calls).toEqual([["d1", "VIP"]]));
  });

  it("Limpar tira todas, não só a primeira", async () => {
    abrir();
    await screen.findByRole("option", { name: /Frio/ });
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    await waitFor(() => expect(api.removeDealTag.mock.calls.map((c) => c[1])).toEqual(["Quente", "VIP", "Novo"]));
    expect(api.addDealTag).not.toHaveBeenCalled();
  });

  it("no Pipeline permite criar tag, como hoje; na Inbox não", async () => {
    abrir(true);
    await screen.findByRole("option", { name: /Frio/ });
    fireEvent.change(screen.getByPlaceholderText("Buscar tag…"), { target: { value: "Retorno" } });
    fireEvent.click(screen.getByText(/Criar etiqueta/));
    await waitFor(() => expect(api.addDealTag.mock.calls).toEqual([["d1", { tagName: "Retorno" }]]));
    cleanup();
    abrir();
    await screen.findByRole("option", { name: /Frio/ });
    fireEvent.change(screen.getByPlaceholderText("Buscar tag…"), { target: { value: "Retorno" } });
    expect(screen.queryByText(/Criar etiqueta/)).toBeNull();
  });

  it("no card do funil é só o botão: abre a mesma lista e grava igual", async () => {
    api.listTags.mockResolvedValue(["Quente", "Frio"].map(tag));
    api.addDealTag.mockResolvedValue({});
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DealTagsD4 board dealId="d1" currentTags={[tag("Quente")]} trigger={<span>Gerenciar tags</span>} />
      </QueryClientProvider>,
    );
    expect(screen.queryByText("Quente")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Gerenciar tags" }));
    fireEvent.click(await screen.findByRole("option", { name: /Frio/ }));
    await waitFor(() => expect(api.addDealTag.mock.calls).toEqual([["d1", { tagId: "Frio" }]]));
  });
});
