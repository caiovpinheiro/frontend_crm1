/** @vitest-environment jsdom */
/** Passos da D4: indicador, painéis que ficam montados e rodapé. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { D4StepPanel, D4Steps, D4StepsFooter, d4StepsSummary } from "./d4-steps";

const steps = [
  { id: "a", label: "Nome" },
  { id: "b", label: "Gatilho" },
  { id: "c", label: "Revisão" },
];
const fn = vi.fn();
beforeEach(() => {
  fn.mockReset();
});
afterEach(() => cleanup());

describe("D4Steps", () => {
  it("marca o atual com aria-current e o feito com texto, não só cor", () => {
    render(<D4Steps steps={steps} current="b" />);
    const items = screen.getAllByRole("listitem");
    expect(items[1].getAttribute("aria-current")).toBe("step");
    expect(items[0].getAttribute("aria-current")).toBeNull();
    expect(items[0].textContent).toContain("(concluído)");
    expect(items[2].textContent).not.toContain("(concluído)");
    expect(items.map((i) => i.getAttribute("data-state"))).toEqual(["done", "current", "todo"]);
  });

  it("resume em 'Passo 2 de 3 · Gatilho'", () => {
    expect(d4StepsSummary(steps, "b")).toBe("Passo 2 de 3 · Gatilho");
    expect(d4StepsSummary(steps, "zz")).toBe("");
    const { container } = render(<D4Steps steps={steps} current="b" />);
    expect(container.querySelector(".d4-steps-compact")?.textContent).toBe("Passo 2 de 3 · Gatilho");
  });

  it("só passo feito vira botão, e só com onSelect", () => {
    const { rerender } = render(<D4Steps steps={steps} current="c" />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    rerender(<D4Steps steps={steps} current="c" onSelect={fn} />);
    const btns = screen.getAllByRole("button");
    expect(btns).toHaveLength(2);
    fireEvent.click(btns[0]);
    expect(fn).toHaveBeenCalledWith("a");
  });

  it("ocupado: passo feito não age e fica aria-disabled", () => {
    render(<D4Steps steps={steps} current="c" onSelect={fn} busy />);
    const btn = screen.getAllByRole("button")[0];
    expect(btn.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(btn);
    expect(fn).not.toHaveBeenCalled();
  });

  it("anuncia só depois que o passo muda", () => {
    const { rerender } = render(<D4Steps steps={steps} current="a" />);
    expect(screen.getByRole("status").textContent).toBe("");
    rerender(<D4Steps steps={steps} current="b" />);
    expect(screen.getByRole("status").textContent).toBe("Passo 2 de 3 · Gatilho");
  });
});

function Wizard() {
  const [cur, setCur] = useState("a");
  return (
    <div>
      <D4StepPanel step="a" current={cur} title="Nome">
        <input aria-label="Nome da automação" />
      </D4StepPanel>
      <D4StepPanel step="b" current={cur} title="Gatilho">
        <input aria-label="Gatilho escolhido" />
      </D4StepPanel>
      <button onClick={() => setCur("b")}>ir</button>
      <button onClick={() => setCur("a")}>voltar</button>
    </div>
  );
}

describe("D4StepPanel", () => {
  it("mantém todos montados; o que não é atual fica hidden e inert", () => {
    const { container } = render(<Wizard />);
    const [a, b] = Array.from(container.querySelectorAll<HTMLElement>(".d4-step-panel"));
    expect(a.hidden).toBe(false);
    expect(b.hidden).toBe(true);
    expect(b.hasAttribute("inert")).toBe(true);
    expect(a.hasAttribute("inert")).toBe(false);
  });

  it("voltar não perde o que foi digitado", () => {
    render(<Wizard />);
    fireEvent.change(screen.getByLabelText("Nome da automação"), { target: { value: "Boas-vindas" } });
    fireEvent.click(screen.getByText("ir"));
    fireEvent.click(screen.getByText("voltar"));
    expect((screen.getByLabelText("Nome da automação") as HTMLInputElement).value).toBe("Boas-vindas");
  });

  it("no passo novo o foco vai ao título; na abertura não rouba o foco", () => {
    render(<Wizard />);
    expect(document.activeElement).toBe(document.body);
    fireEvent.click(screen.getByText("ir"));
    expect(document.activeElement?.textContent).toBe("Gatilho");
    expect(document.activeElement?.tagName).toBe("H3");
    expect(document.activeElement?.getAttribute("tabindex")).toBe("-1");
  });

  it("o painel se nomeia pelo título", () => {
    const { container } = render(<Wizard />);
    const a = container.querySelector(".d4-step-panel") as HTMLElement;
    expect(document.getElementById(a.getAttribute("aria-labelledby") ?? "")?.textContent).toBe("Nome");
  });
});

describe("D4StepsFooter", () => {
  const base = { count: 3, onCancel: vi.fn(), onBack: vi.fn(), onNext: vi.fn(), onFinish: vi.fn() };
  beforeEach(() => {
    Object.values(base).forEach((v) => typeof v === "function" && "mockReset" in v && v.mockReset());
  });

  it("primeiro passo: Cancelar e Continuar; Cancelar leva a marca cancel", () => {
    render(<D4StepsFooter {...base} index={0} />);
    const cancel = screen.getByRole("button", { name: "Cancelar" });
    expect(cancel.getAttribute("data-d4-role")).toBe("cancel");
    fireEvent.click(cancel);
    expect(base.onCancel).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(base.onNext).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();
  });

  it("passo do meio: Voltar e Continuar", () => {
    render(<D4StepsFooter {...base} index={1} />);
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(base.onBack).toHaveBeenCalledTimes(1);
    expect(base.onCancel).not.toHaveBeenCalled();
  });

  it("último passo: Concluir", () => {
    render(<D4StepsFooter {...base} index={2} />);
    expect(screen.queryByRole("button", { name: "Continuar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Concluir" }));
    expect(base.onFinish).toHaveBeenCalledTimes(1);
    expect(base.onNext).not.toHaveBeenCalled();
  });

  it("passo inválido: aria-disabled, motivo em texto ligado ao botão, clique sem efeito", () => {
    render(<D4StepsFooter {...base} index={1} blockedReason="Escolha um gatilho para continuar." />);
    const next = screen.getByRole("button", { name: "Continuar" });
    expect(next.getAttribute("aria-disabled")).toBe("true");
    expect((next as HTMLButtonElement).disabled).toBe(false);
    const reason = screen.getByText("Escolha um gatilho para continuar.");
    expect(next.getAttribute("aria-describedby")).toBe(reason.id);
    fireEvent.click(next);
    expect(base.onNext).not.toHaveBeenCalled();
    // Voltar segue livre.
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(base.onBack).toHaveBeenCalled();
  });

  it("ocupado: nada age, rótulo de gravação, sem motivo", () => {
    render(<D4StepsFooter {...base} index={2} busy blockedReason="x" labels={{ busy: "Criando…" }} />);
    const main = screen.getByRole("button", { name: "Criando…" });
    expect(main.getAttribute("aria-busy")).toBe("true");
    fireEvent.click(main);
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(base.onFinish).not.toHaveBeenCalled();
    expect(base.onBack).not.toHaveBeenCalled();
    expect(screen.queryByText("x")).toBeNull();
  });

  it("com form: Continuar é submit do formulário e bloqueado não envia", () => {
    const submit = vi.fn((e: Event) => e.preventDefault());
    render(
      <>
        <form id="f" onSubmit={(e) => submit(e.nativeEvent)} />
        <D4StepsFooter {...base} index={0} form="f" blockedReason="Falta o nome." />
      </>,
    );
    const next = screen.getByRole("button", { name: "Continuar" });
    expect(next.getAttribute("type")).toBe("submit");
    expect(next.getAttribute("form")).toBe("f");
    fireEvent.click(next);
    expect(submit).not.toHaveBeenCalled();
    expect(base.onNext).not.toHaveBeenCalled();
  });

  it("rótulos podem ser trocados", () => {
    render(<D4StepsFooter {...base} index={2} labels={{ finish: "Importar 40 contatos" }} />);
    expect(screen.getByRole("button", { name: "Importar 40 contatos" })).toBeTruthy();
  });
});
