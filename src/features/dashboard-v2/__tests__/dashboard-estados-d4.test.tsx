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
import { PainelBlockError, PainelKpiSkeleton, PainelSkeleton } from "@/components/crm/dashboard/painel-block";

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

describe("Dashboard: cards carregando", () => {
  afterEach(() => document.documentElement.classList.remove("ui-d4"));

  it("na nova interface, cartão branco com linhas cinza, na mesma altura", () => {
    document.documentElement.classList.add("ui-d4");
    const { container } = render(<PainelKpiSkeleton />);
    const cards = container.querySelectorAll(".d4-dz-sk");
    expect(cards).toHaveLength(5);
    cards.forEach((c) => {
      expect(c.classList.contains("h-[72px]")).toBe(true);
      expect(c.querySelectorAll(".d4-skel")).toHaveLength(3);
    });
    expect(container.querySelector(".animate-pulse")).toBeNull();
  });

  it("card ainda sem resposta ('omitido') usa o mesmo desenho, sem erro nem botão", () => {
    document.documentElement.classList.add("ui-d4");
    const { container } = render(<PainelBlockError message="omitido" onRetry={vi.fn()} />);
    expect(container.querySelector(".d4-dz-sk .d4-skel")).not.toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("na interface atual nada muda", () => {
    const { container } = render(<PainelSkeleton className="min-h-32" />);
    expect(container.innerHTML).toBe(
      '<div class="rounded-xl border border-border animate-pulse bg-secondary/40 min-h-32"></div>',
    );
  });
});
