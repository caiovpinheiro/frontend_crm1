/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { D4TemplatePreview, D4VarText, internalVariableName, operatorVariableName } from "./d4-template";
import { D4TemplateOption, templateMeta } from "./d4-template-list";

afterEach(cleanup);

describe("texto com variáveis", () => {
  it("nome quando a API devolve, código quando não, valor em negrito; formatação atravessa a variável", () => {
    const { container } = render(
      <D4VarText
        format
        text="Oi *{{1}}*, curso {{ 2 }} em {{3}}."
        nameOf={(k) => (k === "2" ? "Nome do curso" : null)}
        valueFor={(k) => (k === "1" ? "Ana" : null)}
      />,
    );
    expect(container.textContent).toBe("Oi Ana, curso Nome do curso em {{3}}.");
    expect([...container.querySelectorAll(".d4-var")].map((e) => e.textContent)).toEqual(["Nome do curso", "{{3}}"]);
    expect(container.querySelector("strong strong")?.textContent).toBe("Ana");
  });

  it("valor com marcação do WhatsApp entra como texto", () => {
    const { container } = render(<D4VarText format text="Pedido {{1}}" valueFor={() => "*_{{x}}"} />);
    expect(container.querySelector("strong")?.textContent).toBe("*_{{x}}");
  });

  it("nunca inventa nome: só o cadastrado na API ou no catálogo", () => {
    const vars = [{ key: "1", component: "header", label: "Título" }, { key: "1", label: "1" }, { key: "2", label: " Curso " }];
    expect(operatorVariableName(vars, "header", "1")).toBe("Título");
    expect(operatorVariableName(vars, "body", "1")).toBeNull();
    expect(operatorVariableName(vars, "body", "2")).toBe("Curso");
    expect(operatorVariableName(null, "body", "2")).toBeNull();
    expect(internalVariableName("contato.nome")).toBeTruthy();
    expect(internalVariableName("agente.nome")).toBeNull();
  });
});

describe("balão de prévia", () => {
  it("sem hora nem confirmação de leitura quando ninguém passa a hora", () => {
    const { container } = render(<D4TemplatePreview label="Prévia" name="aviso" media="IMAGE" body="Oi" buttons={[{ text: "Sim", type: "QUICK_REPLY" }, { text: " " }]} />);
    expect(screen.getByRole("group", { name: "Prévia" }).textContent).toBe("Template · avisoImagemOiSim");
    expect(container.querySelector(".d4-tpl-time")).toBeNull();
    expect(container.querySelector(".tabler-icon-check, .tabler-icon-checks")).toBeNull();
  });
});

describe("linha da lista", () => {
  it("botão marcado fora de formulário; rádio nativo dentro", () => {
    const onSelect = vi.fn();
    const { rerender } = render(<D4TemplateOption name="boas_vindas" meta={templateMeta("UTILITY", "pt_BR")} body="Oi {{1}}" approved selected onSelect={onSelect} />);
    const b = screen.getByRole("button", { name: /boas_vindas/ });
    expect(b.getAttribute("aria-pressed")).toBe("true");
    expect(b.textContent).toBe("boas_vindasUtilidade · pt-BROi {{1}}Aprovado");
    // Formatação do WhatsApp como no balão, sem asteriscos soltos em volta da variável.
    rerender(<D4TemplateOption name="prova" body="Prova de *{{1}}* na sala 2" nameOf={() => "Nome do curso"} selected={false} onSelect={onSelect} />);
    expect(document.querySelector(".d4-jan-body")!.textContent).toBe("Prova de Nome do curso na sala 2");
    expect(document.querySelector(".d4-jan-body strong .d4-var")).toBeTruthy();
    rerender(<D4TemplateOption name="boas_vindas" selected={false} onSelect={onSelect} radio={{ name: "t" }} />);
    fireEvent.click(screen.getByRole("radio", { name: /boas_vindas/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
