/** @vitest-environment jsdom */
/** PageHeader, SectionHeader e SearchFilterBar na interface CLÁSSICA: sem nada da D4. */
import { cleanup, render } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));
vi.mock("next/link", () => ({ default: (p: React.ComponentProps<"a">) => <a {...p} /> }));
vi.mock("@/hooks/use-media-query", () => ({ useIsMobile: () => false, useMediaQuery: () => false }));

import { PageHeader } from "./page-header";
import { SearchFilterBar } from "./search-filter-bar";
import { SectionHeader } from "./section-header";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
afterEach(cleanup);

describe("clássica", () => {
  it("PageHeader mantém o título 22px, o ícone e o marcador de cabeçalho fixo", () => {
    const { container } = render(
      <PageHeader icon={<i data-testid="ic" />} title="Contatos" back={{ href: "/x", label: "Início" }} center={<input aria-label="b" />} actions={<button>Novo</button>} />,
    );
    expect(container.querySelector("[data-sticky-page-header]")).toBeTruthy();
    expect(container.querySelector('[role="heading"][aria-level="1"]')?.textContent).toBe("Contatos");
    expect(container.querySelector('[data-testid="ic"]')).toBeTruthy();
    expect(container.querySelector('a[aria-label="Voltar para Início"]')).toBeTruthy();
    expect(container.innerHTML).not.toContain("d4-");
  });
  it("SectionHeader mantém o botão Menu e a pílula de busca", () => {
    const { container, getByLabelText } = render(<SectionHeader icon={<i />} title="Empresas" />);
    expect(getByLabelText("Menu")).toBeTruthy();
    expect(container.querySelector("header.flex.flex-col.gap-2")).toBeTruthy();
    expect(container.querySelector("input[type=search]")).toBeTruthy();
    expect(container.innerHTML).not.toContain("d4-");
  });
  it("SearchFilterBar sem variant segue em vidro, com chips dentro da pílula", () => {
    const { container, queryByText } = render(
      <SearchFilterBar value="" onChange={() => {}} chips={[{ id: "a", title: "Status", count: 1, onRemove: () => {} }]} onClearChips={() => {}} />,
    );
    expect(container.querySelector(".rounded-full")).toBeTruthy();
    expect(container.innerHTML).not.toContain("d4-");
    expect(queryByText("Limpar tudo")).toBeNull();
  });
});
