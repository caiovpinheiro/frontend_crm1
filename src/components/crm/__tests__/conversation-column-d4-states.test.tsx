/** @vitest-environment jsdom */
/**
 * Estados vazios da lista da Inbox na nova interface (protótipo d4-q1.js
 * `listHtml` e d4.html `cvList`): nenhuma fila marcada, busca sem resultado,
 * filtros sem resultado e fila vazia. A interface clássica segue com o texto
 * simples de antes.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ConversationColumn } from "../conversation-column";
import { TooltipProvider } from "@/components/ui/tooltip";
import { UI_D4_CLASS } from "@/lib/ui-variant";

type Props = React.ComponentProps<typeof ConversationColumn>;

function mount(over: Partial<Props> = {}) {
  return render(
    <TooltipProvider>
      <ConversationColumn
        conversations={[]}
        tabsOverride={[{ id: "esperando", label: "Cliente respondeu" }]}
        selectedTabIds={["esperando"]}
        hideSearch
        {...over}
      />
    </TooltipProvider>,
  );
}

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove(UI_D4_CLASS);
});

describe("ConversationColumn D4 — estados", () => {
  beforeEach(() => document.documentElement.classList.add(UI_D4_CLASS));

  it("fila vazia (sucesso)", () => {
    mount();
    expect(screen.getByRole("heading", { name: "Fila vazia" })).toBeTruthy();
    expect(screen.getByText("Nenhuma conversa nesta fila agora.")).toBeTruthy();
    expect(document.querySelector(".d4-state")?.getAttribute("data-d4-kind")).toBe("success");
  });

  it("busca sem resultado: cita o termo e limpa a busca", () => {
    const onClearSearch = vi.fn();
    mount({ d4Empty: { query: " kato ", onClearSearch } });
    expect(screen.getByRole("heading", { name: "Nenhuma conversa para “kato”" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Limpar busca" }));
    expect(onClearSearch).toHaveBeenCalledTimes(1);
  });

  it("filtros sem resultado: botão Limpar filtros", () => {
    const onClearFilters = vi.fn();
    mount({ d4Empty: { filtered: true, onClearFilters } });
    expect(screen.getByRole("heading", { name: "Nenhuma conversa com esses filtros" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(onClearFilters).toHaveBeenCalledTimes(1);
  });

  it.each([["uma fila", ["esperando"]], ["várias filas", ["esperando", "entrada"]]])(
    "falhou sem dado (%s): estado de erro no lugar da fila vazia, e Tentar de novo",
    (_n, selectedTabIds) => {
      const onRetry = vi.fn();
      mount({ selectedTabIds, d4Empty: { query: "kato", failure: { error: new Error("P2024"), onRetry } } });
      expect(screen.getByRole("alert").textContent).toContain("Não foi possível atualizar");
      expect(screen.queryByText(/Fila vazia|Nenhuma conversa/)).toBeNull();
      expect(document.body.textContent).not.toContain("P2024");
      fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
      expect(onRetry).toHaveBeenCalledTimes(1);
    },
  );

  it("403: sem acesso à Inbox", () => {
    mount({ d4Empty: { failure: { error: Object.assign(new Error("x"), { status: 403 }), onRetry: vi.fn() } } });
    expect(screen.getByRole("heading", { name: "Você não tem acesso à Inbox" })).toBeTruthy();
  });

  it("nenhuma fila marcada: Ver todas as conversas marca Todas", () => {
    const onToggleTab = vi.fn();
    mount({ selectedTabIds: [], onToggleTab });
    expect(screen.getByRole("heading", { name: "Nenhuma fila marcada" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ver todas as conversas" }));
    expect(onToggleTab).toHaveBeenCalledWith("todos");
  });
});

describe("ConversationColumn clássica — sem mudança", () => {
  it("lista vazia mantém o texto simples", () => {
    mount({ d4Empty: { query: "kato", failure: { error: new Error("x"), onRetry: vi.fn() } } });
    expect(screen.getByText("Nenhuma conversa encontrada.")).toBeTruthy();
    expect(document.querySelector(".d4-state")).toBeNull();
  });
});
