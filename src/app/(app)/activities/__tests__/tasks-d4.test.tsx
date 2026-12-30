/** @vitest-environment jsdom */
/**
 * Tarefas na nova interface (D4): Lista em blocos (Atrasadas, Manhã, Tarde,
 * Amanhã), concluir na linha, chips de tipo, Filtros, troca de visão salva,
 * o Mês em tabela, a grade de Dia/Semana, a Agenda do dia e a janelinha do evento.
 */
import { act, cleanup, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Activity } from "@/lib/activities-data";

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
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));

import { TasksD4, bucketOf } from "../tasks-d4";
import { lanes } from "../tasks-d4-cal";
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
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); this.dispatchEvent(new Event("close")); };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Tarefas D4", () => {
  it("Lista: selo do tipo cinza e o quadrado com o ícone ao lado do responsável", () => {
    setup();
    const badge = within(section("Tarde")).getByText("Ligação");
    expect(badge.closest("[data-tc]")).toBeNull();
    expect(badge.closest("li")!.querySelector(".d4-tk-end .d4-tk-tile svg")).not.toBeNull();
  });

  it("Lista: a tarefa de amanhã diz 'amanhã 10:00'; a de hoje, só a hora", () => {
    setup();
    expect(within(section("Amanhã")).getByText("amanhã 10:00")).toBeTruthy();
    expect(within(section("Tarde")).getByText("16:00")).toBeTruthy();
  });

  it("Dia: na agenda o selo leva a cor do tipo e o ícone não se repete na ponta da linha", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Dia" }));
    const badge = within(section("Agenda do dia")).getAllByText("Ligação")[0]!;
    expect(badge.getAttribute("data-tc")).toBe("ligacao");
    expect(badge.closest("li")!.querySelector(".d4-tk-tile")).toBeNull();
  });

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
    expect(screen.getByRole("heading", { level: 1, name: "Tarefas" }).title).toMatch(/18 de dezembro de 2026/);
    expect([...document.querySelectorAll(".d4-psum-i")].map((i) => i.textContent?.replace(/^, /, ""))).toEqual(["1 pendente hoje", "1 de 2 concluídas"]);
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

  it("o título abre a janelinha; Detalhes abre o diálogo completo", () => {
    const p = setup();
    const title = screen.getByRole("button", { name: "Proposta atrasada" });
    fireEvent.click(title);
    const pop = screen.getByRole("dialog", { name: "Proposta atrasada" });
    expect(pop.querySelector(".d4-tk-pop-k")?.textContent).toBe("Tarefa · Atrasada");
    expect(within(pop).getByText(/Quinta-feira, 17 de dezembro de 2026 · 18:00–18:30 \(30 min\)/)).toBeTruthy();
    expect(within(pop).getByRole("link", { name: /Abrir negócio/ }).getAttribute("href")).toBe("/pipeline/d1");
    expect(p.onOpen).not.toHaveBeenCalled();
    fireEvent.click(within(pop).getByRole("button", { name: /Detalhes/ }));
    expect(p.onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: "a1" }));
    expect(screen.queryByRole("dialog", { name: "Proposta atrasada" })).toBeNull();
  });

  it("janelinha: Concluir grava e devolve o foco; Esc fecha", () => {
    const p = setup();
    const title = screen.getByRole("button", { name: "Ligar à tarde" });
    fireEvent.click(title);
    let pop = screen.getByRole("dialog", { name: "Ligar à tarde" });
    const concluir = within(pop).getByRole("button", { name: /Concluir/ });
    expect(document.activeElement).toBe(concluir);
    // Sem negócio, sem "Abrir negócio".
    expect(within(pop).queryByRole("link", { name: /Abrir negócio/ })).toBeNull();
    fireEvent.click(concluir);
    expect(p.onToggleDone).toHaveBeenCalledWith(expect.objectContaining({ id: "a3" }), true);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(title);
    fireEvent.click(screen.getByRole("button", { name: "Ligar cedo" }));
    pop = screen.getByRole("dialog", { name: "Ligar cedo" });
    fireEvent.click(within(pop).getByRole("button", { name: /Reabrir/ }));
    expect(p.onToggleDone).toHaveBeenCalledWith(expect.objectContaining({ id: "a2" }), false);
    fireEvent.click(screen.getByRole("button", { name: "Reunião amanhã" }));
    expect(screen.getByRole("dialog", { name: "Reunião amanhã" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Reunião amanhã" }));
  });

  it("mostra Atrasada e o negócio na linha", () => {
    setup();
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

  it("Filtros: busca, contador, escopo e Esc devolve o foco", async () => {
    const p = setup();
    const btn = screen.getByRole("button", { name: /^Filtros/ });
    act(() => {
      fireEvent.click(btn);
    });
    // A janela só abre (showModal) no quadro seguinte.
    await act(async () => { await new Promise((r) => setTimeout(r, 40)); });
    const dlg = screen.getByRole("dialog", { name: "Filtros das tarefas" });
    // No computador a busca fica no cabeçalho e continua filtrando junto.
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar tarefas", hidden: true }), { target: { value: "tarde" } });
    expect(screen.queryByText("Ligar cedo")).toBeNull();
    expect(screen.getByText("Ligar à tarde")).toBeTruthy();
    // O contador é só dos filtros da janela: a busca está à vista, ao lado.
    expect(within(btn).queryByLabelText(/filtro/)).toBeNull();
    fireEvent.click(within(dlg).getByRole("button", { name: "Minhas" }));
    expect(p.onScopeChange).toHaveBeenCalledWith("mine");
    // O período abre por cima: o Esc fecha só ele, os filtros continuam.
    fireEvent.click(within(dlg).getByRole("button", { name: "Período" }));
    expect(screen.getByRole("dialog", { name: "Período" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Período" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Filtros das tarefas" })).toBeTruthy();
    // Com nada por cima, o Esc nativo do <dialog> fecha os filtros.
    // (a janela só aceita fechar depois do primeiro toque nela)
    fireEvent.pointerDown(dlg);
    act(() => (dlg as HTMLDialogElement).close());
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
    expect(screen.getByRole("dialog", { name: "Ligar à tarde" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    const cell = within(table)
      .getByRole("button", { name: /^Quinta-feira, 24 de dezembro: sem tarefas\. Abrir dia$/i })
      .closest("td") as HTMLElement;
    fireEvent.click(cell);
    const created = vi.mocked(p.onCreateAt).mock.calls[0][0] as Date;
    expect([created.getDate(), created.getHours()]).toEqual([24, 9]);
    fireEvent.click(within(table).getByRole("button", { name: /^Quinta-feira, 17 de dezembro: 1 tarefa, 1 atrasada\. Abrir dia$/i }));
    expect(screen.getByRole("button", { name: "Dia" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("Dia: grade com rótulos completos e a Agenda do dia", () => {
    window.localStorage.setItem("crm-d4-tarefas-vista", "dia");
    setup();
    expect(screen.getByRole("heading", { level: 2, name: "Sexta-feira, 18 de dezembro de 2026" })).toBeTruthy();
    const grid = screen.getByRole("region", { name: "Horários de sexta-feira, 18 de dezembro" });
    const ev = within(grid).getByRole("button", { name: "Ligação: Ligar à tarde, 16:00 até 16:30, Ana Lima" });
    expect(ev.getAttribute("aria-haspopup")).toBe("dialog");
    expect(within(grid).getByRole("button", { name: /^Ligação: Ligar cedo, 09:30 até 10:00, Sem responsável, concluída$/ })).toBeTruthy();
    const side = screen.getByRole("heading", { level: 2, name: "Agenda do dia" }).closest("section") as HTMLElement;
    expect(within(side).getByText("1")).toBeTruthy();
    expect(within(side).getByRole("checkbox", { name: "Concluída: Ligar à tarde" })).toBeTruthy();
    fireEvent.click(ev);
    expect(screen.getByRole("dialog", { name: "Ligar à tarde" })).toBeTruthy();
  });

  it("Dia sem tarefas mostra Nada agendado", () => {
    window.localStorage.setItem("crm-d4-tarefas-vista", "dia");
    setup({ activities: [] });
    expect(screen.getByText("Nada agendado")).toBeTruthy();
    expect(screen.getByText("Nenhuma tarefa neste dia.")).toBeTruthy();
  });

  it("Semana: cabeçalho do dia abre o Dia e o vazio da coluna cria na meia hora", () => {
    window.localStorage.setItem("crm-d4-tarefas-vista", "semana");
    const p = setup();
    const grid = screen.getByRole("region", { name: "Horários de toda a semana" });
    expect(within(grid).getByRole("button", { name: /^Tarefa: Proposta atrasada, 18:00 até 18:30, Sem responsável, atrasada$/ })).toBeTruthy();
    const col = screen.getByRole("list", { name: "Sábado, 19 de dezembro" });
    // jsdom: coluna começa em 0; 7h é o topo da grade (52px por hora).
    fireEvent.click(col, { clientY: 3 * 52 + 40 });
    const created = vi.mocked(p.onCreateAt).mock.calls[0][0] as Date;
    expect([created.getDate(), created.getHours(), created.getMinutes()]).toEqual([19, 10, 30]);
    fireEvent.click(screen.getByRole("button", { name: "Quinta-feira, 17 de dezembro: 1 tarefa. Abrir dia" }));
    expect(screen.getByRole("button", { name: "Dia" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("heading", { level: 2, name: "Quinta-feira, 17 de dezembro de 2026" })).toBeTruthy();
  });

  it("Semana: arrastar remarca em passos de 15 minutos", () => {
    window.localStorage.setItem("crm-d4-tarefas-vista", "semana");
    const p = setup();
    const ev = screen.getByRole("button", { name: /^Ligação: Ligar à tarde/ });
    const dataTransfer = { setData: vi.fn(), effectAllowed: "" };
    // jsdom não tem DragEvent com clientY: o evento recebe a posição à mão.
    const drag = (name: "dragStart" | "dragOver" | "drop", el: HTMLElement, clientY: number) => {
      const e = createEvent[name](el, { dataTransfer });
      Object.defineProperty(e, "clientY", { value: clientY });
      fireEvent(el, e);
    };
    drag("dragStart", ev, 0);
    const col = screen.getByRole("list", { name: "Sábado, 19 de dezembro" });
    drag("dragOver", col, 5 * 52 + 15);
    drag("drop", col, 5 * 52 + 15);
    expect(p.onReschedule).toHaveBeenCalledTimes(1);
    const [a, next] = vi.mocked(p.onReschedule).mock.calls[0] as [Activity, Date];
    expect(a.id).toBe("a3");
    expect([next.getDate(), next.getHours(), next.getMinutes()]).toEqual([19, 12, 15]);
  });

  it("lanes: compromissos sobrepostos dividem a coluna", () => {
    const ev = (id: string, start: number, end: number) =>
      ({ item: { activity: { id } as Activity, task: {} as never }, start, end }) as Parameters<typeof lanes>[0][number];
    const pos = lanes([ev("x", 600, 660), ev("y", 630, 690), ev("z", 720, 750), ev("w", 660, 680)]);
    expect(pos.get("x")).toEqual({ col: 0, n: 2 });
    expect(pos.get("y")).toEqual({ col: 1, n: 2 });
    expect(pos.get("w")).toEqual({ col: 0, n: 2 });
    expect(pos.get("z")).toEqual({ col: 0, n: 1 });
  });

  it("vazio do dia igual ao protótipo (d4-cal.js: \"Nada agendado\" / \"Nenhuma tarefa neste dia.\")", () => {
    window.localStorage.setItem("crm-tasks-view", "dia");
    setup({ activities: [] });
    fireEvent.click(screen.getByRole("button", { name: /Dia/ }));
    expect(screen.getByText("Nada agendado")).toBeTruthy();
    expect(screen.getByText("Nenhuma tarefa neste dia.")).toBeTruthy();
  });

  it("mostra erro e carregando", () => {
    setup({ error: "Falhou" });
    expect(screen.getByText("Não foi possível carregar as tarefas")).toBeTruthy();
    cleanup();
    setup({ loading: true });
    expect(screen.getByText("Carregando tarefas…")).toBeTruthy();
  });
});
