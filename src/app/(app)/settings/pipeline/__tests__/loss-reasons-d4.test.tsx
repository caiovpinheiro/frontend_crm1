/** @vitest-environment jsdom */
/**
 * Motivos de perda na nova interface: cada mudança grava na hora, com as chamadas da produção
 * (9d527c29, settings/pipeline/lost-stage-reasons.tsx:58-262). Sem barra de Salvar.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/settings/loss-reasons",
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/features/pipeline-v2/hooks", () => ({
  usePipelines: () => ({ data: [{ id: "p1", name: "Vendas", isDefault: true }], isLoading: false, isError: false }),
}));

import { LossReasonsScreenD4 } from "../loss-reasons-d4";

type Reason = { id: string; label: string; position: number; linkId: string };
let meta: { id: string; name: string; lossReasonRequired: boolean; lossReasonAllowOther: boolean; reasons: Reason[] };
let sent: string[] = [];
const names: Record<string, string> = { r1: "Preço", r2: "Prazo", r3: "Sumiu", novo: "Concorrente" };
const list = (ids: string[]) => ids.map((id, position) => ({ id, label: names[id]!, position, linkId: `l-${id}` }));

beforeEach(() => {
  sent = [];
  meta = { id: "p1", name: "Vendas", lossReasonRequired: true, lossReasonAllowOther: true, reasons: list(["r1", "r2", "r3"]) };
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(input), "http://x").pathname;
    if (init?.method && init.method !== "GET") {
      const { reasonIds, ...rest } = JSON.parse(String(init.body)) as { reasonIds?: string[] };
      sent.push(`${init.method} ${path} ${String(init.body)}`);
      if (path === "/api/settings/loss-reasons") return new Response(JSON.stringify({ id: "novo" }));
      if (path.startsWith("/api/pipelines/")) meta = { ...meta, ...rest, ...(reasonIds ? { reasons: list(reasonIds) } : {}) };
    }
    return new Response(JSON.stringify(meta));
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function open() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <LossReasonsScreenD4 />
    </QueryClientProvider>,
  );
  return screen.findByLabelText("Novo motivo");
}
const LINK = "PUT /api/pipelines/p1/loss-reasons";
const lastSent = (calls: string[]) => waitFor(() => expect(sent).toEqual(calls));

describe("Motivos de perda (D4): grava a cada mudança", () => {
  it("exigir motivo grava só a chave dela", async () => {
    await open();
    fireEvent.click(screen.getByRole("switch", { name: /Exigir motivo/ }));
    await lastSent([`${LINK} {"lossReasonRequired":false}`]);
    expect(screen.queryByRole("button", { name: /^Salvar/ })).toBeNull();
    // desligado: a lista e o campo novo ficam parados, como na produção
    await waitFor(() => expect((screen.getByLabelText("Novo motivo") as HTMLInputElement).disabled).toBe(true));
    expect((screen.getByRole("button", { name: "Excluir motivo Preço" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("aceitar motivo fora da lista, no ⋯", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Mais opções dos motivos" }));
    fireEvent.click(await screen.findByText("Aceitar motivo fora da lista"));
    await lastSent([`${LINK} {"lossReasonAllowOther":false}`]);
  });

  it("mudar a ordem e excluir mandam a lista de ids", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Mover Prazo para cima" }));
    await lastSent([`${LINK} {"reasonIds":["r2","r1","r3"]}`]);
    fireEvent.click(screen.getByRole("button", { name: "Excluir motivo Sumiu" }));
    await lastSent([`${LINK} {"reasonIds":["r2","r1","r3"]}`, `${LINK} {"reasonIds":["r2","r1"]}`]);
  });

  it("renomear grava ao sair do campo; vazio volta ao nome anterior", async () => {
    await open();
    const input = screen.getByLabelText("Nome do motivo 1") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "  " } });
    fireEvent.blur(input);
    expect(input.value).toBe("Preço");
    fireEvent.change(input, { target: { value: " Preço alto " } });
    expect(sent).toEqual([]);
    fireEvent.blur(input);
    await lastSent(['PUT /api/settings/loss-reasons/r1 {"label":"Preço alto"}']);
  });

  it("novo motivo: cria e liga ao funil, uma vez só mesmo saindo do campo pelo botão", async () => {
    const input = await open();
    fireEvent.change(input, { target: { value: " Concorrente " } });
    fireEvent.blur(input);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    await lastSent([
      'POST /api/settings/loss-reasons {"label":"Concorrente"}',
      `${LINK} {"reasonIds":["r1","r2","r3","novo"]}`,
    ]);
    await waitFor(() => expect((screen.getByLabelText("Novo motivo") as HTMLInputElement).value).toBe(""));
  });
});
