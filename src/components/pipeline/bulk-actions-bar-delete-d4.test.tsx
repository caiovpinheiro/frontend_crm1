/** @vitest-environment jsdom */
/** Excluir negócios em massa: nova interface e clássica. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ d4: true, bodies: [] as unknown[] }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => true }));
vi.mock("@/hooks/use-theme-v2", () => ({ useThemeV2: () => ({ theme: "light" }) }));
vi.mock("@/features/pipeline-v2/hooks", () => ({ usePipelineLossReasons: () => ({ data: undefined, isLoading: false }) }));
vi.mock("@/features/pipeline-v2/extras/move-to-stage-menu", () => ({ MoveToStageMenu: () => null }));
vi.mock("@/components/pipeline/bulk-edit-fields-dialog", () => ({ BulkEditFieldsDialog: () => null }));
vi.mock("@/components/pipeline/bulk-operation-progress-dialog", () => ({ BulkOperationProgressDialog: () => null }));
vi.mock("@/components/pipeline/loss-reason-dialog", () => ({ LossReasonDialog: () => null }));

import { BulkActionsBar } from "./bulk-actions-bar";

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
  Object.assign(m, { d4: true, bodies: [] });
  vi.stubGlobal("fetch", async (_i: RequestInfo | URL, init?: RequestInit) => {
    if (init?.body) m.bodies.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify({ affected: 2, action: "delete" }), { status: 200, headers: { "content-type": "application/json" } });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function setup(ids: string[]) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BulkActionsBar selectedCount={ids.length} selectedIds={new Set(ids)} onClear={vi.fn()} pipelineId="p1" stages={[]} users={[]} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getAllByRole("button", { name: /Excluir/ })[0]!);
}

it("nova interface, vários: o que é apagado e o que fica", async () => {
  setup(["a", "b"]);
  const dlg = await screen.findByRole("alertdialog");
  expect(within(dlg).getByRole("heading").textContent).toBe("Excluir 2 negócios?");
  const list = within(dlg).getByRole("list").textContent;
  expect(list).toContain("O histórico dos negócios é apagado.");
  expect(list).toContain("Os produtos, as cotas, as tags e os campos preenchidos dos negócios também são apagados.");
  expect(list).not.toMatch(/notas|tarefas|contato/);
  expect(dlg.textContent).toContain("As notas e as tarefas também, mas sem negócio.");
  fireEvent.click(within(dlg).getByRole("button", { name: "Excluir 2 negócios" }));
  await waitFor(() => expect(m.bodies).toEqual([expect.objectContaining({ dealIds: ["a", "b"], action: "delete" })]));
});

it("nova interface, um selecionado: singular", async () => {
  setup(["a"]);
  const dlg = await screen.findByRole("alertdialog");
  expect(within(dlg).getByRole("heading").textContent).toBe("Excluir negócio?");
  expect(within(dlg).getByRole("button", { name: "Excluir negócio" })).toBeTruthy();
});

it("clássica: texto igual ao de antes", async () => {
  m.d4 = false;
  setup(["a", "b"]);
  expect(await screen.findByText("Tem certeza que deseja excluir 2 negócios? Esta ação não pode ser desfeita.")).toBeTruthy();
  expect(screen.queryByText(/histórico dos negócios/)).toBeNull();
});

it("Responsável em massa: pessoa com apoio, Sem responsável por último, mesma chamada", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BulkActionsBar selectedCount={2} selectedIds={new Set(["a", "b"])} onClear={vi.fn()} pipelineId="p1" stages={[]} users={[{ id: "u1", name: "Pessoa Um", systemOnline: true }]} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Responsável" }));
  const items = await screen.findAllByRole("menuitem");
  expect(items.map((i) => i.textContent)).toEqual([expect.stringContaining("Pessoa Um"), "Sem responsável"]);
  expect(items[0]!.querySelector(".d4-avatar, .d4-avc")).not.toBeNull();
  fireEvent.click(items[0]!);
  await waitFor(() => expect(m.bodies).toEqual([{ dealIds: ["a", "b"], action: "change_owner", ownerId: "u1" }]));
});
