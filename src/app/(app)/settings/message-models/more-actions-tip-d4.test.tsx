/** @vitest-environment jsdom */
/** Modelos (nova interface): o ⋯ do cabeçalho de Flows e de Modelos internos mostra a dica. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/settings/message-models",
  useSearchParams: () => new URLSearchParams(),
}));

import { FlowsListD4 } from "./flows-list-d4";
import { InternalTemplatesD4 } from "./internal-templates-d4";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia;

beforeEach(() => {
  document.documentElement.classList.add("ui-d4");
  vi.stubGlobal("fetch", async () => new Response("[]", { status: 200 }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("ui-d4");
});

it.each<[string, ReactElement]>([
  ["Mais ações de flows", <FlowsListD4 key="f" />],
  ["Mais ações de modelos internos", <InternalTemplatesD4 key="m" canCsv canRepair />],
])("%s", async (name, page) => {
  render(<QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>);
  fireEvent.focus(await screen.findByRole("button", { name }));
  expect((await screen.findByRole("tooltip")).textContent).toBe(name);
});
