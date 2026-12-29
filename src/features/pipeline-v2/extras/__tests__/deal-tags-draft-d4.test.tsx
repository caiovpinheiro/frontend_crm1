/** @vitest-environment jsdom */
/** "+" das tags no card, na Lista e na fila do Flow: rascunho com Salvar e Cancelar, como na produção. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ listTags: vi.fn(), addDealTag: vi.fn(), removeDealTag: vi.fn() }));
vi.mock("@/features/pipeline-v2/api/deal-tags", () => api);
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { DealTagsDraftD4 } from "@/features/pipeline-v2/extras/deal-tags-draft-d4";

const tag = (name: string) => ({ id: name, name, color: null });
beforeEach(() => {
  api.listTags.mockReset().mockResolvedValue(["Quente", "Frio"].map(tag));
  api.addDealTag.mockReset().mockResolvedValue({});
  api.removeDealTag.mockReset().mockResolvedValue({});
});
afterEach(cleanup);

async function open() {
  fireEvent.click(screen.getByRole("button", { name: "Gerenciar tags" }));
  return screen.findByRole("option", { name: /Frio/ });
}
const setup = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DealTagsDraftD4 dealId="d1" currentTags={[tag("Quente")]} pipelineId="p1" trigger={<span>Gerenciar tags</span>} />
    </QueryClientProvider>,
  );
const save = () => screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement;

it("marcar e desmarcar não grava; Salvar grava uma vez e fecha", async () => {
  setup();
  fireEvent.click(await open());
  fireEvent.click(screen.getByRole("option", { name: /Quente/ }));
  expect(api.addDealTag).not.toHaveBeenCalled();
  expect(api.removeDealTag).not.toHaveBeenCalled();
  fireEvent.click(save());
  await waitFor(() => expect(api.addDealTag.mock.calls).toEqual([["d1", { tagId: "Frio" }]]));
  expect(api.removeDealTag.mock.calls).toEqual([["d1", "Quente"]]);
  await waitFor(() => expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull());
});

it("sem mudança não salva; Cancelar descarta o rascunho", async () => {
  setup();
  const frio = await open();
  expect(save().disabled).toBe(true);
  fireEvent.click(frio);
  expect(save().disabled).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull());
  expect((await open()).getAttribute("aria-selected")).toBe("false");
  expect(api.addDealTag).not.toHaveBeenCalled();
});

it("se a gravação falha, a lista fica aberta com o rascunho", async () => {
  api.addDealTag.mockRejectedValue(new Error("fora do ar"));
  setup();
  fireEvent.click(await open());
  fireEvent.click(save());
  await waitFor(() => expect(api.addDealTag).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(save().disabled).toBe(false));
  expect(screen.getByRole("option", { name: /Frio/ }).getAttribute("aria-selected")).toBe("true");
});
