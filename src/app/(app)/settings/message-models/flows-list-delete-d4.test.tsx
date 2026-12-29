/** @vitest-environment jsdom */
/** Flows (nova interface): só rascunho pode ser excluído. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import { FlowsListD4 } from "./flows-list-d4";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia;

beforeEach(() => {
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
  const f = (id: string, name: string, status: string) => ({ id, shortId: null, name, status, metaFlowId: null, hiddenAt: null, updatedAt: "2026-01-01T10:00:00Z" });
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify([f("f1", "Cadastro", "PUBLISHED"), f("f2", "Pesquisa", "DRAFT")]), { status: 200 }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
async function item(name: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FlowsListD4 />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: `Mais ações de ${name}` }));
  return screen.getByRole("menuitem", { name: /Excluir/ });
}

it("publicado: Excluir desligado, com o motivo", async () => {
  const el = await item("Cadastro");
  expect(el.getAttribute("aria-disabled") === "true" || (el as HTMLButtonElement).disabled).toBe(true);
  expect(el.textContent).toContain("Só rascunho pode ser excluído");
  expect(document.body.innerHTML).toContain("Só dá para excluir flow em rascunho.");
  fireEvent.click(el);
  await new Promise((r) => setTimeout(r, 40));
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

it("rascunho: Excluir ligado e abre a confirmação", async () => {
  const el = await item("Pesquisa");
  expect(el.getAttribute("aria-disabled")).not.toBe("true");
  fireEvent.click(el);
  expect(await screen.findByRole("alertdialog")).toBeTruthy();
});
