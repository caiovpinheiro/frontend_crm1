/** @vitest-environment jsdom */
import * as React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { D4StageSelect, type D4PipelineChoice } from "./d4-stage-select";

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

const pipelines: D4PipelineChoice[] = [
  { id: "f1", name: "Vendas", stages: [{ id: "s1", name: "Novo", color: "azul" }, { id: "s2", name: "Proposta", color: "#cc3300" }] },
  { id: "f2", name: "Pós-venda", stages: [{ id: "s3", name: "Onboarding" }] },
];

describe("D4StageSelect", () => {
  it("agrupa etapas por funil e devolve a etapa", async () => {
    const pick = vi.fn();
    render(<D4StageSelect aria-label="Etapa" pipelines={pipelines} value="s1" onValueChange={pick} />);
    fireEvent.click(screen.getByRole("combobox"));
    await settle();
    expect(screen.getAllByRole("group").map((g) => g.textContent?.split("Novo")[0].split("Onboarding")[0])).toHaveLength(2);
    expect(screen.getByRole("group", { name: "Pós-venda" })).toBeTruthy();
    fireEvent.click(screen.getByRole("option", { name: "Onboarding" }));
    expect(pick).toHaveBeenCalledWith("s3");
  });

  it("modo funil mostra quantas etapas", async () => {
    const pick = vi.fn();
    render(<D4StageSelect aria-label="Funil" mode="pipeline" pipelines={pipelines} value="f1" onValueChange={pick} />);
    fireEvent.click(screen.getByRole("combobox"));
    await settle();
    expect(screen.getByRole("option", { name: /Vendas/ }).textContent).toContain("2 etapas");
    expect(screen.getByRole("option", { name: /Pós-venda/ }).textContent).toContain("1 etapa");
    fireEvent.click(screen.getByRole("option", { name: /Pós-venda/ }));
    expect(pick).toHaveBeenCalledWith("f2");
  });

  it("busca só quando passa de 6 e múltipla marca várias", async () => {
    const pick = vi.fn();
    const big: D4PipelineChoice[] = [{ id: "f", name: "F", stages: Array.from({ length: 7 }, (_, i) => ({ id: `e${i}`, name: `Etapa ${i}` })) }];
    render(<D4StageSelect multiple aria-label="Etapas" pipelines={big} value={[]} onValueChange={pick} />);
    fireEvent.click(screen.getByRole("combobox"));
    await settle();
    expect(screen.getByPlaceholderText("Buscar etapa…")).toBeTruthy();
    fireEvent.click(screen.getByRole("option", { name: "Etapa 2" }));
    expect(pick).toHaveBeenCalledWith(["e2"]);
  });

  it("sem busca com poucas etapas", async () => {
    render(<D4StageSelect aria-label="Etapa" pipelines={pipelines} />);
    fireEvent.click(screen.getByRole("combobox"));
    await settle();
    expect(screen.queryByPlaceholderText("Buscar etapa…")).toBeNull();
  });
});
