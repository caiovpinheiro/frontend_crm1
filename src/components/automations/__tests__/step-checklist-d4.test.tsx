/** @vitest-environment jsdom */
/** Estágios do gatilho: marcar, desmarcar, limpar e buscar gravam o mesmo valor nas duas interfaces. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StepChecklistD4 } from "../step-checklist-d4";

afterEach(cleanup);

const options = [
  { value: "s1", label: "Novo", group: "Vendas" },
  { value: "s2", label: "Ganho", group: "Vendas" },
  { value: "s3", label: "Triagem", group: "Suporte" },
];

function abrir(value: string[]) {
  const onToggle = vi.fn();
  const onClear = vi.fn();
  render(
    <StepChecklistD4 label="Estágios" summary="x" options={options} value={value} onToggle={onToggle} searchPlaceholder="Buscar estágio…" action={{ label: "Limpar seleção", onClick: onClear }} />,
  );
  fireEvent.click(screen.getByRole("button", { name: /x/ }));
  return { onToggle, onClear };
}

describe("StepChecklistD4", () => {
  it("cada marca avisa só o item tocado, para marcar e desmarcar", () => {
    const { onToggle } = abrir(["s3", "s1"]);
    fireEvent.click(screen.getByRole("option", { name: /Ganho/ }));
    expect(onToggle).toHaveBeenLastCalledWith("s2");
    fireEvent.click(screen.getByRole("option", { name: /Triagem/ }));
    expect(onToggle).toHaveBeenLastCalledWith("s3");
    expect(onToggle).toHaveBeenCalledTimes(2);
  });

  it("limpa e busca", () => {
    const { onClear } = abrir(["s1"]);
    fireEvent.click(screen.getByRole("button", { name: "Limpar seleção" }));
    expect(onClear).toHaveBeenCalledOnce();
    fireEvent.change(screen.getByPlaceholderText("Buscar estágio…"), { target: { value: "tri" } });
    expect(screen.getAllByRole("option")).toHaveLength(1);
  });
});
