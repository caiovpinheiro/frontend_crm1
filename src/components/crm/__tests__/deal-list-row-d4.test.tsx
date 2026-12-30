/** @vitest-environment jsdom */
/**
 * Linha da Lista D4 com ações (protótipo `.b-tbl-deals`): o link do negócio é
 * a camada de clique da linha, sem nada interativo dentro; pílulas e "⋯" ficam
 * ao lado, numa coluna "Ações" de 64 px, e o "⋯" abre os menus da linha.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));
vi.mock("next/link", () => ({
  default: ({ children, href, prefetch: _p, ...rest }: { children?: React.ReactNode; href: string; prefetch?: boolean }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { DealListTable, type DealListRow, type DealListRowActionsD4 } from "../deal-list-table";

afterEach(() => {
  cleanup();
  ui.d4 = true;
});

const deal: DealListRow = {
  id: "d1",
  number: 7,
  dealTitle: "Implantação CRM Acme",
  contactName: "Ana Beatriz",
  contactInitials: "AB",
  avatarColor: "#123456",
  value: "R$ 48.000",
  stageName: "Proposta",
  stageColor: "#aa00aa",
  stageId: "st-3",
  ownerName: "Gestor",
  createdAt: "02/12",
  lastInteractionAt: null,
  status: "OPEN",
};

const actions: DealListRowActionsD4 = {
  stage: (d, { openRequest }) => <button type="button">etapa {d.stageName} #{openRequest}</button>,
  owner: (d, { openRequest }) => <button type="button">dono {d.ownerName} #{openRequest}</button>,
  more: (_d, { onMoveStage, onChangeOwner }) => (
    <>
      <button type="button" onClick={onMoveStage}>mover</button>
      <button type="button" onClick={onChangeOwner}>trocar</button>
    </>
  ),
};

describe("DealListTable D4 — ações na linha", () => {
  it("link como camada da linha, sem controles dentro, e coluna Ações de 64 px", () => {
    const { container } = render(<DealListTable deals={[deal]} d4Actions={actions} />);
    const row = container.querySelector('[data-d4-part="list-row"]')!;
    const hit = row.querySelector("a.d4-dl-hit")!;
    expect(hit.getAttribute("href")).toBe("/pipeline?deal=7");
    expect(hit.getAttribute("aria-label")).toBe("Abrir negócio Implantação CRM Acme");
    expect(hit.children).toHaveLength(0);
    expect(row.querySelector("a button, a input")).toBeNull();
    expect(row.querySelector('[data-d4-col="actions"]')).not.toBeNull();
    expect(container.querySelector('[data-d4-col="actions"] .d4-sr')?.textContent).toBe("Ações");
    const style = (container.querySelector(".d4-dl > *") as HTMLElement).getAttribute("style") ?? "";
    for (const v of ["--d4-dl-cols:", "--d4-dl-cols-lg:", "--d4-dl-cols-md:", "--d4-dl-cols-sm:"]) {
      expect(style.split(v)[1]?.split(";")[0]).toMatch(/ 64px$/);
    }
  });

  it("o \"⋯\" pede a abertura do menu da etapa e do responsável da própria linha", () => {
    render(<DealListTable deals={[deal]} d4Actions={actions} />);
    expect(screen.getByText("etapa Proposta #0")).toBeTruthy();
    fireEvent.click(screen.getByText("mover"));
    expect(screen.getByText("etapa Proposta #1")).toBeTruthy();
    fireEvent.click(screen.getByText("trocar"));
    fireEvent.click(screen.getByText("trocar"));
    expect(screen.getByText("dono Gestor #2")).toBeTruthy();
  });

  it("a seleção continua fora do link", () => {
    const onSelectionChange = vi.fn();
    const { container } = render(
      <DealListTable deals={[deal]} d4Actions={actions} onSelectionChange={onSelectionChange} selectedIds={new Set()} />,
    );
    const box = container.querySelector('.d4-dl-check [role="checkbox"], .d4-dl-check input, .d4-dl-check button') as HTMLElement;
    expect(box.closest("a")).toBeNull();
    fireEvent.click(box);
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["d1"]));
  });

  it("é sempre a mesma linha, mesmo com \"Tabela\" guardada em outra lista", () => {
    const { container } = render(<DealListTable deals={[deal]} d4Actions={actions} view="tabela" />);
    const row = container.querySelector('[data-d4-part="list-row"]')!;
    expect(row.querySelector("a.d4-dl-hit")).not.toBeNull();
    expect(container.querySelector(".d4-dl > :first-child")?.getAttribute("style")).toContain("--d4-dl-cols:");
  });

  it("tags em célula própria da linha, com \"+N\" e o botão das tags", () => {
    const tags = ["a", "b", "c"].map((id) => ({ id, name: `Tag ${id}`, color: "azul" }));
    const { container } = render(
      <DealListTable
        deals={[{ ...deal, tags }]}
        d4Actions={{ ...actions, tags: () => <button type="button">editar tags</button> }}
      />,
    );
    const row = container.querySelector('[data-d4-part="list-row"]')!;
    expect(row.querySelector('[data-d4-col="dealTitle"] .d4-dl-tags')).toBeNull();
    const cell = row.querySelector('[data-d4-col="dealTitle"] + [data-d4-col="tags"]')!;
    expect(cell.querySelectorAll(".d4-tag")).toHaveLength(2);
    expect(cell.querySelector(".d4-dl-more")?.textContent).toBe("+1 tags");
    expect(cell.querySelector(".d4-dl-more-one")?.textContent).toBe("+2 tags");
    expect(cell.querySelector("button")?.textContent).toBe("editar tags");
    // cabeçalho com a mesma ordem de colunas da linha
    expect(container.querySelector('.d4-dl > :first-child > [data-d4-col="tags"]')?.textContent).toBe("Tags");
  });

  it("sem ações: sem coluna Ações e etapa só de leitura", () => {
    const { container } = render(<DealListTable deals={[deal]} />);
    expect(container.querySelector('[data-d4-col="actions"]')).toBeNull();
    expect(container.querySelector('[data-d4-part="list-row"] [data-d4-col="stageName"] button')).toBeNull();
  });

  it("interface atual: ignora as ações e mantém o link com as células", () => {
    ui.d4 = false;
    const { container } = render(<DealListTable deals={[deal]} d4Actions={actions} />);
    expect(container.querySelector(".d4-dl-hit")).toBeNull();
    expect(container.querySelector('[data-d4-col="actions"]')).toBeNull();
    expect(screen.queryByText(/etapa Proposta/)).toBeNull();
    expect(container.querySelector("a")?.textContent).toContain("Implantação CRM Acme");
  });
});
