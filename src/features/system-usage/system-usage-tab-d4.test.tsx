/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));

import { SystemUsageTab } from "./system-usage-tab";

const D = "2026-12-30T12:00:00.000Z";
const usuario = { userId: "u1", userName: "Agente Demo A", userEmail: "a@example.com", avatarUrl: null, activeNow: false, lastActivityAt: D, totalSeconds: 3600, sessionCount: 1, averageSessionSeconds: 3600, interactionCount: 10 };
const sessao = (id: string) => ({ id, startedAt: D, endedAt: D, durationSeconds: 3600, interactionCount: 1, isOpen: false });

const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status });
let sessoes: (cursor: string | null) => Response | Promise<Response>;
const buscas: (string | null)[] = [];

beforeEach(() => {
  buscas.length = 0;
  sessoes = (cursor) => json({ items: [sessao(cursor ?? "s1")], nextCursor: cursor ? null : "c2" });
  vi.stubGlobal("fetch", vi.fn(async (i: string) => {
    const u = new URL(String(i), "http://x");
    if (!u.pathname.endsWith("/sessions")) return json({ items: [usuario] });
    buscas.push(u.searchParams.get("cursor"));
    return sessoes(u.searchParams.get("cursor"));
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function abre() {
  const { container } = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SystemUsageTab view="tabela" range={{ from: new Date(D), to: new Date(D) }} />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByText("Agente Demo A"));
  return container;
}

it("nova: Carregar mais é o botão cinza da peça, busca a próxima página e some no fim", async () => {
  h.d4 = true;
  await abre();
  const b = await screen.findByRole("button", { name: "Carregar mais" });
  expect(b.className).toBe("d4-btn d4-btn-field mt-1 self-start");
  // O bloco não encolhe: no celular, o fim da lista não fica atrás da barra de baixo.
  expect(b.closest('[class~="flex-[1_0_auto]"]')).not.toBeNull();
  fireEvent.click(b);
  await waitFor(() => expect(screen.queryByRole("button", { name: /Carregar mais|Carregando/ })).toBeNull());
  expect(buscas).toEqual([null, "c2"]);
});

it("nova: sessões carregando em esqueleto; no erro, Tentar de novo da peça busca outra vez", async () => {
  h.d4 = true;
  let solta = (_: Response) => {};
  sessoes = () => new Promise<Response>((r) => (solta = r));
  await abre();
  expect((await screen.findByText("Carregando sessões…")).closest('[aria-busy="true"]')).not.toBeNull();
  solta(json({}, 500));
  const b = await screen.findByRole("button", { name: "Tentar de novo" });
  expect(b.className).toBe("d4-btn d4-btn-field d4-btn-touch");
  sessoes = () => json({ items: [sessao("s1")], nextCursor: null });
  fireEvent.click(b);
  await waitFor(() => expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull());
  expect(buscas).toHaveLength(2);
});

it("clássica: os botões seguem como na produção", async () => {
  h.d4 = false;
  const container = await abre();
  expect((container.firstElementChild as HTMLElement).className.split(" ").sort()).toEqual(["flex", "flex-1", "flex-col", "gap-3", "min-h-0"]);
  expect((await screen.findByRole("button", { name: "Carregar mais" })).className).toBe(
    "mt-1 self-start rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-base)] px-3 py-1 font-display text-[11.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--glass-bg-strong)] disabled:opacity-50",
  );
});
