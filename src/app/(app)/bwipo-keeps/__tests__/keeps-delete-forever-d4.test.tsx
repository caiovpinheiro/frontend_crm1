/** @vitest-environment jsdom */
/** Keeps na lixeira: a nova interface confirma antes de apagar de vez; a clássica apaga no clique. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ d4: true, remove: vi.fn() }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { name: "Ana" } } }) }));
vi.mock("@/features/product-tour", () => ({ PageTourButton: () => null }));
vi.mock("@/features/keeps/hooks", () => {
  const note = { id: "n1", title: "Rascunho antigo", content: { type: "doc", content: [] }, plainText: "", pinned: false, favorite: false, archived: false, trashed: true, trashedAt: "2026-01-01T10:00:00Z", source: "crm", color: null, categoryId: null, importBatchId: null, position: 0, createdAt: "2026-01-01T10:00:00Z", updatedAt: "2026-01-01T10:00:00Z", attachments: [] };
  const off = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };
  return {
    useKeepNotes: (folder: string) => ({ data: { items: folder === "trash" ? [note] : [], total: 1 }, isLoading: false, isError: false }),
    useKeepCategories: () => ({ data: { items: [] }, isLoading: false }),
    useKeepMutations: () => new Proxy({ remove: { ...off, mutate: m.remove } } as Record<string, unknown>, { get: (t, k: string) => t[k] ?? off }),
  };
});

import { TooltipProvider } from "@/components/ui/tooltip";

import BwipoKeepsClientPage from "../client-page";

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
  m.d4 = true;
  m.remove.mockReset();
});
afterEach(cleanup);
function setup() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <BwipoKeepsClientPage />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getAllByRole("button", { name: /^Lixeira/ })[0]!);
}
async function ask() {
  fireEvent.click(await screen.findByRole("button", { name: "Mais ações da nota" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Excluir para sempre" }));
  return screen.findByRole("alertdialog");
}

it("nova interface: pede confirmação; Cancelar não apaga, confirmar apaga de vez", async () => {
  setup();
  let dlg = await ask();
  expect(dlg.textContent).toContain("“Rascunho antigo” é apagada, com os anexos. Não dá para desfazer.");
  fireEvent.click(within(dlg).getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(m.remove).not.toHaveBeenCalled();
  dlg = await ask();
  fireEvent.click(within(dlg).getByRole("button", { name: "Excluir nota" }));
  await waitFor(() => expect(m.remove).toHaveBeenCalledWith({ id: "n1", forever: true }));
});

it("clássica: continua apagando no clique, sem janela", async () => {
  m.d4 = false;
  setup();
  fireEvent.click((await screen.findAllByRole("button", { name: "Mover para lixeira" }))[0]!);
  expect(m.remove).toHaveBeenCalledWith({ id: "n1", forever: true });
  expect(screen.queryByRole("alertdialog")).toBeNull();
});
