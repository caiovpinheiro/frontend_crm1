// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiFetch = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} })) as never;
Element.prototype.scrollIntoView = () => {};
Element.prototype.scrollTo = () => {};
vi.mock("@/lib/api", async (orig) => ({ ...(await orig<typeof import("@/lib/api")>()), apiFetch }));
vi.mock("sonner", () => ({ toast: { error: toastError, warning: vi.fn(), success: vi.fn() } }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "a1" }),
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/ai-agents-v2/a1",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../../../_v2-page-shell", () => ({ AppV2PageShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

import AIAgentV2EditPage from "../client-page";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let server: { name: string; active: boolean; draftVersion: number; lastVersionNumber: number };
let draftReply: (() => Promise<Response>) | null;
let metaReply: (() => Promise<Response>) | null;

type Put = { url: string; body: Record<string, unknown> };
const puts = (): Put[] =>
  apiFetch.mock.calls
    .filter(([, init]) => init?.method && init.method !== "GET")
    .map(([url, init]) => ({ url: String(url), body: JSON.parse(String(init.body ?? "{}")) }));
const drafts = () => puts().filter((p) => p.url.endsWith("/draft"));

beforeEach(() => {
  vi.useRealTimers();
  apiFetch.mockReset();
  toastError.mockReset();
  draftReply = null;
  metaReply = null;
  server = { name: "Ana", active: false, draftVersion: 3, lastVersionNumber: 2 };
  document.documentElement.classList.add("ui-d4");
  window.history.replaceState(null, "", "/ai-agents-v2/a1?section=quem");
  apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
    const agent = () => json({ id: "a1", ...server, config: {}, draftConfig: {}, publishedConfig: {}, hasUnpublishedChanges: false });
    if (init?.method === "PUT" && url.endsWith("/draft")) {
      if (draftReply) return draftReply();
      server.draftVersion += 1;
      return agent();
    }
    if (init?.method === "PUT") {
      if (metaReply) return metaReply();
      server.name = JSON.parse(String(init.body)).name;
      return agent();
    }
    if (url === "/api/ai-agents-v2/a1") return agent();
    return json({ models: [], contacts: [], channels: [], users: [], departments: [] });
  });
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
});

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 120_000 } } });

async function open(client = newClient()) {
  const view = render(
    <QueryClientProvider client={client}>
      <AIAgentV2EditPage />
    </QueryClientProvider>,
  );
  const field = (await screen.findByLabelText("Nome do agente")) as HTMLInputElement;
  return { ...view, client, field };
}
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 30))));

describe("sair do editor do agente", () => {
  it("mexer e sair antes de 1,5 s grava uma vez, com a alteração e sem publicar nem ligar", async () => {
    const { field, unmount } = await open();
    fireEvent.change(field, { target: { value: "Bia" } });
    expect(puts()).toHaveLength(0);
    unmount();
    await settle();
    expect(puts().map((p) => p.url)).toEqual(["/api/ai-agents-v2/a1", "/api/ai-agents-v2/a1/draft"]);
    expect(puts()[0].body).toMatchObject({ name: "Bia", active: false });
    expect(puts()[0].body).not.toHaveProperty("confirmAnyChannel");
    expect(drafts()[0].body).toMatchObject({ expectedDraftVersion: 3, config: { name: "Bia" } });
    await new Promise((r) => setTimeout(r, 1700));
    expect(puts()).toHaveLength(2);
    expect(toastError).not.toHaveBeenCalled();
  });

  it("sem mexer, não grava", async () => {
    const { unmount } = await open();
    unmount();
    await settle();
    expect(puts()).toHaveLength(0);
  });

  it("falha avisa uma vez, com o motivo, e não tenta de novo", async () => {
    draftReply = async () => json({ message: "Servidor fora do ar" }, 500);
    const { field, unmount } = await open();
    fireEvent.change(field, { target: { value: "Bia" } });
    unmount();
    await settle();
    expect(drafts()).toHaveLength(1);
    expect(toastError).toHaveBeenCalledOnce();
    expect(toastError.mock.calls[0][0]).toContain("Bia");
    expect(toastError.mock.calls[0][1]).toMatchObject({ duration: Infinity });
    expect(toastError.mock.calls[0][1].description).toContain("Servidor fora do ar");
  });

  it("sem internet avisa em português", async () => {
    metaReply = async () => Promise.reject(new TypeError("Failed to fetch"));
    const { field, unmount } = await open();
    fireEvent.change(field, { target: { value: "Bia" } });
    unmount();
    await settle();
    expect(toastError.mock.calls[0][1].description).toContain("Não foi possível falar com o servidor.");
  });

  it("outra janela salvou antes: avisa e não grava por cima", async () => {
    draftReply = async () => json({ message: "x" }, 409);
    const { field, unmount } = await open();
    fireEvent.change(field, { target: { value: "Bia" } });
    unmount();
    await settle();
    expect(drafts()).toHaveLength(1);
    expect(toastError.mock.calls[0][1].description).toContain("outra janela");
  });

  it("sair com um salvamento no ar espera ele e manda só o que faltou, com a versão nova", async () => {
    let release = (_r: Response) => {};
    draftReply = () => new Promise((resolve) => (release = resolve));
    const { field, unmount } = await open();
    fireEvent.change(field, { target: { value: "Bia" } });
    await waitFor(() => expect(drafts()).toHaveLength(1), { timeout: 3000 });
    fireEvent.change(field, { target: { value: "Bia Lima" } });
    unmount();
    await settle();
    expect(drafts()).toHaveLength(1);
    draftReply = null;
    server.draftVersion = 4;
    release(json({ id: "a1", ...server }));
    await settle();
    expect(drafts()).toHaveLength(2);
    expect(drafts()[1].body).toMatchObject({ expectedDraftVersion: 4, config: { name: "Bia Lima" } });
    expect(toastError).not.toHaveBeenCalled();
  });

  it("salvamento no ar que falha depois de sair avisa, sem repetir", async () => {
    let release = (_r: Response) => {};
    draftReply = () => new Promise((resolve) => (release = resolve));
    const { field, unmount } = await open();
    fireEvent.change(field, { target: { value: "Bia" } });
    await waitFor(() => expect(drafts()).toHaveLength(1), { timeout: 3000 });
    unmount();
    release(json({ message: "caiu" }, 500));
    await settle();
    expect(drafts()).toHaveLength(1);
    expect(toastError).toHaveBeenCalledOnce();
  });

  it("reabrir com o salvamento da saída no ar espera e mostra o que foi gravado", async () => {
    let release = (_r: Response) => {};
    metaReply = () => new Promise((resolve) => (release = resolve));
    const { field, unmount, client } = await open();
    fireEvent.change(field, { target: { value: "Bia" } });
    unmount();
    const again = open(client);
    await settle();
    expect(screen.queryByLabelText("Nome do agente")).toBeNull();
    server.name = "Bia";
    release(json({ id: "a1", ...server }));
    expect((await again).field.value).toBe("Bia");
  });

  it("na interface clássica, sair continua sem gravar", async () => {
    document.documentElement.classList.remove("ui-d4");
    const { field, unmount } = await open();
    fireEvent.change(field, { target: { value: "Bia" } });
    unmount();
    await settle();
    expect(puts()).toHaveLength(0);
    expect(toastError).not.toHaveBeenCalled();
  });
});
