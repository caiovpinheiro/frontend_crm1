/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CardFieldsButtonD4 } from "../extras/pipeline-bar-tools-d4";

afterEach(cleanup);

describe("Campos do card (D4)", () => {
  it("linhas do protótipo; Campos personalizados desligada com o selo", () => {
    const onChange = vi.fn();
    render(<CardFieldsButtonD4 off={["tags"]} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /Campos do card/ }));
    const rows = [...document.querySelectorAll(".d4-pop-ck")];
    expect(rows.map((r) => r.querySelector("span")?.textContent)).toEqual([
      "Alertas e automação",
      "Última mensagem",
      "Produto e valor",
      "Próxima ação",
      "Campos personalizados",
      "Tags",
      "Responsável e dias na etapa",
    ]);
    expect((rows[4].querySelector("input") as HTMLInputElement).disabled).toBe(true);
    expect(rows[4].querySelector(".d4-badge")?.textContent).toBe("Dado pendente");
    // ✓ só nas linhas ligadas
    expect(rows[0].querySelector("svg")).toBeTruthy();
    expect(rows[5].querySelector("svg")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Tags" }));
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
