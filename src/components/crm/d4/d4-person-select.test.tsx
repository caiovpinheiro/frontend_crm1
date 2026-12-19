/** @vitest-environment jsdom */
import * as React from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { D4PersonSelect, D4_NO_PERSON, type D4Person } from "./d4-person-select";

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 25))));
beforeEach(() => {
  document.documentElement.classList.add("ui-d4");
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1024 });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("ui-d4");
});

const people: D4Person[] = [
  { id: "a", name: "Ana Souza", role: "Vendedora", team: "Vendas", presence: "online" },
  { id: "b", name: "Bruno Lima", role: "Gerente", team: "Suporte", presence: "away" },
];
const teams = [{ id: "t1", name: "Vendas", members: 3 }, { id: "t2", name: "Suporte", members: 1 }];

describe("D4PersonSelect", () => {
  it("escolhe uma pessoa: mostra papel, presença com texto e devolve o id", async () => {
    const pick = vi.fn();
    render(<D4PersonSelect aria-label="Responsável" people={people} value="a" onValueChange={pick} />);
    const trigger = screen.getByRole("combobox", { name: "Responsável" });
    expect(trigger.textContent).toContain("Ana Souza");
    fireEvent.click(trigger);
    await settle();
    const opt = screen.getByRole("option", { name: /Bruno Lima/ });
    expect(opt.textContent).toContain("Gerente · Suporte");
    expect(opt.textContent).toContain("Ausente");
    fireEvent.click(opt);
    expect(pick).toHaveBeenCalledWith("b", "person");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("sem responsável vem no topo e devolve null", async () => {
    const pick = vi.fn();
    render(<D4PersonSelect aria-label="Responsável" people={people} noneLabel="Sem responsável" value={null} onValueChange={pick} />);
    expect(screen.getByRole("combobox").textContent).toContain("Sem responsável");
    fireEvent.click(screen.getByRole("combobox"));
    await settle();
    expect(screen.getAllByRole("option")[0].textContent).toBe("Sem responsável");
    fireEvent.click(screen.getByRole("option", { name: /Ana/ }));
    fireEvent.click(screen.getByRole("combobox"));
    await settle();
    fireEvent.click(screen.getAllByRole("option")[0]);
    expect(pick).toHaveBeenLastCalledWith(null, "person");
  });

  it("segmentado Pessoa | Equipe troca a lista e mostra o nº de membros", async () => {
    const pick = vi.fn();
    render(<D4PersonSelect aria-label="Transferir para" people={people} teams={teams} value="a" onValueChange={pick} />);
    fireEvent.click(screen.getByRole("combobox"));
    await settle();
    const seg = screen.getByRole("group", { name: "Escolher por" });
    expect(within(seg).getByRole("button", { name: "Pessoa" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(seg).getByRole("button", { name: "Equipe" }));
    await settle();
    expect(screen.getByRole("option", { name: /Vendas/ }).textContent).toContain("3 membros");
    expect(screen.getByRole("option", { name: /Suporte/ }).textContent).toContain("1 membro");
    fireEvent.click(screen.getByRole("option", { name: /Suporte/ }));
    expect(pick).toHaveBeenCalledWith("t2", "team");
  });

  it("múltipla marca sem fechar", async () => {
    const pick = vi.fn();
    render(<D4PersonSelect multiple aria-label="Pessoas" people={people} noneLabel="Sem responsável" value={["a"]} onValueChange={pick} />);
    fireEvent.click(screen.getByRole("combobox"));
    await settle();
    fireEvent.click(screen.getByRole("option", { name: /Bruno/ }));
    expect(pick).toHaveBeenCalledWith(["a", "b"]);
    fireEvent.click(screen.getByRole("option", { name: "Sem responsável" }));
    expect(pick).toHaveBeenLastCalledWith(["a", D4_NO_PERSON]);
    expect(screen.getByRole("listbox")).toBeTruthy();
  });

  it("busca aparece com mais de 6 pessoas", async () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, name: `Pessoa ${i}` }));
    render(<D4PersonSelect aria-label="Pessoa" people={many} />);
    fireEvent.click(screen.getByRole("combobox"));
    await settle();
    expect(screen.getByPlaceholderText("Buscar pessoa…")).toBeTruthy();
  });
});
