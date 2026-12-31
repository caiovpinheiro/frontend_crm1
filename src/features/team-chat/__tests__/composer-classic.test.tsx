/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

import { TooltipProvider } from "@/components/ui/tooltip";

import { Composer } from "../composer";

/**
 * Interface clássica: a caixa do chat não muda. O retrato (`__snapshots__`) foi tirado do código
 * de 17e761888, antes de a nova interface passar a usar a barra da Inbox.
 */
const onSend = vi.fn();
const abre = (over: Partial<Parameters<typeof Composer>[0]> = {}) =>
  render(
    <TooltipProvider>
      <Composer roomId="r1" placeholder="Digite uma mensagem" onSend={onSend} onCreateWorkItem={vi.fn()} {...over} />
    </TooltipProvider>,
  );
const campo = () => screen.getByPlaceholderText("Digite uma mensagem") as HTMLTextAreaElement;

describe("Composer do chat na interface clássica", () => {
  beforeEach(() => {
    onSend.mockReset();
    URL.createObjectURL = vi.fn(() => "blob:foto");
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(cleanup);

  it("repouso", () => {
    const { container } = abre();
    expect(container.querySelector('[class*="d4-"]')).toBeNull();
    expect(container.innerHTML).toMatchSnapshot();
  });

  it("menu Mais opções aberto", () => {
    const { container } = abre();
    fireEvent.click(screen.getByRole("button", { name: "Mais opções" }));
    expect(container.innerHTML).toMatchSnapshot();
  });

  it("resposta, anexo e texto longo: altura entre 48 e 160", () => {
    const { container } = abre({ quote: { author: "Rafael", text: "Fechou?" } });
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [new File(["x"], "foto.png", { type: "image/png" }), new File(["y"], "Contrato.pdf", { type: "application/pdf" })] },
    });
    fireEvent.change(campo(), { target: { value: "Oi" } });
    expect(campo().style.height).toBe("48px");
    Object.defineProperty(campo(), "scrollHeight", { configurable: true, value: 400 });
    fireEvent.change(campo(), { target: { value: "Oi\nde novo" } });
    expect(campo().style.height).toBe("160px");
    expect(container.innerHTML).toMatchSnapshot();
  });

  it("Enter envia e a altura volta para automática", async () => {
    abre();
    fireEvent.change(campo(), { target: { value: "Oi" } });
    fireEvent.keyDown(campo(), { key: "Enter", shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.keyDown(campo(), { key: "Enter" });
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    });
    expect(onSend).toHaveBeenCalledWith({ content: "Oi", attachments: [] });
    expect(campo().style.height).toBe("auto");
  });
});
