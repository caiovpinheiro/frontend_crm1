/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock("@/lib/composer-insert", () => ({ insertComposerSequence: h.insert }));

import { SendGradeButton } from "../send-grade-button";
import type { DealProductItem } from "../shared";

const base: DealProductItem = {
  id: "i1",
  productId: "p1",
  productName: "Administração",
  productSku: null,
  unit: "un",
  productKind: "COURSE",
  quantity: 1,
  unitPrice: 100,
  discount: 0,
  total: 100,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Enviar grade", () => {
  it("com grade: habilitado e insere só o arquivo, sem productId", () => {
    render(
      <SendGradeButton
        item={{
          ...base,
          grade: { url: "https://x/grade.pdf", fileName: "grade.pdf", mimeType: "application/pdf" },
        }}
      />,
    );
    const btn = screen.getByText("Enviar grade").closest("button") as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
    fireEvent.click(btn);
    expect(h.insert).toHaveBeenCalledWith([
      {
        text: "",
        media: [
          { url: "https://x/grade.pdf", name: "grade.pdf", mimeType: "application/pdf", sendBeforeText: false, kind: "grade" },
        ],
      },
    ]);
  });

  it("sem grade: desabilitado com aviso", () => {
    render(<SendGradeButton item={{ ...base, grade: null }} />);
    const btn = screen.getByText("Enviar grade").closest("button") as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(btn.title).toBe("Curso sem grade cadastrada");
    fireEvent.click(btn);
    expect(h.insert).not.toHaveBeenCalled();
  });
});
