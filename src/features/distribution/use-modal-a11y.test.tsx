/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useModalA11y } from "./use-modal-a11y";

function Panel({ onClose, enabled = true }: { onClose: () => void; enabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useModalA11y(ref, enabled);
  return (
    <div ref={ref} role="dialog" tabIndex={-1}>
      <input aria-label="primeiro" />
      <button type="button" onClick={onClose}>
        fechar
      </button>
    </div>
  );
}

function Host({ enabled = true }: { enabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        abrir
      </button>
      {open ? <Panel enabled={enabled} onClose={() => setOpen(false)} /> : null}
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

  it("achado 17: desligado (interface atual) não mexe no foco nem prende o Tab", () => {
    render(<Host enabled={false} />);
    const opener = screen.getByRole("button", { name: "abrir" });
    opener.focus();
    fireEvent.click(opener);
    expect(document.activeElement).toBe(opener);
    const close = screen.getByRole("button", { name: "fechar" });
    close.focus();
    const prevented = !fireEvent.keyDown(document, { key: "Tab" });
    expect(prevented).toBe(false);
  });

  it("achado 13: no celular (toque) o foco vai para o painel, não para o primeiro campo", () => {
    const original = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((q: string) => ({ matches: q === "(pointer: coarse)", media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as never;
    try {
      render(<Host />);
      const opener = screen.getByRole("button", { name: "abrir" });
      opener.focus();
      fireEvent.click(opener);
      expect(document.activeElement).toBe(screen.getByRole("dialog"));
    } finally {
      window.matchMedia = original;
    }
  });
});
