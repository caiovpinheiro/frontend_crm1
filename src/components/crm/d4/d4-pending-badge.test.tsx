/** @vitest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { D4PendingBadge } from "./d4-pending-badge";

describe("D4PendingBadge", () => {
  afterEach(cleanup);

  it("é o selo laranja com ponto, com a explicação na dica", () => {
    render(<D4PendingBadge title="Dado pendente: o motivo" />);
    const badge = screen.getByText("Dado pendente");
    expect(badge.classList.contains("d4-badge")).toBe(true);
    expect(badge.getAttribute("data-d4-tone")).toBe("warning");
    expect(badge.getAttribute("title")).toBe("Dado pendente: o motivo");
    // O ponto vem do CSS de `.d4-badge`, que o esconde quando há ícone.
    expect(badge.querySelector("svg")).toBeNull();
    expect(badge.hasAttribute("data-d4-mobile")).toBe(false);
  });

  it("aceita outro texto e a versão só do celular", () => {
    render(<D4PendingBadge title="motivo" text="Cobrança: dado pendente" mobileOnly />);
    expect(screen.getByText("Cobrança: dado pendente").hasAttribute("data-d4-mobile")).toBe(true);
  });
});
