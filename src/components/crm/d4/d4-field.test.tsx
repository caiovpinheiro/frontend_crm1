/** @vitest-environment jsdom */
/** Campos da D4: rótulo, dica, erro, controles de texto, escolha, arquivo e seção. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { D4Field, D4Input, D4MoneyInput, D4PhoneInput, D4Textarea } from "./d4-field";
import { D4Checkbox, D4FileField, D4OptionCard, D4OptionGroup, D4Section, D4Switch } from "./d4-field-controls";
import { formatBrlText, formatPhoneText, parseBrlText } from "./d4-field-format";

const fn = vi.fn();
/** Texto de `aria-describedby`, como o leitor de tela monta. */
function desc(el: HTMLElement): string {
  return (el.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent?.replace(/\s+/g, " ").trim() ?? "")
    .filter(Boolean)
    .join(" ");
}
beforeEach(() => {
  fn.mockReset();
});
afterEach(() => {
  cleanup();
});

describe("formatação reaproveitada", () => {
  it("lê valores em reais de várias formas", () => {
    expect(parseBrlText("18.400,50")).toBe(18400.5);
    expect(parseBrlText("18400,50")).toBe(18400.5);
    expect(parseBrlText("18400.5")).toBe(18400.5);
    expect(parseBrlText("R$ 18.400")).toBe(18400);
    expect(parseBrlText("1.234.567")).toBe(1234567);
    expect(parseBrlText("")).toBeNull();
    expect(parseBrlText("abc")).toBeNull();
    expect(parseBrlText("1.2.3,4,5")).toBeNull();
    expect(parseBrlText("18,400.50")).toBeNull();
    expect(parseBrlText(",")).toBeNull();
    expect(parseBrlText("0,5")).toBe(0.5);
  });
  it("escreve sem o R$", () => {
    expect(formatBrlText(18400.5)).toBe("18.400,50");
    expect(formatBrlText(0)).toBe("0,00");
  });
  it("telefone: formata só o que o CRM reconhece", () => {
    expect(formatPhoneText("11987654321")).toBe("+55 (11) 98765-4321");
    expect(formatPhoneText("123")).toBeNull();
  });
});

describe("D4Field", () => {
  it("liga o rótulo ao controle e diz que é obrigatório ao leitor de tela", () => {
    render(
      <D4Field label="Nome" required>
        <D4Input />
      </D4Field>,
    );
    const input = screen.getByLabelText(/Nome/);
    expect(input).toBe(screen.getByRole("textbox", { name: /^Nome\s*\*?\s*\(obrigatório\)$/ }));
    expect((input as HTMLInputElement).required).toBe(true);
    const star = document.querySelector(".d4-fld-req");
    expect(star?.getAttribute("aria-hidden")).toBe("true");
  });

  it("dica e erro entram em aria-describedby; o erro liga aria-invalid", () => {
    render(
      <D4Field label="E-mail" hint="Use o e-mail do trabalho" error="Falta o @">
        <D4Input aria-describedby="extra" />
      </D4Field>,
    );
    const input = screen.getByRole("textbox", { name: "E-mail" });
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const ids = input.getAttribute("aria-describedby")!.split(" ");
    expect(ids).toContain("extra");
    const texts = ids.map((id) => document.getElementById(id)?.textContent);
    expect(texts).toContain("Falta o @");
    expect(texts).toContain("Use o e-mail do trabalho");
  });

  it("sem erro não marca inválido e mostra (opcional)", () => {
    render(
      <D4Field label="Apelido" optional>
        <D4Input />
      </D4Field>,
    );
    const input = screen.getByRole("textbox");
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    expect(screen.getByText("(opcional)")).toBeTruthy();
  });

  it("disabled do campo desliga o controle", () => {
    render(
      <D4Field label="Código" disabled>
        <D4Input />
      </D4Field>,
    );
    expect((screen.getByRole("textbox") as HTMLInputElement).disabled).toBe(true);
  });
});

describe("controles de texto", () => {
  it("aceita ref e atributos nativos", () => {
    const ref = createRef<HTMLInputElement>();
    render(<D4Input ref={ref} aria-label="Busca" placeholder="Digite" maxLength={5} readOnly />);
    expect(ref.current!).toBe(screen.getByLabelText("Busca"));
    expect(ref.current!.getAttribute("maxlength")).toBe("5");
    expect(ref.current!.hasAttribute("readonly")).toBe(true);
  });

  it("área mostra o contador e o liga ao campo", () => {
    render(<D4Textarea aria-label="Nota" maxLength={20} showCount value="olá" onChange={fn} />);
    expect(screen.getByText(/3\/20/)).toBeTruthy();
    const id = screen.getByLabelText("Nota").getAttribute("aria-describedby")!;
    expect(document.getElementById(id)?.textContent).toMatch(/3\/20/);
  });

  it("valor: prefixo R$, teclado decimal e formata ao sair", () => {
    function H() {
      const [v, setV] = useState("18400,5");
      return <D4MoneyInput aria-label="Valor" value={v} onChange={(e) => setV(e.target.value)} onValueChange={(t) => { fn(t); setV(t); }} />;
    }
    render(<H />);
    const input = screen.getByLabelText("Valor");
    expect(input.getAttribute("inputmode")).toBe("decimal");
    expect(screen.getByText("R$")).toBeTruthy();
    fireEvent.blur(input);
    expect(fn).toHaveBeenCalledWith("18.400,50");
    expect((input as HTMLInputElement).value).toBe("18.400,50");
    fn.mockReset();
    fireEvent.blur(input);
    expect(fn).not.toHaveBeenCalled();
  });

  it("texto com R$ colado: onValueChange devolve sem R$ (um só prefixo na tela)", () => {
    render(<D4MoneyInput aria-label="Valor" defaultValue="R$ 1.250,00" onValueChange={fn} />);
    fireEvent.blur(screen.getByLabelText("Valor"));
    expect(fn).toHaveBeenCalledWith("1.250,00");
    expect(screen.getAllByText("R$")).toHaveLength(1);
  });

  it("valor ilegível não é mexido", () => {
    render(<D4MoneyInput aria-label="Valor" value="abc" onChange={fn} onValueChange={fn} />);
    fireEvent.blur(screen.getByLabelText("Valor"));
    expect(fn).not.toHaveBeenCalled();
  });

  it("telefone: type tel e formata ao sair", () => {
    const on = vi.fn();
    render(<D4PhoneInput aria-label="Telefone" value="11987654321" onChange={fn} onValueChange={on} />);
    const input = screen.getByLabelText("Telefone");
    expect(input.getAttribute("type")).toBe("tel");
    fireEvent.blur(input);
    expect(on).toHaveBeenCalledWith("+55 (11) 98765-4321");
  });
});

describe("escolha", () => {
  it("interruptor: role switch, aria-checked e clique no texto", () => {
    function H() {
      const [on, setOn] = useState(false);
      return <D4Switch checked={on} onCheckedChange={(v) => { fn(v); setOn(v); }} label="Avisar por e-mail" description="Uma vez por dia" />;
    }
    render(<H />);
    const sw = screen.getByRole("switch", { name: "Avisar por e-mail" });
    expect(sw.getAttribute("aria-checked")).toBe("false");
    expect(desc(sw)).toBe("Uma vez por dia");
    fireEvent.click(sw);
    expect(fn).toHaveBeenCalledWith(true);
    expect(sw.getAttribute("aria-checked")).toBe("true");
  });

  it("interruptor desligado não muda", () => {
    render(<D4Switch checked={false} onCheckedChange={fn} aria-label="x" disabled />);
    fireEvent.click(screen.getByRole("switch"));
    expect(fn).not.toHaveBeenCalled();
  });

  it("caixa: nome, descrição e indeterminada", () => {
    render(<D4Checkbox label="Marcar todos" description="3 de 5" indeterminate checked={false} onChange={fn} />);
    const box = screen.getByRole("checkbox", { name: /Marcar todos/ });
    expect((box as HTMLInputElement).indeterminate).toBe(true);
    expect(desc(box)).toBe("3 de 5");
    fireEvent.click(box);
    expect(fn).toHaveBeenCalled();
  });

  it("cartão de opção: rádio escolhe uma; grupo tem legenda e erro", () => {
    function H() {
      const [v, setV] = useState("a");
      return (
        <D4OptionGroup legend="Como quer receber?" required error="Escolha uma">
          <D4OptionCard name="r" value="a" title="E-mail" description="Rápido" checked={v === "a"} onChange={() => setV("a")} />
          <D4OptionCard name="r" value="b" title="WhatsApp" checked={v === "b"} onChange={() => { fn(); setV("b"); }} />
        </D4OptionGroup>
      );
    }
    render(<H />);
    expect(desc(screen.getByRole("group", { name: /^Como quer receber\?\s*\*?\s*\(obrigatório\)$/ }))).toBe("Escolha uma");
    const b = screen.getByRole("radio", { name: "WhatsApp" });
    fireEvent.click(b);
    expect(fn).toHaveBeenCalled();
    expect((screen.getByRole("radio", { name: /E-mail/ }) as HTMLInputElement).checked).toBe(false);
    expect((b as HTMLInputElement).checked).toBe(true);
  });

  it("cartão de opção múltiplo usa caixa", () => {
    render(<D4OptionCard type="checkbox" title="Canal" checked={false} onChange={fn} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Canal" }));
    expect(fn).toHaveBeenCalled();
  });
});

describe("D4FileField", () => {
  const f = new File(["x"], "contrato.pdf", { type: "application/pdf" });

  it("recebe o arquivo escolhido e só um quando não é múltiplo", () => {
    const { container } = render(<D4FileField onFiles={fn} accept=".pdf" />);
    const input = container.querySelector("input[type=file]") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [f, f] } });
    expect(fn).toHaveBeenCalledWith([f]);
  });

  it("recebe arquivos soltos e marca o arrastar", () => {
    const { container } = render(<D4FileField onFiles={fn} multiple />);
    const zone = container.querySelector(".d4-file-zone")!;
    fireEvent.dragOver(zone);
    expect(zone.getAttribute("data-dragging")).toBe("true");
    fireEvent.drop(zone, { dataTransfer: { files: [f, f] } });
    expect(fn).toHaveBeenCalledWith([f, f]);
    expect(zone.hasAttribute("data-dragging")).toBe(false);
  });

  it("cancelar o seletor não sobe até a janela", () => {
    const up = vi.fn();
    const { container } = render(<D4FileField onFiles={fn} />);
    container.addEventListener("cancel", up);
    fireEvent(container.querySelector("input[type=file]")!, new Event("cancel", { bubbles: true }));
    expect(up).not.toHaveBeenCalled();
  });

  it("mostra o andamento recebido, o erro e remove", () => {
    const rm = vi.fn();
    render(
      <D4FileField
        onFiles={fn}
        onRemove={rm}
        files={[
          { id: "1", name: "a.pdf", sizeLabel: "2 MB", progress: 40 },
          { id: "2", name: "b.pdf", error: "Arquivo grande demais", progress: 100 },
        ]}
      />,
    );
    const bar = screen.getByRole("progressbar", { name: "Envio de a.pdf" });
    expect(bar.getAttribute("aria-valuenow")).toBe("40");
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(screen.getByText("Arquivo grande demais")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remover a.pdf" }));
    expect(rm).toHaveBeenCalledWith("1");
  });

  it("desligado não aceita arquivo solto", () => {
    const { container } = render(<D4FileField onFiles={fn} disabled />);
    fireEvent.drop(container.querySelector(".d4-file-zone")!, { dataTransfer: { files: [f] } });
    expect(fn).not.toHaveBeenCalled();
  });
});

describe("D4Section", () => {
  it("abre e fecha sozinha e liga botão e região", () => {
    render(
      <D4Section title="Avançado" summary="2 itens">
        <p>Conteúdo</p>
      </D4Section>,
    );
    const btn = screen.getByRole("button", { name: /Avançado/ });
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("region")).toBeNull();
    fireEvent.click(btn);
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("region", { name: /Avançado/ })).toBeTruthy();
  });

  it("controlada: só muda pelo `open`", () => {
    render(
      <D4Section title="Dados" open={false} onOpenChange={fn}>
        <p>x</p>
      </D4Section>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Dados/ }));
    expect(fn).toHaveBeenCalledWith(true);
    expect(screen.getByRole("button", { name: /Dados/ }).getAttribute("aria-expanded")).toBe("false");
  });
});

describe("só leitura: interruptor, caixa e cartão de opção", () => {
  it("interruptor: aria-readonly, mantém o valor, não chama onCheckedChange, segue focável", () => {
    const on = vi.fn();
    render(<D4Switch checked label="Ativo" readOnly onCheckedChange={on} />);
    const sw = screen.getByRole("switch", { name: "Ativo" });
    expect(sw.getAttribute("aria-readonly")).toBe("true");
    expect(sw.getAttribute("aria-checked")).toBe("true");
    expect((sw as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(sw);
    expect(on).not.toHaveBeenCalled();
  });

  it("caixa: aria-readonly, clique não muda nem chama onChange", async () => {
    const on = vi.fn();
    render(<D4Checkbox label="Aceito" readOnly checked onChange={on} />);
    const cb = screen.getByLabelText("Aceito") as HTMLInputElement;
    expect(cb.getAttribute("aria-readonly")).toBe("true");
    fireEvent.click(cb);
    await Promise.resolve();
    expect(cb.checked).toBe(true);
    expect(on).not.toHaveBeenCalled();
  });

  it("cartão: caixa usa aria-readonly, rádio usa aria-disabled (sem disabled) e não muda", async () => {
    const on = vi.fn();
    render(
      <>
        <D4OptionCard type="checkbox" title="A" readOnly checked onChange={on} />
        <D4OptionCard type="radio" name="r" title="B" readOnly defaultChecked onChange={on} />
        <D4OptionCard type="radio" name="r" title="C" readOnly onChange={on} />
      </>,
    );
    const a = screen.getByLabelText("A") as HTMLInputElement;
    const b = screen.getByLabelText("B") as HTMLInputElement;
    const c = screen.getByLabelText("C") as HTMLInputElement;
    expect(a.getAttribute("aria-readonly")).toBe("true");
    expect(b.getAttribute("aria-readonly")).toBeNull();
    expect(b.getAttribute("aria-disabled")).toBe("true");
    expect(b.disabled).toBe(false);
    fireEvent.click(c);
    fireEvent.click(a);
    await Promise.resolve();
    expect(c.checked).toBe(false);
    expect(b.checked).toBe(true);
    expect(a.checked).toBe(true);
    expect(on).not.toHaveBeenCalled();
  });
});
