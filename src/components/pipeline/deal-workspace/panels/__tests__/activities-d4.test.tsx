/** @vitest-environment jsdom */
/** Aba Tarefas na D4: linha com título, situação e ações; sem botão dentro de botão. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ActivityListItemDto } from "@/features/directory-v2/api";
import { ActivitiesListD4, taskWhenD4 } from "../activities-d4";

afterEach(cleanup);

const task = (over: Partial<ActivityListItemDto>): ActivityListItemDto => ({
  id: "t1", type: "CALL", title: "Ligar para a Ana", description: null, completed: false,
  scheduledAt: "2099-01-02T10:00:00", completedAt: null, createdAt: "2026-01-01T10:00:00",
  user: { id: "u", name: "Marina", email: null, avatarUrl: null }, contact: null, deal: null, ...over,
});

function setup(activities: ActivityListItemDto[], over = {}) {
  const fns = {
    onRetry: vi.fn(), onCreate: vi.fn(), onToggle: vi.fn(), onStart: vi.fn(),
    onComplete: vi.fn(), onDelete: vi.fn(), onOpenDetails: vi.fn(),
  };
  const view = render(
    <ActivitiesListD4 activities={activities} isLoading={false} isError={false} togglePending={false} deletePending={false} {...fns} {...over} />,
  );
  return { ...fns, ...view };
}

describe("aba Tarefas (D4)", () => {
  it("título abre os detalhes, Concluir conclui; nenhum botão dentro de outro", () => {
    const a = task({});
    const { container, onOpenDetails, onComplete } = setup([a]);
    expect(container.querySelector("button button, [role=button] button")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ligar para a Ana" }));
    expect(onOpenDetails).toHaveBeenCalledExactlyOnceWith(a);
    fireEvent.click(screen.getByRole("button", { name: "Concluir: Ligar para a Ana" }));
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(a);
    expect(onOpenDetails).toHaveBeenCalledTimes(1);
    expect(screen.getByText("A fazer")).toBeTruthy();
  });

  it("o ícone conclui e reabre com um clique, sem abrir os detalhes", () => {
    const open = task({});
    const done = task({ id: "t2", title: "Enviar proposta", completed: true });
    const { onToggle, onComplete, onOpenDetails } = setup([open, done]);
    fireEvent.click(screen.getByRole("button", { name: "Marcar como concluída: Ligar para a Ana" }));
    fireEvent.click(screen.getByRole("button", { name: "Marcar como pendente: Enviar proposta" }));
    expect(onToggle.mock.calls).toEqual([[open], [done]]);
    expect(onComplete).not.toHaveBeenCalled();
    expect(onOpenDetails).not.toHaveBeenCalled();
  });

  it("⋯ executa e exclui com as mesmas ações", () => {
    const open = task({});
    const done = task({ id: "t2", title: "Enviar proposta", completed: true });
    const { onStart, onDelete } = setup([open, done]);
    fireEvent.click(screen.getByRole("button", { name: "Mais ações: Ligar para a Ana" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Executar" }));
    expect(onStart).toHaveBeenCalledExactlyOnceWith(open);
    fireEvent.click(screen.getByRole("button", { name: "Mais ações: Enviar proposta" }));
    expect(screen.queryByRole("menuitem", { name: "Executar" })).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Excluir" }));
    expect(onDelete).toHaveBeenCalledExactlyOnceWith("t2");
  });

  it("atrasada, vazia e erro", () => {
    setup([task({ scheduledAt: "2020-01-02T10:00:00" })]);
    expect(screen.getByText("Atrasada")).toBeTruthy();
    cleanup();
    const { onCreate } = setup([]);
    fireEvent.click(screen.getByRole("button", { name: "Nova tarefa" }));
    expect(onCreate).toHaveBeenCalledTimes(1);
    cleanup();
    const { onRetry } = setup([], { isError: true });
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("hora curta por dia", () => {
    const now = new Date(2026, 11, 28, 12);
    expect(taskWhenD4("2026-12-28T09:00:00", now)).toBe("09:00");
    expect(taskWhenD4("2026-12-29T10:00:00", now)).toBe("amanhã 10:00");
    expect(taskWhenD4("2026-12-27T18:00:00", now)).toBe("ontem 18:00");
    expect(taskWhenD4("2026-12-02T10:00:00", now)).toBe("02/12 10:00");
    expect(taskWhenD4("x", now)).toBe("");
  });
});
