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

  it("nova: sem texto não abre; o texto que chega depois não mostra a dica sozinho", async () => {
    h.d4 = true;
    const ui = (label: string) => <D4Tip label={label}><button type="button">Conversa</button></D4Tip>;
    const { rerender } = render(ui(""));
    fireEvent.focus(screen.getByRole("button"));
    rerender(ui("Conversa"));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("tooltip")).toBeNull();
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

  it("nova: no toque, a volta do foco ao botão (menu fechou) não abre a dica; pelo teclado abre", async () => {
    h.d4 = true;
    render(<D4Tip label="Mais ações"><button type="button" aria-label="Mais ações">{icone}</button></D4Tip>);
    const b = screen.getByRole("button");
    fireEvent.pointerDown(document.body, { pointerType: "touch" });
    fireEvent.pointerUp(document.body, { pointerType: "touch" });
    fireEvent.focus(b);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.blur(b);
    fireEvent.keyDown(document.body, { key: "Tab" });
    fireEvent.focus(b);
    expect((await screen.findByRole("tooltip")).textContent).toContain("Mais ações");
  });

  it("nova: o foco que volta de um menu ou janela não abre a dica, nem com Esc", async () => {
    h.d4 = true;
    render(
      <>
        <D4Tip label="Mais ações"><button type="button" aria-label="Mais ações">{icone}</button></D4Tip>
        <div role="menu"><button type="button">Item</button></div>
      </>,
    );
    fireEvent.keyDown(document.body, { key: "Escape" });
    fireEvent.focus(screen.getByRole("button", { name: "Mais ações" }), { relatedTarget: screen.getByText("Item") });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("nova: com o menu do botão aberto, passar o mouse não abre a dica", async () => {
    h.d4 = true;
    render(<D4Tip label="Mais ações"><button type="button" aria-expanded="true">{icone}</button></D4Tip>);
    fireEvent.pointerMove(screen.getByRole("button"), { pointerType: "mouse" });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("nova: o Esc fecha a dica e segue para a janela de baixo (não é consumido)", async () => {
    h.d4 = true;
    render(<D4Tip label="Fechar"><button type="button" aria-label="Fechar">{icone}</button></D4Tip>);
    const b = screen.getByRole("button");
    fireEvent.pointerMove(b, { pointerType: "mouse" });
    await screen.findByRole("tooltip");
    // `fireEvent` devolve falso quando alguém chamou `preventDefault`.
    expect(fireEvent.keyDown(b, { key: "Escape" })).toBe(true);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
