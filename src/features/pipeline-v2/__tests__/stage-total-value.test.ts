/**
 * Valor da etapa inteira (backend #449, `stages[].totalValue`): a D4 usa no
 * total da coluna e no "em aberto"; sem o campo, a soma dos cards carregados.
 * A clássica segue com `total` (soma dos carregados).
 */
import { describe, expect, it } from "vitest";

import type { BoardColumnPageDto, BoardStageDto } from "../api";
import { stageTotalValue, toKanbanColumn } from "../adapters";
import { appendBoardColumnPages } from "../board-column-paging";

function stage(over: Partial<BoardStageDto> = {}): BoardStageDto {
  return {
    id: "st-1",
    name: "Lead",
    color: "#3b82f6",
    position: 0,
    winProbability: 10,
    rottingDays: 7,
    totalCount: 9028,
    deals: [
      { id: "d1", value: 150 },
      { id: "d2", value: "138.78" },
    ],
    ...over,
  } as unknown as BoardStageDto;
}

describe("stageTotalValue", () => {
  it("usa o totalValue do backend quando vem", () => {
    expect(stageTotalValue(stage({ totalValue: 3_254_000 }))).toBe(3_254_000);
  });

  it("sem o campo, soma os cards carregados", () => {
    expect(stageTotalValue(stage())).toBeCloseTo(288.78);
  });

  it("toKanbanColumn: totalValue (D4) da etapa inteira; total (clássica) dos carregados", () => {
    const col = toKanbanColumn(stage({ totalValue: 3_254_000 }));
    expect(col.totalValue).toBe(3_254_000);
    expect(col.total).toContain("288,78");
  });

  it("carregar mais (POST /board/columns) atualiza o totalValue da etapa", () => {
    const page = {
      stageId: "st-1",
      deals: [{ id: "d3", value: 10 }],
      totalCount: 9029,
      totalValue: 3_254_010,
      hasMore: true,
      nextCursor: "c2",
    } as unknown as BoardColumnPageDto;
    const out = appendBoardColumnPages([stage({ totalValue: 3_254_000 })], [page]);
    expect(out?.[0].totalValue).toBe(3_254_010);
    const old = appendBoardColumnPages(
      [stage({ totalValue: 3_254_000 })],
      [{ ...page, totalValue: undefined }],
    );
    expect(old?.[0].totalValue).toBe(3_254_000);
  });
});
