/** Nota interna conta como última interação: a aba Lista recarrega após salvar. */
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { dealsListKey, refreshDealsListAfterNote } from "../use-deals-list";

describe("refreshDealsListAfterNote", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("invalida a lista depois do atraso e não mexe em outras consultas", () => {
    const qc = new QueryClient();
    const list = dealsListKey({ pipelineId: "p1", sort: "lastInteraction:desc", page: 1, perPage: 25 });
    qc.setQueryData(list, { items: [] });
    qc.setQueryData(["messages", "c1"], { messages: [] });

    refreshDealsListAfterNote(qc);
    expect(qc.getQueryState(list)?.isInvalidated).toBe(false);

    vi.advanceTimersByTime(1_000);
    expect(qc.getQueryState(list)?.isInvalidated).toBe(true);
    expect(qc.getQueryState(["messages", "c1"])?.isInvalidated).toBe(false);
  });
});
