/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { rowButtonProps } from "./row-button-props";

afterEach(cleanup);

describe("linha de lista pelo teclado", () => {
  it.each([
    ["clássica", undefined, "button"],
    ["nova", "Ana Costa", "group"],
  ])("na interface %s recebe foco e Enter abre", (_ui, label, role) => {
    const open = vi.fn();
    render(<div {...rowButtonProps(open, label)}>Ana Costa</div>);
    const row = screen.getByRole(role, { name: "Ana Costa" });
    row.focus();
    expect(document.activeElement).toBe(row);
    fireEvent.keyDown(row, { key: "Enter" });
    fireEvent.keyDown(row, { key: "a" });
    expect(open).toHaveBeenCalledTimes(1);
  });
});
