/** @vitest-environment jsdom */
import * as React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { D4TagSelect } from "./d4-tag-select";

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

const tags = [{ id: "1", name: "Quente", color: "vermelho" }, { id: "2", name: "Retorno", color: "#336699" }];

describe("D4TagSelect", () => {
  it("marca sem fechar, usa a cor da etiqueta e avisa em aria-live", async () => {
    const pick = vi.fn();
    const { rerender } = render(<D4TagSelect aria-label="Etiquetas" tags={tags} value={[]} onValueChange={pick} />);
    fireEvent.click(screen.getByRole("combobox"));
    await settle();
    const dots = document.querySelectorAll(".d4-dot");
    expect((dots[0] as HTMLElement).style.getPropertyValue("--d4-dot")).toBe("var(--tag-vermelho)");
    expect((dots[1] as HTMLElement).style.getPropertyValue("--d4-dot")).toBe("#336699");
    fireEvent.click(screen.getByRole("option", { name: "Quente" }));
    expect(pick).toHaveBeenCalledWith(["1"]);
    expect(document.querySelector('.d4-sr[aria-live="polite"]')!.textContent).toBe("Etiqueta Quente adicionada");
    rerender(<D4TagSelect aria-label="Etiquetas" tags={tags} value={["1"]} onValueChange={pick} />);
    fireEvent.click(screen.getByRole("option", { name: "Quente" }));
    expect(document.querySelector('.d4-sr[aria-live="polite"]')!.textContent).toBe("Etiqueta Quente removida");
  });

  it("só oferece criar quando a tela passa onCreate", async () => {
    const create = vi.fn();
    const { rerender } = render(<D4TagSelect aria-label="Etiquetas" tags={tags} value={[]} />);
    fireEvent.click(screen.getByRole("combobox"));
    await settle();
    fireEvent.change(screen.getByRole("combobox", { name: /Buscar/ }), { target: { value: "Nova" } });
    expect(screen.queryByText(/Criar etiqueta/)).toBeNull();
    rerender(<D4TagSelect aria-label="Etiquetas" tags={tags} value={[]} onCreate={create} />);
    fireEvent.click(screen.getByText("Criar etiqueta “Nova”"));
    expect(create).toHaveBeenCalledWith("Nova");
  });
});
