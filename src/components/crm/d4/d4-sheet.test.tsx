// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { D4Sheet } from "./d4-sheet";

function Host({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Mais
      </button>
      {open ? (
        <D4Sheet
          title="Mais"
          onClose={() => {
            onClose?.();
            setOpen(false);
          }}
        >
          <a className="d4-tile-link" href="#x">
            Item
          </a>
        </D4Sheet>
      ) : null}
    </>
  );
}

afterEach(cleanup);

describe("D4Sheet", () => {
  it("leva o foco para dentro ao abrir e devolve a quem abriu ao fechar com Esc", () => {
    const onClose = vi.fn();
    render(<Host onClose={onClose} />);
    const opener = screen.getByRole("button", { name: "Mais" });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("dialog", { name: "Mais" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("dialog", { name: "Mais" })); // foco na própria folha, sem anel
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("voltar (Android/navegador) fecha a folha; fechar pelo X tira a entrada que a folha empilhou", async () => {
    const onClose = vi.fn();
    render(<Host onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Mais" }));
    expect((window.history.state as { d4Sheet?: string }).d4Sheet).toBeTruthy();
    // voltar: o navegador tira a entrada e avisa por popstate
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();

    // fechar pelo X: a folha chama history.back() para não deixar a entrada sobrando
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    fireEvent.click(screen.getByRole("button", { name: "Mais" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Fechar" }).find((b) => b.className === "d4-sheet-close")!);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 5));
    });
    expect(back).toHaveBeenCalledTimes(1);
    back.mockRestore();
  });
});
