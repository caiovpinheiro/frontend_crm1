/** @vitest-environment jsdom */
/**
 * Seletor de período ligado nas telas: cada atalho novo gera exatamente o mesmo
 * valor que o atalho equivalente da tela antiga, com o relógio parado na virada
 * do dia (23:30 e 00:30) em São Paulo e em UTC.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));

import { PeriodPresetPanel, defaultSystemUsagePeriod, type SystemUsagePeriodValue } from "@/components/crm/period-calendar-button";
import { PipelinePeriodCalendar } from "@/components/pipeline/kanban-filters/pipeline-period-calendar";
import type { DashboardFiltersState } from "@/features/dashboard-v2/api";
import { DashboardPeriodD4 } from "@/features/dashboard-v2/components/dashboard-period-d4";
import { DashboardPeriodPanel } from "@/features/dashboard-v2/components/dashboard-period-panel";
import { DEFAULT_DASHBOARD_FILTERS, periodToRangeISO } from "@/features/dashboard-v2/use-dashboard-filters";
import { InboxPeriodCalendar } from "@/features/inbox-v2/extras/inbox-period-calendar";
import ReportsClientPage from "@/features/legacy-v1/reports";
import { CallHistoryFilters } from "@/features/softphone/components/call-history-filters";
import { SystemUsagePeriodD4 } from "@/features/system-usage/system-usage-period-d4";

import { presetRange, todayIso, type D4PeriodPresetKey } from "./d4-period-presets";

const root = document.documentElement;
const originalTz = process.env.TZ;
const setD4 = (on: boolean) => act(() => { root.classList.toggle("ui-d4", on); });

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  process.env.TZ = originalTz;
  root.classList.remove("ui-d4");
});

/** Hora local `h:m` do dia 1º (mês e ano viram) e de um dia comum, no fuso dado. */
const CASES = ["America/Sao_Paulo", "UTC"].flatMap((tz) =>
  [
    [2027, 0, 1, 0, 30],
    [2026, 11, 31, 23, 30],
    [2026, 11, 19, 23, 30],
    [2026, 11, 19, 0, 30],
    [2028, 2, 1, 0, 30],
  ].map(([y, m, d, h, min]) => ({ tz, at: [y, m, d, h, min] as const, name: `${tz} ${d}/${m + 1}/${y} ${h}:${min}` })),
);

function freeze({ tz, at }: (typeof CASES)[number]) {
  process.env.TZ = tz;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(...at));
  expect(new Date().getTimezoneOffset()).toBe(tz === "UTC" ? 0 : 180);
}

/** Abre o painel (antigo ou novo), clica no atalho e devolve a última chamada. */
function pick<T>(ui: (onChange: (v: T) => void) => React.ReactElement, d4: boolean, trigger: RegExp | null, option: string, role = "button"): T {
  setD4(d4);
  const calls: T[] = [];
  render(ui((v) => calls.push(v)));
  if (trigger) fireEvent.click(screen.getByRole("button", { name: trigger }));
  fireEvent.click(screen.getByRole(role, { name: option }));
  cleanup();
  expect(calls).toHaveLength(1);
  return calls[0];
}

const DAYS: [string, string][] = [["7 dias", "Últimos 7 dias"], ["30 dias", "Últimos 30 dias"], ["90 dias", "Últimos 90 dias"]];
const endOfDay = (d: Date) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };

describe.each(CASES)("atalho antigo = atalho novo · $name", (c) => {
  it.each(DAYS)("Funil, Inbox e Logs: %s", (old, next) => {
    freeze(c);
    const pipe = (on: (v: unknown) => void) => <PipelinePeriodCalendar filters={{} as never} onPatch={on} />;
    expect(pick(pipe, true, /^Período/, next, "radio")).toEqual(pick(pipe, false, /período/, old));
    const inbox = (on: (v: unknown) => void) => <InboxPeriodCalendar filters={{ tab: "todos" } as never} onChange={on} />;
    expect(pick(inbox, true, /^Período/, next, "radio")).toEqual(pick(inbox, false, /período/, old));

    const other: SystemUsagePeriodValue = { preset: "custom", range: { from: new Date(2026, 4, 1), to: new Date(2026, 4, 2) } };
    const a = pick<SystemUsagePeriodValue>((on) => <PeriodPresetPanel value={other} onChange={on} />, false, null, old);
    const b = pick<SystemUsagePeriodValue>((on) => <SystemUsagePeriodD4 value={other} onChange={on} />, true, /^Período/, next, "radio");
    expect(b).toEqual(a);
    // O que vai para o servidor (dateFrom/dateTo em ISO).
    expect([b.range.from!.toISOString(), endOfDay(b.range.to!).toISOString()]).toEqual([a.range.from!.toISOString(), endOfDay(a.range.to!).toISOString()]);
  });

  it.each(["Hoje", "Ontem", "Últimos 7 dias", "Últimos 30 dias", "Este mês", "Mês passado"])("Ligações (mesmo seletor antigo de Tabulações): %s", (label) => {
    freeze(c);
    const ui = (on: (v: unknown) => void) => <CallHistoryFilters filters={{ page: 3, direction: "INBOUND" } as never} onChange={on} />;
    expect(pick(ui, true, /^Período/, label, "radio")).toEqual(pick(ui, false, /^Período/, label));
  });

  it.each(["Hoje", "Últimos 7 dias", "Últimos 30 dias", "Mês atual"])("Dashboard guarda a chave: %s", (old) => {
    freeze(c);
    const filters = { ...DEFAULT_DASHBOARD_FILTERS, period: "custom", startDate: "2026-05-01", endDate: "2026-05-02" } as DashboardFiltersState;
    const a = pick<Partial<DashboardFiltersState>>((on) => <DashboardPeriodPanel filters={filters} onPatch={on} />, false, null, old, "option");
    const b = pick<Partial<DashboardFiltersState>>((on) => <DashboardPeriodD4 filters={filters} onPatch={on} />, true, /^Filtrar por período/, old, "radio");
    expect(b).toEqual(a);
  });

  it("Dashboard: os dias que o painel marca são os que a chave consulta", () => {
    freeze(c);
    for (const key of ["today", "yesterday", "last_7", "last_30", "this_month", "last_month"] as D4PeriodPresetKey[]) {
      const iso = periodToRangeISO({ ...DEFAULT_DASHBOARD_FILTERS, period: key as DashboardFiltersState["period"] });
      const r = presetRange(key, todayIso());
      expect({ from: todayIso(new Date(iso.from)), to: todayIso(new Date(iso.to)) }).toEqual(r);
    }
  });
});

describe("regras de cada tela", () => {
  it("Dashboard: dias escolhidos no calendário gravam custom, mesmo quando coincidem com um atalho", () => {
    const onPatch = vi.fn();
    setD4(true);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 19, 12));
    render(<DashboardPeriodD4 filters={DEFAULT_DASHBOARD_FILTERS} onPatch={onPatch} />);
    const trigger = screen.getByRole("button", { name: "Filtrar por período: Hoje" });
    expect(trigger.hasAttribute("data-on")).toBe(false);
    fireEvent.click(trigger);
    expect(screen.getAllByRole("radio").map((r) => r.textContent)).toEqual(["Hoje", "Ontem", "Últimos 7 dias", "Últimos 30 dias", "Mês atual", "Mês passado"]);
    const day = (iso: string) => document.querySelector<HTMLElement>(`[data-iso="${iso}"]`)!;
    fireEvent.click(day("2026-12-13"));
    expect(onPatch).not.toHaveBeenCalled();
    fireEvent.click(day("2026-12-19"));
    expect(onPatch.mock.calls).toEqual([[{ period: "custom", startDate: "2026-12-13", endDate: "2026-12-19" }]]);
    cleanup();
    render(<DashboardPeriodD4 filters={{ ...DEFAULT_DASHBOARD_FILTERS, period: "custom", startDate: "2026-12-13", endDate: "2026-12-19" }} onPatch={onPatch} />);
    cleanup();
    render(<DashboardPeriodD4 filters={{ ...DEFAULT_DASHBOARD_FILTERS, period: "this_month" }} onPatch={onPatch} />);
    expect(screen.getByRole("button", { name: "Filtrar por período: Mês atual" }).textContent).toBe("Mês atual");
    cleanup();
    render(<DashboardPeriodD4 filters={{ ...DEFAULT_DASHBOARD_FILTERS, period: "custom", startDate: "2026-12-13", endDate: "2026-12-19" }} onPatch={onPatch} />);
    expect(screen.getByRole("button", { name: "Filtrar por período: 13 a 19 dez" }).getAttribute("data-on")).toBe("true");
  });

  // Produção (9d527c29, dashboard-period-d4.tsx:8-15): os seis atalhos gravam a chave, não as datas.
  it("Dashboard: Ontem e Mês passado gravam a chave num clique", () => {
    setD4(true);
    for (const [label, period] of [["Ontem", "yesterday"], ["Mês passado", "last_month"]] as const) {
      const onPatch = vi.fn();
      const { unmount } = render(<DashboardPeriodD4 filters={DEFAULT_DASHBOARD_FILTERS} onPatch={onPatch} />);
      fireEvent.click(screen.getByRole("button", { name: /^Filtrar por período/ }));
      fireEvent.click(screen.getByRole("radio", { name: label }));
      expect(onPatch.mock.calls).toEqual([[{ period, startDate: undefined, endDate: undefined }]]);
      unmount();
      render(<DashboardPeriodD4 filters={{ ...DEFAULT_DASHBOARD_FILTERS, period }} onPatch={onPatch} />);
      fireEvent.click(screen.getByRole("button", { name: `Filtrar por período: ${label}` }));
      expect(screen.getByRole("radio", { name: label }).getAttribute("aria-checked")).toBe("true");
      cleanup();
    }
  });

  it("Funil: cada data grava no seu campo; limpar tira o filtro e uma data só vale", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 19, 12));
    const onPatch = vi.fn();
    setD4(true);
    render(<PipelinePeriodCalendar filters={{ closedAt: { from: "2026-12-01", to: "2026-12-05" } } as never} onPatch={onPatch} />);
    fireEvent.click(screen.getByRole("button", { name: "Período: Fechamento: 1 a 5 dez" }));
    const from = screen.getByLabelText("De");
    fireEvent.change(from, { target: { value: "02122026" } });
    fireEvent.keyDown(from, { key: "Enter" });
    expect(onPatch).toHaveBeenLastCalledWith({ createdAt: { from: "2026-12-02", to: null } });
    fireEvent.click(screen.getByRole("button", { name: /^Fechamento/ }));
    fireEvent.click(screen.getByRole("button", { name: "Limpar período" }));
    expect(onPatch).toHaveBeenLastCalledWith({ closedAt: undefined });
    expect(onPatch).toHaveBeenCalledTimes(2);
  });

  it("Inbox: o pedido do menu ⋯ abre o painel e fechar avisa quem abriu", () => {
    const onClosed = vi.fn();
    setD4(true);
    const ui = (n: number) => <InboxPeriodCalendar filters={{} as never} onChange={vi.fn()} openRequest={n} anchorOnly onClosed={onClosed} />;
    const { rerender } = render(ui(0));
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(ui(1));
    expect(screen.getByRole("dialog", { name: "Período" })).toBeTruthy();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onClosed).toHaveBeenCalledTimes(1);
    rerender(ui(2));
    expect(screen.getByRole("dialog", { name: "Período" })).toBeTruthy();
  });

  it("Uso do sistema: sem período não carrega, então apagar a data devolve a anterior", () => {
    const onChange = vi.fn();
    setD4(true);
    render(<SystemUsagePeriodD4 required value={defaultSystemUsagePeriod()} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Período: Últimos 30 dias" }));
    expect((screen.getByRole("button", { name: "Voltar ao padrão" }) as HTMLButtonElement).disabled).toBe(true);
    const from = screen.getByLabelText("De") as HTMLInputElement;
    const before = from.value;
    fireEvent.change(from, { target: { value: "" } });
    fireEvent.blur(from);
    expect(from.value).toBe(before);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("Relatórios: endereço da chamada", () => {
  it.each([["America/Sao_Paulo", 23], ["America/Sao_Paulo", 0], ["UTC", 23], ["UTC", 0]] as const)("%s às %s:30", async (tz, h) => {
    process.env.TZ = tz;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 19, h, 30));
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string) => { if (/\/api\/reports\/messaging/.test(String(u))) urls.push(String(u)); return new Response("{}", { status: 500 }); }));
    const load = async (d4: boolean) => {
      setD4(d4);
      urls.length = 0;
      render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ReportsClientPage /></QueryClientProvider>);
      await waitFor(() => expect(urls).toHaveLength(1));
      return urls[0];
    };
    const classic = await load(false);
    cleanup();
    // O valor inicial é o de sempre, inclusive a data final em UTC.
    expect(await load(true)).toBe(classic);
    fireEvent.click(screen.getByRole("button", { name: /^Período/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Últimos 7 dias" }));
    await waitFor(() => expect(urls).toHaveLength(2));
    expect(urls[1]).toContain("/api/reports/messaging?from=2026-12-13&to=2026-12-19");
    fireEvent.click(screen.getByRole("button", { name: /^Período/ }));
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao padrão" }));
    await waitFor(() => expect(screen.getByRole("button", { name: /^Período/ }).hasAttribute("data-on")).toBe(false));
  });
});
