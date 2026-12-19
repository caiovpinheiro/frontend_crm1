/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ColumnResizer, liveGridVar } from "@/components/crm/column-resizer";

const live = liveGridVar("--rs-x");
const frame = () => act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));

function setup(onChange: (px: number) => void) {
  Element.prototype.setPointerCapture = () => {};
  render(
    <div data-resize-grid="" data-testid="grade">
      <ColumnResizer value={300} onChange={onChange} onLive={live} min={200} max={400} />
    </div>,
  );
  fireEvent.pointerDown(screen.getByRole("button"), { clientX: 100 });
  return screen.getByTestId("grade");
}

describe("ColumnResizer ao vivo", () => {
  afterEach(cleanup);

  it("move só a grade durante o arrasto e grava uma vez ao soltar", async () => {
    const onChange = vi.fn();
    const grade = setup(onChange);
    fireEvent.pointerMove(document, { clientX: 120 });
    fireEvent.pointerMove(document, { clientX: 150 });
    await frame();
    expect(grade.style.getPropertyValue("--rs-x")).toBe("350px");
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerMove(document, { clientX: 900 });
    fireEvent.pointerUp(document);
    expect(onChange.mock.calls).toEqual([[400]]);
    expect(grade.style.getPropertyValue("--rs-x")).toBe("");
  });

  it("clicar sem arrastar não grava largura", () => {
    const onChange = vi.fn();
    setup(onChange);
    fireEvent.pointerUp(document);
    expect(onChange).not.toHaveBeenCalled();
  });
});
