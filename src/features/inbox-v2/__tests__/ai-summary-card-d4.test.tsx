/** @vitest-environment jsdom */
/** Resumo do atendimento: cartão próprio na nova interface; a clássica segue igual. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));

import { AISummaryCard } from "@/features/inbox-v2/extras/ai-summary-card";

const TEXT = "Motivo: Curso de Administração\nResultado: Transferido\nPróximo passo: Retomar o contato";

afterEach(cleanup);

describe("AISummaryCard", () => {
  it("nova interface: fechado mostra uma linha; aberto mostra os itens e Copiar", () => {
    ui.d4 = true;
    const { container } = render(<AISummaryCard content={TEXT} time="19:35" senderName="Comercial" />);
    expect(container.querySelector(".d4-aisum-line")?.textContent).toBe("Curso de Administração → Transferido");
    expect(container.querySelector(".d4-aisum-meta")?.textContent).toBe("Comercial · 19:35");
    expect(screen.queryByRole("button", { name: "Copiar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Resumo do atendimento/ }));
    expect([...container.querySelectorAll("dt")].map((n) => n.textContent)).toEqual(["Motivo", "Resultado", "Próximo passo"]);
    expect(screen.getByRole("button", { name: "Copiar" })).toBeTruthy();
    expect(container.querySelector(".d4-aisum-line")).toBeNull();
  });

  it("clássica: sem nenhuma classe da nova interface", () => {
    ui.d4 = false;
    const { container } = render(<AISummaryCard content={TEXT} />);
    expect(container.innerHTML).not.toContain("d4-");
  });
});
