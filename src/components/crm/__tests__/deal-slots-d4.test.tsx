/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render as rtlRender, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";

import { DealStageD4 } from "../deal-slots-d4";

const stages = [
  { id: "s1", name: "Novo lead", color: "#0ea5e9", position: 0 },
  { id: "s2", name: "Proposta", color: "#6366f1", position: 1 },
] as Parameters<typeof DealStageD4>[0]["stages"];

const qc = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
const render = (ui: ReactElement) => {
  const r = rtlRender(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
  return { rerender: (next: ReactElement) => r.rerender(<QueryClientProvider client={qc}>{next}</QueryClientProvider>) };
};

describe("DealStageD4 — pedido de abertura (Mover de etapa do menu do negócio)", () => {
  afterEach(() => cleanup());

  it("abre o menu de etapas a cada pedido novo, e não abre sem permissão", () => {
    const props = { stages, currentStageId: "s1", currentPipelineId: "pl-1", isPending: false, onSelect: vi.fn() };
    const { rerender } = render(<DealStageD4 {...props} openRequest={0} />);
    expect(screen.queryByRole("dialog", { name: "Mover de etapa" })).toBeNull();
    rerender(<DealStageD4 {...props} openRequest={1} />);
    expect(screen.getByRole("dialog", { name: "Mover de etapa" })).toBeTruthy();
    cleanup();
    const r2 = render(<DealStageD4 {...props} canMove={false} openRequest={0} />);
    r2.rerender(<DealStageD4 {...props} canMove={false} openRequest={1} />);
    expect(screen.queryByRole("dialog", { name: "Mover de etapa" })).toBeNull();
  });
});
