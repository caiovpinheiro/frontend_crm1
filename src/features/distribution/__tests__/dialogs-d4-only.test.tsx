/** @vitest-environment jsdom */
/** Editar e Redistribuir: foco preso, papel de diálogo e marcas `data-d4-part` só valem com a D4 ligada. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DistributionResponsibleDto } from "../types";

const h = vi.hoisted(() => ({ d4: false }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));
vi.mock("@/features/conversations-settings/hooks/use-departments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("../hooks", () => ({
  useUpdateResponsible: () => ({ mutate: vi.fn(), isPending: false }),
  useRedistributeResponsible: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { useAnySheetOpen } from "@/components/crm/d4/d4-sheet-open";
import { EditResponsibleDialog } from "../edit-responsible-dialog";
import { RedistributeDialog } from "../redistribute-dialog";

const r = {
  userId: "u1",
  name: "Ana",
  email: "a@x.com",
  role: "MEMBER",
  participates: true,
  queueLimit: 10,
  volume: 1,
  type: null,
  paused: false,
  lastExecutionAt: null,
  status: "ONLINE",
  hasSchedule: false,
  queueCount: 2,
  eligible: true,
  blockedReasons: [],
  departments: [],
} as unknown as DistributionResponsibleDto;

const wrap = (ui: React.ReactNode) => <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>;

afterEach(() => cleanup());

describe.each([
  ["Editar responsável", () => <EditResponsibleDialog responsible={r} onClose={() => {}} />],
  ["Redistribuir", () => <RedistributeDialog source={r} candidates={[]} onClose={() => {}} />],
])("%s", (_name, ui) => {
  it("achado 17: na interface atual não há papel de diálogo, aria-modal, tabindex nem data-d4-part, e o foco não é mexido", () => {
    h.d4 = false;
    const before = document.activeElement;
    render(wrap(ui()));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.querySelector("[aria-modal]")).toBeNull();
    expect(document.querySelector("[data-d4-part]")).toBeNull();
    expect(document.querySelector("form")!.hasAttribute("tabindex")).toBe(false);
    expect(document.querySelector("[aria-labelledby]")).toBeNull();
    expect(document.activeElement).toBe(before);
  });

  it("na D4 é diálogo modal e leva o foco para dentro", () => {
    h.d4 = true;
    render(wrap(ui()));
    const dlg = screen.getByRole("dialog");
    expect(dlg.getAttribute("aria-modal")).toBe("true");
    expect(dlg.contains(document.activeElement)).toBe(true);
    expect(document.querySelector('[data-d4-part="dlg-panel"]')).not.toBeNull();
    // O papel de diálogo não vale em `form` (axe); fica no fundo que o envolve. Interruptores têm nome.
    expect(document.querySelector("form")!.hasAttribute("role")).toBe(false);
    for (const sw of screen.queryAllByRole("switch")) {
      const id = sw.getAttribute("aria-labelledby");
      expect(id && document.getElementById(id)?.textContent).toBeTruthy();
    }
  });
});

describe("Editar responsável: janela própria conta como folha aberta (avisos sobem ao topo no celular)", () => {
  const Probe = () => <i data-testid="sheet">{String(useAnySheetOpen())}</i>;
  it("na D4 marca a folha enquanto aberta; na atual não marca", () => {
    h.d4 = false;
    const a = render(wrap(<><Probe /><EditResponsibleDialog responsible={r} onClose={() => {}} /></>));
    expect(screen.getByTestId("sheet").textContent).toBe("false");
    a.unmount();
    h.d4 = true;
    const b = render(wrap(<><Probe /><EditResponsibleDialog responsible={r} onClose={() => {}} /></>));
    expect(screen.getByTestId("sheet").textContent).toBe("true");
    b.unmount();
  });
});
