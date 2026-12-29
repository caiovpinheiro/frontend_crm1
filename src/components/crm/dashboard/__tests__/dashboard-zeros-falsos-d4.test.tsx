/** @vitest-environment jsdom */
/** Falha no servidor não vira "0" nem "Sem uso hoje" na nova interface; a clássica segue como era. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "unauthenticated", data: null }) }));

import { PainelDealWidget } from "@/components/crm/dashboard/painel-deals";
import { SystemUsageCard } from "@/components/crm/dashboard/system-usage-card";
import type { PainelDealsResult } from "@/features/dashboard-v2/painel-api";

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  ui.d4 = true;
});

function wonText(kpis: unknown) {
  const data = {
    kpis,
    funnel: {
      ok: true,
      data: {
        definition: "cohort",
        tooltip: "",
        stages: [{ id: "s1", name: "Novo", color: "#3b82f6", count: 1, value: 10, passThrough: null, entered: 1, lost: 0, todayDelta: 0, byUser: [] }],
        empty: false,
        novos: { count: 0, value: 0 },
      },
    },
  } as unknown as PainelDealsResult;
  render(<PainelDealWidget id="funnel" data={data} search="" onRetry={() => {}} />);
  return screen.getByText("Ganhos").closest("a")!.textContent ?? "";
}

describe("Funil: coluna Ganhos", () => {
  it("D4: indicadores com falha → —, nunca 0", () => {
    const text = wonText({ ok: false, error: "x" });
    expect(text).toContain("—");
    expect(text).not.toContain("0");
  });
  it("D4: o servidor respondeu 0 → 0", () => {
    const text = wonText({ ok: true, data: { negociosGanhos: { value: 0 }, receitaGanha: { value: 0 } } });
    expect(text).toContain("0");
    expect(text).not.toContain("—");
  });
  it("clássica: continua com 0", () => {
    ui.d4 = false;
    const text = wonText({ ok: false, error: "x" });
    expect(text).toContain("0");
    expect(text).not.toContain("—");
  });
});

describe("Uso do sistema hoje", () => {
  it("D4: falhou → erro com Tentar de novo, sem afirmar que não houve uso", () => {
    const retry = vi.fn();
    render(<SystemUsageCard rows={[]} failed onRetry={retry} />);
    expect(screen.queryByText(/Sem uso hoje/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Tentar de novo/ }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
  it("D4: respondeu vazio → Sem uso hoje", () => {
    render(<SystemUsageCard rows={[]} onRetry={() => {}} />);
    expect(screen.getByText(/Sem uso hoje/)).toBeTruthy();
  });
  it("clássica: na falha continua Sem uso hoje", () => {
    ui.d4 = false;
    render(<SystemUsageCard rows={[]} failed onRetry={() => {}} />);
    expect(screen.getByText(/Sem uso hoje/)).toBeTruthy();
  });
});
