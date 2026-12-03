/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PendingMediaChips } from "../pending-attachments";

afterEach(() => {
  cleanup();
});

describe("Visualizar grade na barra de anexo", () => {
  it("grade: link abre o arquivo em nova aba sem tirar o anexo", () => {
    const setList = vi.fn();
    render(
      <PendingMediaChips
        pendingMediaList={[
          { url: "https://x/grade.pdf", name: "Grade.pdf", mimeType: "application/pdf", kind: "grade" },
        ]}
        setPendingMediaList={setList}
      />,
    );
    const link = screen.getByText("Visualizar grade").closest("a") as HTMLAnchorElement;
    expect(link.getAttribute("href")).toBe("https://x/grade.pdf");
    expect(link.target).toBe("_blank");
    fireEvent.click(link);
    expect(setList).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Remover anexo")).toBeTruthy();
  });

  it("anexo de modelo comum: sem Visualizar grade", () => {
    render(
      <PendingMediaChips
        pendingMediaList={[{ url: "https://x/a.pdf", name: "a.pdf" }]}
        setPendingMediaList={vi.fn()}
      />,
    );
    expect(screen.queryByText("Visualizar grade")).toBeNull();
  });
});
