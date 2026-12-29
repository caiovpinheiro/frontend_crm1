/** @vitest-environment jsdom */
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useLoadedNotesCount } from "./use-loaded-notes-count";

const notes = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `n${i}` }));

describe("useLoadedNotesCount", () => {
  it("só lê o que já está carregado: sem busca, sem número inventado", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const qc = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useLoadedNotesCount("d1"), { wrapper });
    const load = (n: number) => act(async () => void qc.setQueryData(["deal-notes", "d1"], notes(n)));
    expect(result.current).toBeNull();
    await load(4);
    expect(result.current).toBe("4");
    await load(0);
    expect(result.current).toBeNull();
    // 50 é o teto da resposta: não dá para dizer que são exatamente 50.
    await load(50);
    expect(result.current).toBe("50+");
    // Nota nova com a aba fechada: a lista ficou velha, então o número some.
    await act(() => qc.invalidateQueries({ queryKey: ["deal-notes", "d1"] }));
    expect(result.current).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
