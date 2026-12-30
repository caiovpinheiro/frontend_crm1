/** @vitest-environment jsdom */
/** Mover de etapa (nova interface): atalho da próxima etapa e os dados que a tela já tem. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const stages = [
  { id: "s1", name: "Novo lead", position: 0 },
  { id: "s2", name: "Qualificado", position: 1, requiredDealFieldIds: ["a"] },
  { id: "s3", name: "Proposta", position: 2, requiredDealFieldIds: ["a", "b"] },
  { id: "w", name: "Ganho", position: 3, isWon: true },
  { id: "l", name: "Perdido", position: 4, isLost: true },
];
vi.mock("@/features/pipeline-v2/hooks", () => ({
  usePipelines: () => ({ data: [{ id: "p1", name: "Vendas", stages }], isLoading: false }),
}));

import { MoveToStageMenu } from "../move-to-stage-menu";

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-06-10T12:00:00") }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function setup(props: Partial<React.ComponentProps<typeof MoveToStageMenu>> = {}) {
  const onSelect = vi.fn();
  render(<MoveToStageMenu variant="d4" stages={stages} currentStageId="s1" currentPipelineId="p1" onSelect={onSelect} {...props} />);
  return onSelect;
}

it("Próxima etapa chama a mesma função da etapa na lista", () => {
  const onSelect = setup();
  fireEvent.click(screen.getByRole("button", { name: /Próxima etapa/ }));
  fireEvent.click(screen.getByRole("option", { name: /Qualificado/ }));
  expect(onSelect.mock.calls).toEqual([["s2", "p1"], ["s2", "p1"]]);
  expect(screen.queryByText("Enter")).toBeNull();
});

it("some na última etapa, buscando e sem etapa atual (em massa)", () => {
  setup({ currentStageId: "s3" });
  expect(screen.queryByText("Próxima etapa")).toBeNull();
  cleanup();
  setup({ currentStageId: null });
  expect(screen.queryByText("Próxima etapa")).toBeNull();
  cleanup();
  setup();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "prop" } });
  expect(screen.queryByText("Próxima etapa")).toBeNull();
});

it("campos exigidos vêm da lista de funis; dias só com a data de entrada", () => {
  setup({ stageEnteredAt: "2026-06-07T09:00:00" });
  expect(screen.getByRole("option", { name: /Proposta/ }).textContent).toContain("pede 2 campos");
  expect(screen.getByRole("option", { name: /Novo lead/ }).textContent).toContain("atual · 3 d");
  cleanup();
  setup();
  expect(screen.getByRole("option", { name: /Novo lead/ }).textContent).toMatch(/atual$/);
});

it("em massa, com etapas sem a marca de ganho e perda: vão para o pé, com a mesma chamada", () => {
  const onSelect = setup({ currentStageId: null, stages: stages.map(({ id, name }) => ({ id, name })) });
  expect(screen.getAllByRole("option").map((o) => o.querySelector(".d4-mv-n")?.textContent)).toEqual(["Novo lead", "Qualificado", "Proposta"]);
  fireEvent.click(screen.getByRole("button", { name: "Ganho" }));
  fireEvent.click(screen.getByRole("button", { name: /^Perdido/ }));
  expect(onSelect.mock.calls).toEqual([["w", "p1"], ["l", "p1"]]);
});

it("clássica não ganha nada disso", () => {
  setup({ variant: undefined, stageEnteredAt: "2026-06-07T09:00:00" });
  expect(screen.queryByText("Próxima etapa")).toBeNull();
  expect(screen.queryByText(/pede/)).toBeNull();
});
