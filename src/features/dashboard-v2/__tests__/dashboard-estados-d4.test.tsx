/** @vitest-environment jsdom */
/**
 * Estados vazio e erro do Dashboard na nova interface, contra o protótipo.
 * Não há foto: a prévia local serve os painéis de mocks embutidos no bundle (sem chamada a /api),
 * então não dá para forçar vazio/erro sem alterar código de produção.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
}));

import { DashboardEmptyD4 } from "@/app/(app)/dashboard/_v2-client";
import { PainelBlockError } from "@/components/crm/dashboard/painel-block";

afterEach(cleanup);

describe("Dashboard D4: estados", () => {
  it("vazio igual ao protótipo (d4-dash.js view): título, texto e Adicionar card", () => {
    const onAdd = vi.fn();
    render(<DashboardEmptyD4 onAdd={onAdd} />);
    // Protótipo: state("empty", "layout-dashboard", "Nenhum card no painel", "Use Adicionar card para inserir gráficos prontos.", botão "Adicionar card")
    expect(screen.getByText("Nenhum card no painel")).toBeTruthy();
    expect(screen.getByText("Use Adicionar card para inserir gráficos prontos.")).toBeTruthy();
    const add = screen.getByRole("button", { name: "Adicionar card" });
    // O texto fora de <span>: no celular a regra geral `.d4-btn-primary > span` esconderia o nome.
    expect(add.querySelector("span")).toBeNull();
    fireEvent.click(add);
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it("erro de um card mostra a mensagem e 'Tentar de novo' (o protótipo não tem estado de erro no Dashboard)", () => {
    const retry = vi.fn();
    render(<PainelBlockError message="Erro ao carregar negócios" onRetry={retry} />);
    expect(screen.getByText("Erro ao carregar negócios")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Tentar de novo/ }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
