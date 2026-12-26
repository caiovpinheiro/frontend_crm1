/**
 * Lista do funil na nova interface (protótipo `.b-tbl-deals` e `.lp-foot`):
 * a tabela ocupa a largura com colunas fluidas e troca a grade por largura;
 * o rodapé D4 é opt-in. A interface atual segue com px fixos e o rodapé antigo.
 */
import { describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));
vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { DealListTable, type DealListRow } from "../deal-list-table";
import { PaginationGlass } from "../pagination-glass";
import { renderStatic } from "./chat-test-utils";

const deal: DealListRow = {
  id: "d1",
  number: 1,
  dealTitle: "Implantação CRM Acme",
  contactName: "Ana Beatriz",
  contactInitials: "AB",
  avatarColor: "#123456",
  value: "R$ 48.000",
  stageName: "Proposta",
  stageColor: "#aa00aa",
  ownerName: "Gestor",
  createdAt: "02/12",
  lastInteractionAt: null,
  status: "OPEN",
};

const styleOf = (html: string) => html.match(/class="[^"]*d4-dl[^"]*"[\s\S]*?style="([^"]*)"/)?.[1] ?? "";

describe("DealListTable D4", () => {
  it("colunas fluidas em variáveis, com as grades sem as colunas que o protótipo esconde", () => {
    ui.d4 = true;
    // Aba Todos: com a coluna Status (na aba Abertos ela não existe, como no protótipo).
    const html = renderStatic(<DealListTable deals={[deal]} statusTab="todos" />);
    expect(html).toMatch(/class="[^"]*\bd4-dl\b/);
    const style = styleOf(html);
    expect(style).toMatch(/--d4-dl-cols:52px minmax\(200px, \d+fr\)/);
    const tracks = (name: string) =>
      (style.match(new RegExp(`${name}:([^;]*)`))?.[1].match(/minmax/g) ?? []).length;
    expect(tracks("--d4-dl-cols")).toBe(8);
    const abertos = styleOf(renderStatic(<DealListTable deals={[deal]} statusTab="abertos" />));
    expect((abertos.match(/--d4-dl-cols:([^;]*)/)?.[1].match(/minmax/g) ?? []).length).toBe(7);
    expect(tracks("--d4-dl-cols-lg")).toBe(7);
    expect(tracks("--d4-dl-cols-md")).toBe(5);
    expect(tracks("--d4-dl-cols-sm")).toBe(4);
    expect(style).not.toContain("grid-template-columns");
    expect(html).toContain('data-d4-col="dealTitle"');
    expect(html).toContain('data-d4-col="lastInteractionAt"');
  });

  it("interface atual: px fixos, sem as marcas D4", () => {
    ui.d4 = false;
    const html = renderStatic(<DealListTable deals={[deal]} />);
    expect(html).not.toContain("d4-dl");
    expect(html).not.toContain("data-d4-col");
    expect(html).toMatch(/grid-template-columns:42px 240px/);
    ui.d4 = true;
  });
});

describe("PaginationGlass variant d4", () => {
  const base = { total: 9, entityLabel: "negócios", entitySingular: "negócio", page: 1, lastPage: 1, perPage: 25, onPerPageChange: () => {}, perPageOptions: [25, 50, 100, 1000] };

  it("contagem, itens por página e página X de Y", () => {
    const html = renderStatic(<PaginationGlass {...base} variant="d4" />);
    expect(html).toContain('class="d4-lp-foot');
    expect(html).toContain("<strong>1–9</strong> de 9 negócios");
    expect(html).toContain("Itens por página");
    // Itens por página: a Escolha da D4 (mostra o valor atual; as opções abrem na camada).
    expect(html).toContain('role="combobox" aria-label="Itens por página"');
    expect(html).toContain('<span class="d4-sel-t">25</span>');
    expect(html).toContain('aria-label="Páginas"');
    expect(html).toContain("Página 1 de 1");
    expect((html.match(/disabled=""/g) ?? []).length).toBe(2);
  });

  it("singular, página do meio e lista vazia", () => {
    expect(renderStatic(<PaginationGlass {...base} total={1} variant="d4" />)).toContain("<strong>1–1</strong> de 1 negócio<");
    const mid = renderStatic(
      <PaginationGlass {...base} total={60} page={2} lastPage={3} canPrev canNext variant="d4" />,
    );
    expect(mid).toContain("<strong>26–50</strong> de 60 negócios");
    expect(mid).not.toContain('disabled=""');
    expect(renderStatic(<PaginationGlass {...base} total={0} variant="d4" />)).toContain("0 negócios");
  });

  it("sem a variante, o rodapé atual não muda", () => {
    const html = renderStatic(<PaginationGlass {...base} />);
    expect(html).not.toContain("d4-lp");
    expect(html).toContain("Por página");
  });
});
