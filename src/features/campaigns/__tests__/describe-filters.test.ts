import { describe, expect, it } from "vitest";

import { describeFilters } from "../describe-filters";

const opts = {
  tags: [
    { id: "t1", name: "VIP" },
    { id: "t2", name: "Lead quente" },
  ],
  pipelines: [{ id: "p1", name: "Vendas", stages: [{ id: "s1", name: "Proposta" }] }],
  users: [{ id: "u1", name: "Marina" }],
};

describe("describeFilters", () => {
  it("sem filtros: todos os contatos", () => {
    expect(describeFilters({}, opts)).toBe("Todos os contatos");
    expect(describeFilters(null)).toBe("Todos os contatos");
  });

  it("usa os nomes das opções e o telefone", () => {
    expect(
      describeFilters(
        {
          tagIds: ["t1", "t2"],
          dealOwnerId: "u1",
          pipelineId: "p1",
          stageIds: ["s1"],
          lifecycleStage: "LEAD",
          createdAfter: "2026-12-01",
          hasPhone: true,
        },
        opts,
      ),
    ).toBe(
      "Tags: VIP, Lead quente · Responsável: Marina · Pipeline: Vendas · Etapas: Proposta · Estágio: Lead · Criados desde 01/12/2026 · Com telefone",
    );
  });

  it("id desconhecido nunca aparece cru", () => {
    const s = describeFilters(
      { tagIds: ["x9", "y8"], dealOwnerId: "u404", pipelineId: "p404", stageIds: ["z"] },
      opts,
    );
    expect(s).toBe("Tags: 2 tags · Responsável definido · Um pipeline · Etapas: 1 etapa");
    expect(s).not.toMatch(/x9|y8|u404|p404/);
    expect(describeFilters({ tagIds: ["t1", "x9"] }, opts)).toBe("Tags: VIP e +1");
  });

  it("tolera filtros de segmento com campos extras ou de tipo errado", () => {
    expect(describeFilters({ dealStatus: "WON", search: " ana ", tagIds: "x", hasPhone: false }, opts)).toBe(
      "Negócio ganho · Busca “ana”",
    );
  });
});
