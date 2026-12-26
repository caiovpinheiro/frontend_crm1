/** @vitest-environment jsdom */
/**
 * Ligações na nova interface (D4): indicadores, cartão por dia, linha (tipo, contato, status),
 * Detalhes de perdida, vazio por filtro e segmento de direção.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CallRecord } from "../api/types";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
const dial = vi.fn();
vi.mock("../hooks/use-deal-dial", () => ({ useDealDial: () => ({ dial, canDial: true, loading: false, error: null }) }));
vi.mock("../hooks/use-softphone", () => ({ useSoftphone: () => ({ status: "registered" }) }));

import { CallsListD4, CallsToolbarD4, callDuration, segmentOf, type CallsListD4Props } from "./calls-d4";

const now = new Date().toISOString();
function call(id: string, over: Partial<CallRecord> = {}): CallRecord {
  return {
    id, direction: "OUTBOUND", status: "COMPLETED", phone: "+55 11 90000-0000", durationSeconds: 125, startedAt: now, endedAt: null,
    recordUrl: null, contactId: "c" + id, dealId: null, extensionId: null, contact: { id: "c" + id, name: `Pessoa ${id}`, phone: "+55 11 90000-0000" },
    agent: { id: "u1", name: "Marina Albuquerque", avatarUrl: null }, ...over,
  };
}
const onClear = vi.fn();
function props(over: Partial<CallsListD4Props> = {}): CallsListD4Props {
  return {
    calls: [call("1"), call("2", { direction: "INBOUND", status: "MISSED", durationSeconds: null, agent: null })],
    total: 2, loading: false, error: null, onRetry: vi.fn(), stats: { answered: 1, missed: 1, avg: 125, rate: 50 },
    toolbar: null, filtering: false, onClearFilters: onClear, page: 1, lastPage: 1, perPage: 50, onPage: vi.fn(), ...over,
  };
}

beforeEach(() => {
  dial.mockReset();
  onClear.mockReset();
});
afterEach(cleanup);

describe("CallsListD4", () => {
  it("mostra indicadores, o dia e as linhas", () => {
    render(<CallsListD4 {...props()} />);
    expect(screen.getByText("50% do total")).toBeTruthy();
    expect(screen.getByText(/^Hoje, /)).toBeTruthy();
    expect(screen.getByText("2 ligações")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pessoa 1" }).getAttribute("href")).toBe("/contacts/c1");
    expect(screen.getByText("Atendente: Marina")).toBeTruthy();
    expect(screen.getByText("Sem duração")).toBeTruthy();
    // chip do status com ícone (protótipo), não bolinha
    expect(screen.getByText("Completada").closest(".d4-badge")?.querySelector("svg")).toBeTruthy();
  });

  it("Retornar liga pelo softphone e Detalhes abre o aviso de perdida", () => {
    render(<CallsListD4 {...props()} />);
    fireEvent.click(screen.getByRole("button", { name: /Retornar/ }));
    expect(dial).toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: /Detalhes/ })[1]);
    expect(screen.getByText("Ligação perdida, sem gravação")).toBeTruthy();
  });

  it("vazio por filtro oferece Limpar filtros", () => {
    render(<CallsListD4 {...props({ calls: [], total: 0, filtering: true })} />);
    fireEvent.click(screen.getByRole("button", { name: /Limpar filtros/ }));
    expect(onClear).toHaveBeenCalled();
  });
});

describe("CallsToolbarD4", () => {
  it("segmento marca o filtro de direção", () => {
    const onSegment = vi.fn();
    render(<CallsToolbarD4 search="" onSearch={vi.fn()} segment="all" onSegment={onSegment} status="" onStatus={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Todas" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Perdidas/ }));
    expect(onSegment).toHaveBeenCalledWith("missed");
  });

  it("utilitários", () => {
    expect(callDuration(368)).toBe("06:08");
    expect(segmentOf(undefined, "MISSED")).toBe("missed");
    expect(segmentOf("INBOUND")).toBe("in");
  });
});
