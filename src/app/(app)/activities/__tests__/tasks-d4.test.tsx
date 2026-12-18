/** @vitest-environment jsdom */
/**
 * Tarefas na nova interface (D4): Lista em blocos (Atrasadas, Manhã, Tarde,
 * Amanhã), concluir na linha, chips de tipo, Filtros, troca de visão salva e
 * o Mês em tabela.
 */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Activity } from "@/lib/activities-data";

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));

import { TasksD4, bucketOf } from "../tasks-d4";
import { activityToTask } from "@/features/directory-v2/activity-adapter";

// Sexta-feira, 18/12/2026, 13:00 (hora local).
const NOW = new Date(2026, 11, 18, 13, 0, 0);

function act0(p: Partial<Activity> & Pick<Activity, "id" | "title" | "start">): Activity {
  return { kind: "tarefa", status: "pendente", durationMin: 30, ...p } as Activity;
}

const ACTS: Activity[] = [
  act0({ id: "a1", title: "Proposta atrasada", start: "2026-12-17T18:00", dealId: "d1", dealTitle: "Negócio X" }),
  act0({ id: "a2", title: "Ligar cedo", kind: "ligacao", start: "2026-12-18T09:30", status: "concluida" }),
  act0({ id: "a3", title: "Ligar à tarde", kind: "ligacao", start: "2026-12-18T16:00", assigneeLabel: "Ana Lima", assigneeType: "user" }),
  act0({ id: "a4", title: "Reunião amanhã", kind: "reuniao", start: "2026-12-19T10:00" }),
  act0({ id: "a5", title: "Daqui a uma semana", start: "2026-12-25T10:00" }),
];

function setup(over: Partial<Parameters<typeof TasksD4>[0]> = {}) {
  const props = {
    activities: ACTS,
    loading: false,
    error: null,
    scope: "all" as const,
    onScopeChange: vi.fn(),
    onOpen: vi.fn(),
    onCreate: vi.fn(),
    onCreateAt: vi.fn(),
    onReschedule: vi.fn(),
    onToggleDone: vi.fn(),
    ...over,
  };
  render(<TasksD4 {...props} />);
  return props;
}

function section(name: string) {
  return screen.getByRole("heading", { level: 2, name }).closest("section") as HTMLElement;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Tarefas D4", () => {
  it("separa a Lista em Atrasadas, Manhã, Tarde e Amanhã (outros dias ficam fora)", () => {
    setup();
    expect(within(section("Atrasadas")).getByText("Proposta atrasada")).toBeTruthy();
    expect(within(section("Manhã")).getByText("Ligar cedo")).toBeTruthy();
    expect(within(section("Tarde")).getByText("Ligar à tarde")).toBeTruthy();
    expect(within(section("Amanhã")).getByText("Reunião amanhã")).toBeTruthy();
    expect(screen.queryByText("Daqui a uma semana")).toBeNull();
    expect(bucketOf(activityToTask(ACTS[4]), NOW)).toBeNull();
  });

  it("mostra o resumo do dia e o progresso", () => {
    setup();
    expect(screen.getByText(/18 de dezembro de 2026 · 1 pendente hoje/)).toBeTruthy();
    expect(screen.getByRole("img", { name: "1 de 2 concluídas hoje" })).toBeTruthy();
  });

  it("conclui e reabre pela caixa da linha", () => {
    const p = setup();
    fireEvent.click(screen.getByRole("checkbox", { name: "Concluída: Ligar à tarde" }));
    expect(p.onToggleDone).toHaveBeenCalledWith(expect.objectContaining({ id: "a3" }), true);
    const done = screen.getByRole("checkbox", { name: "Concluída: Ligar cedo" });
    expect(done.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(done);
    expect(p.onToggleDone).toHaveBeenCalledWith(expect.objectContaining({ id: "a2" }), false);
  });

  it("não grava de novo enquanto a linha está salvando e mantém o foco", () => {
    const p = setup({ pendingId: "a3" });
    const cb = screen.getByRole("checkbox", { name: "Concluída: Ligar à tarde" });
    cb.focus();
    fireEvent.click(cb);
    expect(p.onToggleDone).not.toHaveBeenCalled();
    expect(cb.getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(cb);
  });

  it("abre o detalhe pelo título, mostra Atrasada e o negócio", () => {
    const p = setup();
    fireEvent.click(screen.getByRole("button", { name: "Proposta atrasada" }));
    expect(p.onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: "a1" }));
    const late = section("Atrasadas");
    expect(within(late).getByText("Atrasada")).toBeTruthy();
    expect(within(late).getByRole("link", { name: "Negócio X" }).getAttribute("href")).toBe("/pipeline/d1");
  });

  it("filtra por tipo; sem resultados oferece Limpar filtro", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Ligações" }));
    expect(screen.getByRole("button", { name: "Ligações" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByText("Reunião amanhã")).toBeNull();
    // Com um tipo escolhido, Atrasadas vazia some.
    expect(screen.queryByRole("heading", { name: "Atrasadas" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Eventos" }));
    expect(screen.getByText("Nenhuma tarefa em “Eventos”")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtro" }));
    expect(screen.getByRole("button", { name: "Todas" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("sem atrasadas mostra Tudo em dia", () => {
    setup({ activities: ACTS.filter((a) => a.id !== "a1") });
    expect(within(section("Atrasadas")).getByText("Tudo em dia. Bom trabalho!")).toBeTruthy();
  });

  it("Filtros: busca, contador, escopo e Esc devolve o foco", () => {
    const p = setup();
    const btn = screen.getByRole("button", { name: /^Filtros/ });
    act(() => {
      fireEvent.click(btn);
    });
    const dlg = screen.getByRole("dialog", { name: "Filtros das tarefas" });
    fireEvent.change(within(dlg).getByRole("searchbox", { name: "Buscar tarefas" }), { target: { value: "tarde" } });
    expect(screen.queryByText("Ligar cedo")).toBeNull();
    expect(screen.getByText("Ligar à tarde")).toBeTruthy();
    expect(within(btn).getByLabelText("1 filtro ativo")).toBeTruthy();
    fireEvent.click(within(dlg).getByRole("button", { name: "Minhas" }));
    expect(p.onScopeChange).toHaveBeenCalledWith("mine");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Filtros das tarefas" })).toBeNull();
    expect(document.activeElement).toBe(btn);
  });

  it("salva a visão escolhida e mostra o período com atrasadas", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Semana" }));
    expect(window.localStorage.getItem("crm-d4-tarefas-vista")).toBe("semana");
    expect(screen.getByRole("heading", { level: 2, name: /13 – 19 de dezembro de 2026/i })).toBeTruthy();
    expect(screen.getByText("1 atrasada")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Próxima semana" }));
    expect(screen.getByRole("heading", { level: 2, name: /20 – 26 de dezembro de 2026/i })).toBeTruthy();
  });

  it("Mês: dia abre a visão Dia, evento abre o detalhe e o vazio da célula cria às 9h", () => {
    window.localStorage.setItem("crm-d4-tarefas-vista", "mes");
    const p = setup();
    const table = screen.getByRole("table");
    expect(within(table).getByText("Dezembro de 2026")).toBeTruthy();
    fireEvent.click(within(table).getByRole("button", { name: /Ligação: Ligar à tarde, 16:00/ }));
    expect(p.onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: "a3" }));
    const cell = within(table)
      .getByRole("button", { name: /^Quinta-feira, 24 de dezembro: sem tarefas\. Abrir dia$/i })
      .closest("td") as HTMLElement;
    fireEvent.click(cell);
    const created = vi.mocked(p.onCreateAt).mock.calls[0][0] as Date;
    expect([created.getDate(), created.getHours()]).toEqual([24, 9]);
    fireEvent.click(within(table).getByRole("button", { name: /^Quinta-feira, 17 de dezembro: 1 tarefa, 1 atrasada\. Abrir dia$/i }));
    expect(screen.getByRole("button", { name: "Dia" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("mostra erro e carregando", () => {
    setup({ error: "Falhou" });
    expect(screen.getByText("Não foi possível carregar as tarefas")).toBeTruthy();
    cleanup();
    setup({ loading: true });
    expect(screen.getByText("Carregando tarefas…")).toBeTruthy();
  });
});
