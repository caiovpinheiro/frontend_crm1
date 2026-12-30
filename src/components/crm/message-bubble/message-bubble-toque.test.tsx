/** @vitest-environment jsdom */
/** Celular: o click só existe se o touchend não for cancelado (preventDefault). */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true }));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }) }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));

import { MessageBubble } from "../message-bubble";
import { MENU_LONG_PRESS_MS } from "./constants";

const message = { id: "m1", content: "recebi", time: "13:23", type: "incoming" as const };

/** Toque como o do celular: click só quando o touchend não foi cancelado. */
function toca(el: Element) {
  fireEvent.touchStart(el);
  const segue = fireEvent.touchEnd(el);
  if (segue) fireEvent.click(el);
  return segue;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe.each([true, false])("menu da mensagem por toque (nova interface: %s)", (d4) => {
  beforeEach(() => {
    h.d4 = d4;
  });

  function abre(props = {}) {
    render(<MessageBubble message={message} {...props} />);
    const texto = screen.getByText("recebi");
    fireEvent.touchStart(texto);
    act(() => void vi.advanceTimersByTime(MENU_LONG_PRESS_MS + 10));
    const soltou = fireEvent.touchEnd(texto);
    expect(screen.getByRole("menu")).toBeTruthy();
    return soltou;
  }

  it("soltar o toque longo que abriu o menu não vira click", () => {
    expect(abre()).toBe(false);
  });

  it("tocar em Responder, numa reação e em Reagir funciona", () => {
    const onReplyMessage = vi.fn();
    const onReactMessage = vi.fn();
    abre({ onReplyMessage, onReactMessage });
    expect(toca(screen.getByText("Responder"))).toBe(true);
    expect(onReplyMessage).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();

    toca(screen.getByRole("button", { name: "Reagir à mensagem" }));
    toca(screen.getByLabelText("Reagir com ❤️"));
    expect(onReactMessage).toHaveBeenCalledWith(expect.objectContaining({ id: "m1" }), "❤️");
  });

  it("tocar na carinha com o menu aberto fecha o menu", () => {
    abre();
    toca(screen.getByRole("button", { name: "Reagir à mensagem" }));
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
