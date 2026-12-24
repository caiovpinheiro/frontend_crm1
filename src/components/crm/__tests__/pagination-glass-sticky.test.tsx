/** @vitest-environment jsdom */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { PaginationGlass } from "../pagination-glass";

afterEach(cleanup);

const base = { variant: "d4" as const, total: 48, entityLabel: "contatos", page: 1, lastPage: 2, perPage: 25 };

describe("PaginationGlass D4: sticky", () => {
  it("sem a opção, continua como hoje (sem marca de fluxo)", () => {
    const { container } = render(<PaginationGlass {...base} />);
    expect(container.querySelector(".d4-lp-foot")?.hasAttribute("data-d4-sticky")).toBe(false);
  });

  it("sticky={false} marca o rodapé para ficar no fluxo", () => {
    const { container } = render(<PaginationGlass {...base} sticky={false} />);
    expect(container.querySelector(".d4-lp-foot")?.getAttribute("data-d4-sticky")).toBe("off");
  });
});
