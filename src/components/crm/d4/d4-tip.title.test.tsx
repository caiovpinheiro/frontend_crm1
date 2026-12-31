/** @vitest-environment jsdom */
/** `D4Tip` com o `title` do próprio botão: igual na interface atual, dica da D4 na nova. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));

import { D4FichaButton } from "./d4-ficha";
import { D4Tip } from "./d4-tip";

afterEach(cleanup);
const icone = <svg aria-hidden />;

describe("D4Tip sem label", () => {
  it("interface atual: mesmo HTML do botão sozinho", () => {
    h.d4 = false;
    const botao = <button type="button" title="Editar" className="x">{icone}</button>;
    const a = render(<D4Tip>{botao}</D4Tip>).container.innerHTML;
    cleanup();
    expect(a).toBe(render(botao).container.innerHTML);
  });

  it("nova: sem title nativo, com nome e com a dica", async () => {
    h.d4 = true;
    render(<D4Tip><button type="button" title="Editar">{icone}</button></D4Tip>);
    const b = screen.getByRole("button", { name: "Editar" });
    expect(b.hasAttribute("title")).toBe(false);
    fireEvent.focus(b);
    expect((await screen.findByRole("tooltip")).textContent).toContain("Editar");
  });

  it("nova: o nome que já existia não muda", () => {
    h.d4 = true;
    render(<D4Tip><button type="button" title="Editar"><span className="sr-only">Editar Ana</span></button></D4Tip>);
    expect(screen.getByRole("button").getAttribute("aria-label")).toBeNull();
  });

  it("nova: ligar e desligar não recria o botão; desligado mantém o motivo no title", () => {
    h.d4 = true;
    const ui = (disabled: boolean) => <D4Tip><button type="button" title="Enviar" disabled={disabled}>{icone}</button></D4Tip>;
    const { rerender } = render(ui(true));
    const b = screen.getByRole("button");
    expect(b.title).toBe("Enviar");
    rerender(ui(false));
    expect(screen.getByRole("button")).toBe(b);
    expect(b.title).toBe("");
  });

  it("nova: desligado que abre a dica no navegador fica sem o title enquanto ela aparece", async () => {
    h.d4 = true;
    render(<D4Tip><button type="button" title="Enviar" disabled>{icone}</button></D4Tip>);
    const b = screen.getByRole("button");
    expect(b.title).toBe("Enviar");
    // O navegador entrega o ponteiro pelo ícone de dentro do botão desligado.
    fireEvent.pointerMove(b.firstElementChild!, { pointerType: "mouse" });
    expect((await screen.findByRole("tooltip")).textContent).toContain("Enviar");
    expect(b.hasAttribute("title")).toBe(false);
    expect(b.getAttribute("aria-label")).toBe("Enviar");
  });

  it("botão da ficha: title só na interface atual, dica na nova", async () => {
    h.d4 = false;
    const ui = <D4FichaButton label="Fechar painel do contato" title="Fechar">{icone}</D4FichaButton>;
    render(ui);
    expect(screen.getByRole("button", { name: "Fechar painel do contato" }).title).toBe("Fechar");
    cleanup();
    h.d4 = true;
    render(ui);
    const b = screen.getByRole("button", { name: "Fechar painel do contato" });
    expect(b.hasAttribute("title")).toBe(false);
    fireEvent.focus(b);
    expect((await screen.findByRole("tooltip")).textContent).toContain("Fechar");
  });
});
