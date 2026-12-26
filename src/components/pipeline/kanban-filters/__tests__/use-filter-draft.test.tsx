/** @vitest-environment jsdom */
import { act, render, renderHook } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { MultiSelectDropdown, useFilterDraft } from "../v2/core";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
import type { AdvancedDealFilters } from "../types";

afterEach(() => vi.restoreAllMocks());
const EMPTY: AdvancedDealFilters = {};

describe("useFilterDraft", () => {
  it("aplica cada mudança sobre a anterior (mesmo resultado de antes), também em sequência no mesmo clique", () => {
    const onApply = vi.fn();
    const { result } = renderHook(() => useFilterDraft(EMPTY, onApply));
    act(() => {
      result.current.setDraftField("stageIds" as keyof AdvancedDealFilters, ["s1"] as never);
      result.current.setDraftField("sourceIds" as keyof AdvancedDealFilters, ["o1"] as never);
    });
    expect(onApply).toHaveBeenLastCalledWith({ stageIds: ["s1"], sourceIds: ["o1"] });
    expect(result.current.draft).toEqual({ stageIds: ["s1"], sourceIds: ["o1"] });
    act(() => result.current.reset());
    expect(onApply).toHaveBeenLastCalledWith({});
    expect(result.current.draft).toEqual({});
  });

  it("não avisa 'Cannot update a component while rendering' quando o pai guarda o filtro aplicado", () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    let api: ReturnType<typeof useFilterDraft> | null = null;
    function Child({ value, onApply }: { value: AdvancedDealFilters; onApply: (f: AdvancedDealFilters) => void }) {
      api = useFilterDraft(value, onApply);
      return null;
    }
    let applied: AdvancedDealFilters = {};
    function Parent() {
      const [f, setF] = React.useState<AdvancedDealFilters>({});
      applied = f;
      return <Child value={f} onApply={setF} />;
    }
    render(<Parent />);
    // Dois cliques no mesmo lote: o 2º atualizador roda durante a renderização (era aí que o aviso saía).
    act(() => {
      api!.setDraftField("stageIds" as keyof AdvancedDealFilters, ["s1"] as never);
      api!.setDraftField("sourceIds" as keyof AdvancedDealFilters, ["o1"] as never);
    });
    expect(applied).toEqual({ stageIds: ["s1"], sourceIds: ["o1"] });
    expect(err.mock.calls.flat().join(" ")).not.toMatch(/Cannot update a component/);
  });
});

describe("MultiSelectDropdown D4", () => {
  it("só uma lista aberta por vez: abrir uma fecha a outra (protótipo .b-f2-ddl)", () => {
    const opts = [{ value: "a", label: "A" }, { value: "b", label: "B" }];
    render(
      <>
        <MultiSelectDropdown options={opts} selected={[]} onToggle={() => {}} placeholder="Etapas" />
        <MultiSelectDropdown options={opts} selected={[]} onToggle={() => {}} placeholder="Origem" />
      </>,
    );
    const [etapas, origem] = screen.getAllByRole("button", { expanded: false });
    fireEvent.click(etapas);
    expect(etapas.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(origem);
    expect(origem.getAttribute("aria-expanded")).toBe("true");
    expect(etapas.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getAllByRole("group")).toHaveLength(1);
    fireEvent.click(origem);
    expect(screen.queryAllByRole("group")).toHaveLength(0);
  });
});
