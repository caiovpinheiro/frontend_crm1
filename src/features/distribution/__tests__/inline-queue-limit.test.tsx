/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mutate = vi.fn();
vi.mock("@/features/distribution/hooks", () => ({
  useUpdateResponsible: () => ({ mutate, isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { InlineQueueLimit } from "../inline-queue-limit";

beforeEach(() => {
  mutate.mockReset();
});
afterEach(() => cleanup());

describe("InlineQueueLimit", () => {
  it("acompanha o valor real quando não está em foco", () => {
    const { rerender } = render(<InlineQueueLimit userId="u1" value={5} canEdit />);
    const input = screen.getByLabelText("Limite de fila") as HTMLInputElement;
    expect(input.value).toBe("5");
    rerender(<InlineQueueLimit userId="u1" value={7} canEdit />);
    expect(input.value).toBe("7");
  });

  it("não sobrescreve o que a pessoa digita enquanto o campo está em foco", () => {
    const { rerender } = render(<InlineQueueLimit userId="u1" value={5} canEdit />);
    const input = screen.getByLabelText("Limite de fila") as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "9" } });
    rerender(<InlineQueueLimit userId="u1" value={6} canEdit />);
    expect(input.value).toBe("9");
  });

  it("grava ao sair do campo e só se o valor mudou", () => {
    render(<InlineQueueLimit userId="u1" value={5} canEdit />);
    const input = screen.getByLabelText("Limite de fila") as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.blur(input);
    expect(mutate).not.toHaveBeenCalled();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "8" } });
    fireEvent.blur(input);
    expect(mutate).toHaveBeenCalledWith({ userId: "u1", input: { queueLimit: 8 } }, expect.any(Object));
  });

  it("Esc devolve o valor real", () => {
    render(<InlineQueueLimit userId="u1" value={5} canEdit />);
    const input = screen.getByLabelText("Limite de fila") as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "12" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input.value).toBe("5");
  });
});
