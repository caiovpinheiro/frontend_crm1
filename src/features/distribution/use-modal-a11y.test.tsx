/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { useModalA11y } from "./use-modal-a11y";

function Panel({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useModalA11y(ref);
  return (
    <div ref={ref} role="dialog" tabIndex={-1}>
      <input aria-label="primeiro" />
      <button type="button" onClick={onClose}>
        fechar
      </button>
    </div>
  );
}

function Host() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        abrir
      </button>
      {open ? <Panel onClose={() => setOpen(false)} /> : null}
    </>
  );
}

afterEach(() => cleanup());

describe("useModalA11y", () => {
  it("leva o foco para dentro, prende o Tab e devolve o foco a quem abriu", () => {
    render(<Host />);
    const opener = screen.getByRole("button", { name: "abrir" });
    opener.focus();
    fireEvent.click(opener);
    const input = screen.getByLabelText("primeiro");
    const close = screen.getByRole("button", { name: "fechar" });
    expect(document.activeElement).toBe(input);

    close.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(input);
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(close);

    fireEvent.click(close);
    expect(document.activeElement).toBe(opener);
  });
});
