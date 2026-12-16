/** @vitest-environment jsdom */
/**
 * Menu ⋯ da lista da Inbox na nova interface (decisão do dono: Atualizar fila,
 * Período, Notificações, Seleção de múltiplas e Ocultar cabeçalho no ⋯).
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));

import { InboxListMenuD4 } from "../inbox-list-controls";

afterEach(cleanup);

function setup(over: Partial<React.ComponentProps<typeof InboxListMenuD4>> = {}) {
  const props = {
    soundMuted: false,
    setSoundMuted: vi.fn(),
    selectionMode: false,
    onEnterSelectionMode: vi.fn(),
    onExitSelectionMode: vi.fn(),
    onRefresh: vi.fn(),
    onOpenPeriod: vi.fn(),
    onHideHeader: vi.fn(),
    ...over,
  };
  render(<InboxListMenuD4 {...props} />);
  const trigger = screen.getByRole("button", { name: "Mais ações da lista" });
  return { props, trigger };
}

describe("InboxListMenuD4", () => {
  it("abre com as ações na ordem decidida e foco no primeiro item", () => {
    const { trigger } = setup();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const menu = screen.getByRole("menu", { name: "Mais ações da lista" });
    const items = [...menu.querySelectorAll("[role^='menuitem']")].map((el) => el.textContent?.trim());
    expect(items).toEqual([
      "Atualizar fila",
      "PeríodoÚltima mensagem ou criação",
      "Notificações",
      "Seleção de múltiplas",
      "Ocultar cabeçalho",
    ]);
    expect(document.activeElement?.textContent).toBe("Atualizar fila");
  });

  it("cada item roda a ação e fecha o menu", () => {
    const { props, trigger } = setup();
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: /Período/ }));
    expect(props.onOpenPeriod).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Notificações" }));
    expect(props.setSoundMuted).toHaveBeenCalledWith(true);
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Seleção de múltiplas" }));
    expect(props.onEnterSelectionMode).toHaveBeenCalledTimes(1);
  });

  it("estados marcados: notificações ligadas e seleção ativa", () => {
    const { props, trigger } = setup({ soundMuted: true, selectionMode: true });
    fireEvent.click(trigger);
    expect(screen.getByRole("menuitemcheckbox", { name: "Notificações" }).getAttribute("aria-checked")).toBe("false");
    const sel = screen.getByRole("menuitemcheckbox", { name: "Seleção de múltiplas" });
    expect(sel.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(sel);
    expect(props.onExitSelectionMode).toHaveBeenCalledTimes(1);
  });

  it("setas andam entre os itens; Esc fecha e devolve o foco ao ⋯", () => {
    const { trigger } = setup();
    fireEvent.click(trigger);
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement?.textContent).toContain("Período");
    fireEvent.keyDown(menu, { key: "End" });
    expect(document.activeElement?.textContent).toBe("Ocultar cabeçalho");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement?.textContent).toBe("Atualizar fila");
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("sincronizando: item desabilitado e aviso para leitor de tela", () => {
    const { trigger } = setup({ isRefreshing: true });
    expect(screen.getByRole("status").textContent).toBe("Sincronizando conversas");
    fireEvent.click(trigger);
    const item = screen.getByRole("menuitem", { name: "Sincronizando…" }) as HTMLButtonElement;
    expect(item.disabled).toBe(true);
  });
});
