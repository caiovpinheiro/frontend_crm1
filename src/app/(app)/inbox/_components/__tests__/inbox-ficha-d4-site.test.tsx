/** @vitest-environment jsdom */
/**
 * "No site agora" na ficha D4: recolhido por padrão com o resumo (tela atual +
 * quando) e, aberto, no máximo 3 "Últimos eventos".
 */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { WebchatSitePanelData } from "@/features/inbox-v2/webchat-site-panel/model";

import { siteSummaryD4, WebchatSitePanelViewD4 } from "../inbox-ficha-d4";

const DIA = 864e5;
const agora = Date.parse("2026-12-22T12:00:00Z");
const data: WebchatSitePanelData = {
  available: true,
  contactId: "ct1",
  channelId: "ch1",
  labels: { tela: "Tela" },
  context: { state: { curso: "Administração", tela: "Meu Semestre" }, updatedAt: new Date(agora - 2 * DIA).toISOString() },
  events: [0, 1, 2, 3, 4].map((i) => ({
    id: `ev${i}`,
    name: `evento_${i}`,
    data: null,
    important: false,
    occurredAt: new Date(agora - (2 + i) * DIA).toISOString(),
  })),
};

afterEach(() => cleanup());

describe("WebchatSitePanelViewD4", () => {
  it("resumo: a tela atual (chave conhecida antes da primeira) e há quanto tempo", () => {
    expect(siteSummaryD4(data, agora)).toBe("Meu Semestre · há 2 dias");
    expect(siteSummaryD4({ ...data, context: { state: { produto: "X" }, updatedAt: data.context!.updatedAt } }, agora)).toBe(
      "X · há 2 dias",
    );
    expect(siteSummaryD4({ ...data, context: null }, agora)).toBe("evento_0 · há 2 dias");
  });

  it("começa recolhido só com o resumo; aberto mostra no máximo 3 eventos", () => {
    render(<WebchatSitePanelViewD4 data={data} now={agora} />);
    const bloco = screen.getByRole("region", { name: "No site agora" });
    expect(bloco.querySelector(".d4-ficha-sum")?.textContent).toBe("Meu Semestre · há 2 dias");
    expect(bloco.querySelector(".d4-ficha-c")).toBeNull();
    fireEvent.click(within(bloco).getByRole("button", { name: /No site agora/ }));
    const lista = within(bloco).getByRole("list", { name: "Últimos eventos no site" });
    expect(within(lista).getAllByRole("listitem")).toHaveLength(3);
  });

  it("sem nada do site, não aparece", () => {
    const { container } = render(
      <WebchatSitePanelViewD4 data={{ ...data, context: null, events: [] }} now={agora} />,
    );
    expect(container.innerHTML).toBe("");
  });
});
