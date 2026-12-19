/** @vitest-environment jsdom */
/** Seletor de período da D4: atalhos, calendário (mouse e teclado), campos digitados, limpar e várias datas. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { D4Period, type D4PeriodField, type D4PeriodValue } from "./d4-period";

const TODAY = "2026-12-19";
const onChange = vi.fn();

beforeEach(() => {
  onChange.mockReset();
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 10)); });

function Harness({ initial = { from: "", to: "" }, ...rest }: { initial?: D4PeriodValue } & Partial<React.ComponentProps<typeof D4Period>>) {
  const [v, setV] = React.useState(initial);
  return (
    <D4Period
      today={TODAY}
      value={v}
      onChange={(next, id) => {
        onChange(next, id);
        setV(next);
      }}
      {...rest}
    />
  );
}

async function open(name = /^Período/) {
  fireEvent.click(screen.getByRole("button", { name }));
  await tick();
  return screen.getByRole("dialog");
}
const day = (iso: string) => document.querySelector<HTMLButtonElement>(`[data-iso="${iso}"]`)!;

describe("D4Period", () => {
  it("gatilho: vazio diz Período; com valor mostra o atalho ou o intervalo", async () => {
    const { rerender } = render(<D4Period today={TODAY} value={{ from: "", to: "" }} onChange={onChange} />);
    const t = screen.getByRole("button", { name: "Período" });
    expect(t.getAttribute("aria-haspopup")).toBe("dialog");
    expect(t.getAttribute("aria-expanded")).toBe("false");
    expect(t.hasAttribute("data-on")).toBe(false);
    rerender(<D4Period today={TODAY} value={{ from: "2026-12-13", to: TODAY }} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Período: Últimos 7 dias" }).getAttribute("data-on")).toBe("true");
    rerender(<D4Period today={TODAY} value={{ from: "2026-12-12", to: TODAY }} onChange={onChange} />);
    expect(screen.getByText("12 a 19 dez")).toBeTruthy();
  });

  it("só ícone: o nome acessível continua com o período", () => {
    render(<D4Period today={TODAY} iconOnly value={{ from: "2026-12-13", to: TODAY }} onChange={onChange} />);
    const b = screen.getByRole("button", { name: "Período: Últimos 7 dias" });
    expect(b.getAttribute("data-variant")).toBe("icon");
    expect(b.textContent).toBe("");
  });

  it("atalho aplica e fecha, devolvendo o foco ao gatilho", async () => {
    render(<Harness />);
    await open();
    fireEvent.click(screen.getByRole("radio", { name: "Últimos 7 dias" }));
    expect(onChange).toHaveBeenCalledWith({ from: "2026-12-13", to: TODAY }, undefined);
    await tick();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Período: Últimos 7 dias" }));
  });

  it("o atalho do valor atual vem marcado; só ele tem parada de Tab", async () => {
    render(<Harness initial={{ from: "2026-12-13", to: TODAY }} />);
    await open();
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.getAttribute("aria-checked"))).toEqual(["false", "false", "true", "false", "false", "false"]);
    expect(radios.filter((r) => r.tabIndex === 0)).toHaveLength(1);
    expect(screen.getAllByRole("radiogroup")).toHaveLength(1);
  });

  it("calendário: 1º clique marca o início, 2º aplica e deixa aberto", async () => {
    render(<Harness />);
    await open();
    expect(screen.getByText("dezembro de 2026")).toBeTruthy();
    fireEvent.click(day("2026-12-08"));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("escolha o último dia");
    expect((screen.getByLabelText("De") as HTMLInputElement).value).toBe("08/12/2026");
    fireEvent.click(day("2026-12-15"));
    expect(onChange).toHaveBeenCalledWith({ from: "2026-12-08", to: "2026-12-15" }, undefined);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("8 a 15 de dez · 8 dias");
    expect((screen.getByLabelText("Até") as HTMLInputElement).value).toBe("15/12/2026");
    expect(day("2026-12-10").closest("td")!.getAttribute("aria-selected")).toBe("true");
    expect(day("2026-12-16").closest("td")!.getAttribute("aria-selected")).toBe("false");
  });

  it("clique antes do início inverte", async () => {
    render(<Harness />);
    await open();
    fireEvent.click(day("2026-12-15"));
    fireEvent.click(day("2026-12-08"));
    expect(onChange).toHaveBeenCalledWith({ from: "2026-12-08", to: "2026-12-15" }, undefined);
  });

  it("prévia do intervalo ao passar o mouse", async () => {
    render(<Harness />);
    await open();
    fireEvent.click(day("2026-12-08"));
    fireEvent.pointerEnter(day("2026-12-11"));
    expect(day("2026-12-10").closest("td")!.getAttribute("data-preview")).toBe("true");
    expect(day("2026-12-12").closest("td")!.hasAttribute("data-band")).toBe(false);
  });

  it("rótulo de cada dia é completo e marca hoje", async () => {
    render(<Harness />);
    await open();
    expect(day(TODAY).getAttribute("aria-label")).toBe("sábado, 19 de dezembro de 2026, hoje");
    expect(day(TODAY).getAttribute("aria-current")).toBe("date");
    expect(screen.getByRole("grid")).toBeTruthy();
  });

  it("teclado: setas, PageDown, Home/End e Enter", async () => {
    render(<Harness initial={{ from: "2026-12-10", to: "2026-12-12" }} />);
    await open();
    const grid = screen.getByRole("grid");
    day("2026-12-10").focus();
    fireEvent.keyDown(grid, { key: "ArrowRight" });
    expect(document.activeElement).toBe(day("2026-12-11"));
    fireEvent.keyDown(grid, { key: "ArrowDown" });
    expect(document.activeElement).toBe(day("2026-12-18"));
    fireEvent.keyDown(grid, { key: "Home" });
    expect(document.activeElement).toBe(day("2026-12-13"));
    fireEvent.keyDown(grid, { key: "End" });
    expect(document.activeElement).toBe(day("2026-12-19"));
    fireEvent.keyDown(grid, { key: "PageDown" });
    expect(screen.getByText("janeiro de 2027")).toBeTruthy();
    expect(document.activeElement).toBe(day("2027-01-19"));
    fireEvent.keyDown(grid, { key: "PageUp" });
    expect(document.activeElement).toBe(day("2026-12-19"));
    fireEvent.click(document.activeElement!);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("Esc fecha e devolve o foco", async () => {
    render(<Harness />);
    await open();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    await tick();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Período" }));
  });

  it("campos digitados: aplica ao sair, e erro ensina o formato", async () => {
    render(<Harness initial={{ from: "2026-12-01", to: "2026-12-19" }} />);
    await open();
    const de = screen.getByLabelText("De");
    fireEvent.change(de, { target: { value: "05122026" } });
    expect((de as HTMLInputElement).value).toBe("05/12/2026");
    fireEvent.blur(de);
    expect(onChange).toHaveBeenLastCalledWith({ from: "2026-12-05", to: TODAY }, undefined);

    fireEvent.change(de, { target: { value: "31/02/2026" } });
    fireEvent.blur(de);
    expect(screen.getByText("Digite a data no formato dia/mês/ano, por exemplo 19/12/2026.")).toBeTruthy();
    expect(de.getAttribute("aria-invalid")).toBe("true");
    expect(onChange).toHaveBeenCalledTimes(1);

    fireEvent.change(de, { target: { value: "20/12/2026" } });
    fireEvent.keyDown(de, { key: "Enter" });
    expect(screen.getByText("A data inicial precisa ser igual ou anterior a 19/12/2026.")).toBeTruthy();
    expect(onChange).toHaveBeenCalledTimes(1);

    const ate = screen.getByLabelText("Até");
    fireEvent.change(ate, { target: { value: "01/12/2026" } });
    fireEvent.blur(ate);
    expect(screen.getByText("A data final precisa ser igual ou posterior a 05/12/2026.")).toBeTruthy();
  });

  it("campo apagado tira só aquele lado", async () => {
    render(<Harness initial={{ from: "2026-12-01", to: "2026-12-19" }} />);
    await open();
    const ate = screen.getByLabelText("Até");
    fireEvent.change(ate, { target: { value: "" } });
    fireEvent.blur(ate);
    expect(onChange).toHaveBeenLastCalledWith({ from: "2026-12-01", to: "" }, undefined);
  });

  it("min/max: dias fora ficam desligados, atalhos que não cabem também, e o campo avisa", async () => {
    render(<Harness min="2026-12-05" max="2026-12-20" initial={{ from: "2026-12-06", to: "2026-12-08" }} />);
    await open();
    expect((day("2026-12-04") as HTMLButtonElement).disabled).toBe(true);
    expect((day("2026-12-21") as HTMLButtonElement).disabled).toBe(true);
    expect((day("2026-12-05") as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole("radio", { name: "Últimos 30 dias" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("radio", { name: "Últimos 7 dias" }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole("button", { name: "Mês anterior" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(day("2026-12-04"));
    expect(onChange).not.toHaveBeenCalled();
    const de = screen.getByLabelText("De");
    fireEvent.change(de, { target: { value: "01/12/2026" } });
    fireEvent.blur(de);
    expect(screen.getByText("Escolha uma data entre 05/12/2026 e 20/12/2026.")).toBeTruthy();
  });

  it("limpar: desligado vazio; com valor limpa e fecha", async () => {
    const { unmount } = render(<D4Period today={TODAY} value={{ from: "", to: "" }} onChange={onChange} />);
    await open();
    expect((screen.getByRole("button", { name: "Limpar período" }) as HTMLButtonElement).disabled).toBe(true);
    unmount();
    render(<Harness initial={{ from: "2026-12-01", to: "2026-12-19" }} />);
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Limpar período" }));
    expect(onChange).toHaveBeenCalledWith({ from: "", to: "" }, undefined);
    await tick();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("resumo da tela aparece junto do resumo do período", async () => {
    render(<Harness initial={{ from: "2026-12-12", to: TODAY }} summary="34 negócios no período" />);
    await open();
    expect(within(screen.getByRole("status")).getByText("34 negócios no período")).toBeTruthy();
  });

  it("fields: segmentado troca a data, cada uma com seu valor e a marca de ativa", async () => {
    const fields: D4PeriodField[] = [
      { id: "created", label: "Criação", value: { from: "2026-12-01", to: "2026-12-10" } },
      { id: "closed", label: "Fechamento", value: { from: "", to: "" } },
    ];
    const Wrapper = () => {
      const [fs, setFs] = React.useState(fields);
      return (
        <D4Period
          today={TODAY}
          fields={fs}
          onChange={(v, id) => {
            onChange(v, id);
            setFs((cur) => cur.map((f) => (f.id === id ? { ...f, value: v } : f)));
          }}
        />
      );
    };
    render(<Wrapper />);
    expect(screen.getByRole("button", { name: /Criação: 1 a 10 dez/ })).toBeTruthy();
    await open(/Período/);
    const seg = screen.getByRole("group", { name: "Data que está sendo escolhida" });
    const [criacao, fechamento] = within(seg).getAllByRole("button");
    expect(criacao.getAttribute("aria-pressed")).toBe("true");
    expect(criacao.textContent).toContain("(com período)");
    expect(fechamento.textContent).not.toContain("(com período)");
    expect((screen.getByLabelText("De") as HTMLInputElement).value).toBe("01/12/2026");
    fireEvent.click(fechamento);
    expect(fechamento.getAttribute("aria-pressed")).toBe("true");
    expect((screen.getByLabelText("De") as HTMLInputElement).value).toBe("");
    fireEvent.click(day("2026-12-14"));
    fireEvent.click(day("2026-12-16"));
    expect(onChange).toHaveBeenCalledWith({ from: "2026-12-14", to: "2026-12-16" }, "closed");
    fireEvent.click(screen.getByRole("radio", { name: "Hoje" }));
    expect(onChange).toHaveBeenLastCalledWith({ from: TODAY, to: TODAY }, "closed");
    await tick();
    expect(screen.getByRole("button", { name: "Período: Criação e Fechamento" })).toBeTruthy();
  });
});
