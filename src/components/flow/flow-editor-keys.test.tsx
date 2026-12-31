/** @vitest-environment jsdom */
/** Quem apaga um passo no editor: na clássica, a tecla da biblioteca, como na produção; na nova, o atalho que respeita as janelas. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const visto = vi.hoisted(() => ({ tecla: undefined as unknown, apagar: vi.fn(async () => ({ deletedNodes: [], deletedEdges: [] })), pode: true }));

vi.mock("@xyflow/react", async (original) => {
  const real = await original<typeof import("@xyflow/react")>();
  return {
    ...real,
    ReactFlow: (props: { deleteKeyCode?: unknown }) => {
      visto.tecla = props.deleteKeyCode;
      return <div data-testid="desenho" />;
    },
    useReactFlow: () => ({
      ...real.useReactFlow(),
      getNodes: () => [{ id: "a", selected: true }, { id: "b" }],
      getEdges: () => [{ id: "a-b", selected: true }, { id: "b-c" }],
      deleteElements: visto.apagar,
    }),
  };
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/automations/au-3001",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "u1", role: "ADMIN" } }, status: "authenticated" }) }));
vi.mock("@/features/automations-v2/permissions", async (original) => ({
  ...(await original<object>()),
  automationActions: () => ({ create: visto.pode, edit: visto.pode, toggle: visto.pode, remove: visto.pode }),
}));

import { TooltipProvider } from "@/components/ui/tooltip";
import { findMockResponse } from "@/lib/preview-mocks";

import { FlowEditor } from "./flow-editor";

beforeEach(() => {
  vi.clearAllMocks();
  visto.tecla = undefined;
  visto.pode = true;
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("fetch", vi.fn(async (url: string) => findMockResponse(new URL(String(url), "http://x")) ?? new Response("{}", { status: 200 })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("ui-d4");
});

async function abre(d4: boolean) {
  document.documentElement.classList.toggle("ui-d4", d4);
  const r = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TooltipProvider>
        <FlowEditor automationId="au-3001" />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(r.getByTestId("desenho")).toBeTruthy());
  fireEvent.keyDown(document.body, { key: "Delete" });
}

it("clássica: a biblioteca apaga com Backspace e Delete, e o app não apaga por conta própria", async () => {
  await abre(false);
  expect(visto.tecla).toEqual(["Backspace", "Delete"]);
  expect(visto.apagar).not.toHaveBeenCalled();
});

it("nova: a tecla da biblioteca fica desligada e o app apaga o passo e a ligação selecionados", async () => {
  await abre(true);
  expect(visto.tecla).toBeNull();
  expect(visto.apagar).toHaveBeenCalledExactlyOnceWith({ nodes: [{ id: "a", selected: true }], edges: [{ id: "a-b", selected: true }] });
});

it("nova, sem permissão de editar: nada apaga", async () => {
  visto.pode = false;
  await abre(true);
  expect(visto.tecla).toBeNull();
  expect(visto.apagar).not.toHaveBeenCalled();
});
