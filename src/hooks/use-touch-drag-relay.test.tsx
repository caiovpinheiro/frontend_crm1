/** @vitest-environment jsdom */
import { cleanup, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useTouchDragRelay } from "./use-touch-drag-relay";

function Board() {
  const ref = useRef<HTMLDivElement>(null);
  useTouchDragRelay(ref);
  return (
    <div>
      <div ref={ref}>
        <p id="card">card</p>
      </div>
      <p id="fora">fora</p>
    </div>
  );
}

const fire = (el: Element, type: string, touches = 1) => {
  const t = { identifier: 1, target: el, clientX: 5, clientY: 5 } as unknown as Touch;
  const e = new TouchEvent(type, { bubbles: true, cancelable: true, touches: Array(touches).fill(t), changedTouches: [t] });
  el.dispatchEvent(e);
  return e;
};

describe("useTouchDragRelay", () => {
  const onMove = vi.fn((e: Event) => e.preventDefault());
  const onEnd = vi.fn();
  afterEach(() => {
    window.removeEventListener("touchmove", onMove);
    window.removeEventListener("touchend", onEnd);
    vi.clearAllMocks();
    cleanup();
  });

  const setup = (id: string) => {
    render(<Board />);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    const el = document.getElementById(id)!;
    fire(el, "touchstart");
    return el;
  };

  it("com o card na página, o toque chega uma vez só", () => {
    const el = setup("card");
    fire(el, "touchmove");
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it("com o card fora da página, repassa o movimento, segura a rolagem e encerra", () => {
    const el = setup("card");
    const solto = el.cloneNode(true);
    el.replaceWith(solto);
    expect(fire(el, "touchmove").defaultPrevented).toBe(true);
    expect(onMove).toHaveBeenCalledTimes(1);
    fire(el, "touchend", 0);
    expect(onEnd).toHaveBeenCalledTimes(1);
    fire(el, "touchmove");
    expect(onMove).toHaveBeenCalledTimes(1);
    solto.parentNode!.replaceChild(el, solto);
  });

  it("não mexe em toque de fora do quadro", () => {
    const el = setup("fora");
    const pai = el.parentNode!;
    el.remove();
    fire(el, "touchmove");
    expect(onMove).not.toHaveBeenCalled();
    pai.appendChild(el);
  });
});
