/** @vitest-environment jsdom */
/** Excluir segmento na nova interface (D4): 409 mostra a `message` do servidor na janela aberta; 200 fecha e atualiza. */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: { permissions: ["*"] } }), useCan: () => true }));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ role: "ADMIN", isSuperAdmin: false }) }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import SegmentsPage from "./campaigns-segments";

const segs = [{ id: "s1", name: "Clientes ativos", filters: {}, createdAt: "2026-12-01T10:00:00Z" }];
let deleteResponse: () => Response;
const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  if ((init?.method ?? "GET") === "DELETE") return deleteResponse();
  if (url.endsWith("/api/segments")) return new Response(JSON.stringify({ segments: segs }), { status: 200 });
  if (url.endsWith("/api/tags")) return new Response(JSON.stringify({ tags: [] }), { status: 200 });
  return new Response(JSON.stringify({ count: 0, sample: [] }), { status: 200 });
});

function ui() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <SegmentsPage variant="d4" />
    </QueryClientProvider>,
  );
}
async function openDelete() {
  ui();
  fireEvent.click(await screen.findByRole("button", { name: "Excluir" }));
  await waitFor(() => expect(document.querySelector("dialog")).not.toBeNull());
  const dlg = document.querySelector("dialog")!;
  expect(dlg.textContent).toContain("Confira antes se alguma campanha em rascunho ou agendada usa este segmento.");
  const before = segmentGets().length;
  fireEvent.click([...dlg.querySelectorAll("button")].find((b) => /Excluir segmento/.test(b.textContent ?? ""))!);
  return { dlg, before };
}
// jsdom não tem showModal (sem atributo open): aberta = a janela continua no documento.
const isOpen = (d: HTMLDialogElement) => d.isConnected;
const deletes = () => fetchMock.mock.calls.filter(([, i]) => i?.method === "DELETE");
const segmentGets = () => fetchMock.mock.calls.filter(([u, i]) => !i?.method && String(u).endsWith("/api/segments"));

beforeEach(() => { fetchMock.mockClear(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Excluir segmento (D4)", () => {
  it("409: a mensagem do servidor aparece como texto e a janela continua aberta", async () => {
    const message = "Não dá para excluir: as campanhas <b>Black Friday</b> e Natal usam este segmento.";
    deleteResponse = () => new Response(JSON.stringify({ message }), { status: 409 });
    const { dlg } = await openDelete();
    await waitFor(() => expect(dlg.textContent).toContain(message));
    expect(dlg.querySelector("b")).toBeNull();
    expect(isOpen(dlg)).toBe(true);
    expect(deletes()).toHaveLength(1);
    expect(String(deletes()[0][0])).toMatch(/\/api\/segments\/s1$/);
  });

  it("200: fecha a janela e busca a lista de novo", async () => {
    deleteResponse = () => new Response(null, { status: 200 });
    const { dlg, before } = await openDelete();
    await waitFor(() => expect(isOpen(dlg)).toBe(false));
    await waitFor(() => expect(segmentGets().length).toBeGreaterThan(before));
  });

  it("500: mostra o aviso de erro de sempre na janela aberta", async () => {
    deleteResponse = () => new Response(JSON.stringify({ message: "interno" }), { status: 500 });
    const { dlg } = await openDelete();
    await waitFor(() => expect(dlg.textContent).toContain("Erro ao excluir."));
    expect(dlg.textContent).not.toContain("interno");
    expect(isOpen(dlg)).toBe(true);
  });

  it("404: trata como já excluído, fecha, atualiza e avisa", async () => {
    deleteResponse = () => new Response(JSON.stringify({ message: "não encontrado" }), { status: 404 });
    const { dlg, before } = await openDelete();
    await waitFor(() => expect(isOpen(dlg)).toBe(false));
    await waitFor(() => expect(segmentGets().length).toBeGreaterThan(before));
    expect(await screen.findByText("Este segmento já não existe", { selector: "[role=status]" })).toBeTruthy();
  });
});
