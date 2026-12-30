/** @vitest-environment jsdom */
/**
 * Lista do funil na nova interface (protótipo `.b-lst-tabs`): abas de status
 * com contador, aria de abas e troca por clique e pelas setas ← →.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ListStatusTabsD4, listTabCounts } from "../list-status-tabs-d4";

const counts = { abertos: 6, ganhos: 2, perdidos: 1, todos: 9 };

afterEach(cleanup);

describe("ListStatusTabsD4", () => {
  it("quatro abas com contador; só a ativa fica no Tab", () => {
    render(<ListStatusTabsD4 value="ganhos" counts={counts} onChange={() => {}} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Abertos6", "Ganhos2", "Perdidos1", "Todos9"]);
    expect(screen.getByRole("tablist").getAttribute("aria-label")).toBe("Filtrar negócios por status");
    const on = screen.getByRole("tab", { selected: true });
    expect(on.textContent).toBe("Ganhos2");
    expect(on.hasAttribute("data-d4-active")).toBe(true);
    expect(on.tabIndex).toBe(0);
    expect(tabs.filter((t) => t.tabIndex === -1)).toHaveLength(3);
  });

  it("só mostra o número que recebe, com ponto de milhar", () => {
    render(<ListStatusTabsD4 value="abertos" counts={{ abertos: 9043 }} onChange={() => {}} />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Abertos9.043", "Ganhos", "Perdidos", "Todos"]);
  });

  it("número só na aba ativa, e só quando é o total dela", () => {
    const ok = { totalKnown: true, isPlaceholderData: false };
    expect(listTabCounts("ganhos", 9043, ok)).toEqual({ ganhos: 9043 });
    expect(listTabCounts("ganhos", 0, ok)).toEqual({ ganhos: 0 });
    // sem contagem do servidor, ou total ainda da aba anterior
    expect(listTabCounts("ganhos", 25, { ...ok, totalKnown: false })).toEqual({});
    expect(listTabCounts("ganhos", 25, { ...ok, isPlaceholderData: true })).toEqual({});
  });

  it("clique troca de aba", () => {
    const onChange = vi.fn();
    render(<ListStatusTabsD4 value="abertos" counts={counts} onChange={onChange} />);
    fireEvent.click(screen.getByRole("tab", { name: /Perdidos/ }));
    expect(onChange).toHaveBeenCalledWith("perdidos");
  });

  it("setas andam em roda e levam o foco", () => {
    const onChange = vi.fn();
    const { rerender } = render(<ListStatusTabsD4 value="abertos" counts={counts} onChange={onChange} />);
    const list = screen.getByRole("tablist");
    fireEvent.keyDown(list, { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith("todos");
    expect(document.activeElement?.getAttribute("data-tab")).toBe("todos");
    rerender(<ListStatusTabsD4 value="todos" counts={counts} onChange={onChange} />);
    fireEvent.keyDown(list, { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("abertos");
    fireEvent.keyDown(list, { key: "Enter" });
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
