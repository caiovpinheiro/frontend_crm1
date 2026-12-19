/** @vitest-environment jsdom */
/** Dialog: na D4 o Esc fecha mesmo sem clique antes e o título dá nome ao diálogo; na interface atual nada muda. */
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));

import { Dialog, DialogContent, DialogTitle } from "./dialog";

afterEach(() => cleanup());

const setup = () => {
  const onOpenChange = vi.fn();
  render(
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Título</DialogTitle>
      </DialogContent>
    </Dialog>,
  );
  return { onOpenChange, dlg: document.querySelector("dialog")! };
};
const esc = (dlg: HTMLElement) => {
  act(() => {
    fireEvent.keyDown(window, { key: "Escape" });
    dlg.dispatchEvent(new Event("cancel", { cancelable: true, bubbles: false }));
  });
};

describe("Dialog", () => {
  it("D4: Esc fecha sem clique antes e o diálogo ganha nome pelo título", () => {
    h.d4 = true;
    const { onOpenChange, dlg } = setup();
    expect(dlg.getAttribute("aria-labelledby")).toBe(dlg.querySelector("h2")!.id);
    esc(dlg);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("interface atual: sem nome extra e o Esc segue esperando o primeiro clique", () => {
    h.d4 = false;
    const { onOpenChange, dlg } = setup();
    expect(dlg.hasAttribute("aria-labelledby")).toBe(false);
    esc(dlg);
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
