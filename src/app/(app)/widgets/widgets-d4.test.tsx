/** @vitest-environment jsdom */
/** Widgets (Integrações) na nova interface (D4): cartões, ações de administrador, filtro e estados. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("@/components/crm/d4/d4-cmdk", () => ({ D4Cmdk: () => null }));
const mutate = vi.fn();
vi.mock("@/features/distribution/hooks", () => ({
  useDistributionSettings: () => ({ data: { enabled: true }, isLoading: false }),
  useUpdateDistributionSettings: () => ({ mutate, isPending: false, variables: undefined }),
}));

import { WidgetsD4, type WidgetsD4Props } from "./widgets-d4";
import type { WidgetDto } from "@/features/widgets/types";

const w = (over: Partial<WidgetDto>): WidgetDto => ({
  slug: "x", name: "X", description: "Desc", features: ["Um recurso"], icon: "phone", category: "Comunicação",
  availability: "available", ownerType: "INTERNAL", installed: false, status: null, installedAt: null, marketplaceStatus: "ONLINE", ...over,
} as WidgetDto);
const list = [
  w({ slug: "smart_distribution", name: "Distribuição Inteligente", installed: true, icon: "route" }),
  w({ slug: "calls_history", name: "Ligações (catálogo)", installed: true }),
  w({ slug: "agenda", name: "Agenda" }),
];
const on = { install: vi.fn(), uninstall: vi.fn(), configure: vi.fn(), filter: vi.fn(), retry: vi.fn() };
const base = (o: Partial<WidgetsD4Props> = {}): WidgetsD4Props => ({
  navRail: null, widgets: list, visible: list, counts: { all: 3, installed: 2, available: 1 }, loading: false, error: null,
  onRetry: on.retry, query: "", onQuery: vi.fn(), filter: "all", onFilter: on.filter, canManage: true, pendingSlug: null,
  configurableSlugs: new Set(["calls_history"]), onInstall: on.install, onUninstall: on.uninstall, onConfigure: on.configure, drawer: null, ...o,
});
beforeEach(() => { Object.values(on).forEach((f) => f.mockReset()); mutate.mockReset(); });
afterEach(() => cleanup());

describe("WidgetsD4", () => {
  it("cartões com o texto de Ligações da clássica e as ações certas", () => {
    render(<WidgetsD4 {...base()} />);
    expect(screen.getByRole("heading", { name: "Ligações" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Configurar Ligações" }));
    expect(on.configure).toHaveBeenCalledWith("calls_history");
    fireEvent.click(screen.getByRole("button", { name: "Remover Ligações" }));
    expect(on.uninstall).toHaveBeenCalledWith("calls_history");
    fireEvent.click(screen.getByRole("button", { name: /Instalar/ }));
    expect(on.install).toHaveBeenCalledWith("agenda");
    fireEvent.click(screen.getByRole("switch", { name: "Desligar distribuição" }));
    expect(mutate).toHaveBeenCalledWith({ enabled: false }, expect.anything());
  });
  it("quem não é administrador vê os botões desligados e o aviso", () => {
    render(<WidgetsD4 {...base({ canManage: false })} />);
    expect((screen.getByRole("button", { name: /Instalar/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByText("Apenas administradores podem gerenciar widgets.").length).toBe(3);
    expect(screen.queryByRole("switch")).toBeNull();
  });
  it("filtro em chips, vazio por busca e erro com Tentar de novo", () => {
    const { rerender } = render(<WidgetsD4 {...base({ visible: [] })} />);
    expect(screen.getByText("Nenhum widget encontrado")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Instalados/ }));
    expect(on.filter).toHaveBeenCalledWith("installed");
    rerender(<WidgetsD4 {...base({ error: "Falhou" })} />);
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(on.retry).toHaveBeenCalled();
  });
});
