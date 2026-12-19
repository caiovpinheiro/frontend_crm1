/** @vitest-environment jsdom */
/**
 * `useNavRailMode`: modo da barra lateral da nova interface. Padrão híbrido;
 * lê as chaves `crm:sidebar-expanded` / `crm:sidebar-compact`; abaixo de
 * 1100px (`canExpand=false`) não expande nem mexe na preferência salva.
 */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NAV_RAIL_COMPACT_KEY, NAV_RAIL_EXPANDED_KEY, useNavRailMode } from "../use-nav-rail-mode";

/** Armazenamento em memória (o Node novo não entrega localStorage sem arquivo). */
function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const save = (expanded: boolean, compact: boolean) => {
  window.localStorage.setItem(NAV_RAIL_EXPANDED_KEY, expanded ? "1" : "0");
  window.localStorage.setItem(NAV_RAIL_COMPACT_KEY, compact ? "1" : "0");
};

describe("useNavRailMode", () => {
  it("as chaves são as da interface atual", () => {
    expect(NAV_RAIL_EXPANDED_KEY).toBe("crm:sidebar-expanded");
    expect(NAV_RAIL_COMPACT_KEY).toBe("crm:sidebar-compact");
  });

  it("padrão: híbrido", () => {
    const { result } = renderHook(() => useNavRailMode(true));
    expect(result.current.mode).toBe("hybrid");
    expect(result.current.expanded).toBe(false);
  });

  it("lê as chaves salvas", () => {
    save(true, false);
    expect(renderHook(() => useNavRailMode(true)).result.current.mode).toBe("expanded");
    cleanup();
    save(false, true);
    expect(renderHook(() => useNavRailMode(true)).result.current.mode).toBe("compact");
    cleanup();
    save(false, false);
    expect(renderHook(() => useNavRailMode(true)).result.current.mode).toBe("hybrid");
  });

  it("expandida vale mais que compacta quando as duas estão salvas", () => {
    save(true, true);
    expect(renderHook(() => useNavRailMode(true)).result.current.mode).toBe("expanded");
  });

  it("canExpand=false não expande e não altera a chave salva", () => {
    save(true, true);
    const { result } = renderHook(() => useNavRailMode(false));
    expect(result.current.mode).toBe("compact");
    expect(result.current.expanded).toBe(false);
    expect(window.localStorage.getItem(NAV_RAIL_EXPANDED_KEY)).toBe("1");
    cleanup();
    save(true, false);
    const estreita = renderHook(() => useNavRailMode(false));
    expect(estreita.result.current.mode).toBe("hybrid");
    expect(window.localStorage.getItem(NAV_RAIL_EXPANDED_KEY)).toBe("1");
  });

  it("voltar a poder expandir devolve a preferência", () => {
    save(true, false);
    const { result, rerender } = renderHook(({ can }) => useNavRailMode(can), { initialProps: { can: false } });
    expect(result.current.mode).toBe("hybrid");
    rerender({ can: true });
    expect(result.current.mode).toBe("expanded");
  });

  it("setMode grava as duas chaves", () => {
    const { result } = renderHook(() => useNavRailMode(true));
    act(() => result.current.setMode("compact"));
    expect(result.current.mode).toBe("compact");
    expect(window.localStorage.getItem(NAV_RAIL_EXPANDED_KEY)).toBe("0");
    expect(window.localStorage.getItem(NAV_RAIL_COMPACT_KEY)).toBe("1");
    act(() => result.current.setMode("expanded"));
    expect(result.current.mode).toBe("expanded");
    expect(window.localStorage.getItem(NAV_RAIL_EXPANDED_KEY)).toBe("1");
    // Expandir não mexe no modo para o qual a seta recolhe.
    expect(window.localStorage.getItem(NAV_RAIL_COMPACT_KEY)).toBe("1");
    act(() => result.current.setMode("hybrid"));
    expect(result.current.mode).toBe("hybrid");
    expect(window.localStorage.getItem(NAV_RAIL_EXPANDED_KEY)).toBe("0");
    expect(window.localStorage.getItem(NAV_RAIL_COMPACT_KEY)).toBe("0");
  });

  it("a seta volta para o modo recolhido escolhido", () => {
    const { result } = renderHook(() => useNavRailMode(true));
    act(() => result.current.setMode("compact"));
    act(() => result.current.toggleExpanded());
    expect(result.current.mode).toBe("expanded");
    act(() => result.current.toggleExpanded());
    expect(result.current.mode).toBe("compact");
    act(() => result.current.setMode("hybrid"));
    act(() => result.current.toggleExpanded());
    expect(result.current.mode).toBe("expanded");
    act(() => result.current.toggleExpanded());
    expect(result.current.mode).toBe("hybrid");
  });

  it("a escolha sobrevive a remontar o hook", () => {
    const first = renderHook(() => useNavRailMode(true));
    act(() => first.result.current.setMode("compact"));
    first.unmount();
    expect(renderHook(() => useNavRailMode(true)).result.current.mode).toBe("compact");
  });

  it("localStorage indisponível não quebra (vale só na aba)", () => {
    const negado = () => {
      throw new Error("negado");
    };
    vi.stubGlobal("localStorage", { getItem: negado, setItem: negado, removeItem: negado, clear: negado });
    const { result } = renderHook(() => useNavRailMode(true));
    expect(result.current.mode).toBe("hybrid");
    act(() => result.current.setMode("compact"));
    expect(result.current.mode).toBe("compact");
    act(() => result.current.toggleExpanded());
    expect(result.current.mode).toBe("expanded");
  });
});
