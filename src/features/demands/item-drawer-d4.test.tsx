/** @vitest-environment jsdom */
/** Ficha da demanda na D4: nome comprido de coluna corta dentro do próprio campo, sem passar por cima do vizinho. */
import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { DemandDrawerD4 } from "./item-drawer-d4";
import type { DemandItemDetail } from "./types";

afterEach(cleanup);

const LONGA = "Em desenvolvimento e revisão com o time de produto";
const pessoa = { id: "u1", name: "Bia Lima", avatarUrl: null };
const item = {
  id: "d1", number: 7, title: "Excluir boards", description: null, kind: "FEATURE", priority: "URGENT", stageId: "s1", assigneeId: null,
  assignee: null, requester: pessoa, createdAt: "2026-01-01T10:00:00Z", updatedAt: "2026-01-01T10:00:00Z", comments: [], events: [], votesCount: 0, votedByMe: false,
} as unknown as DemandItemDetail;

it("coluna com nome longo: o nome inteiro fica na parte que corta com reticências, e a grade do campo não estica", () => {
  const nada = vi.fn();
  render(
    <DemandDrawerD4
      open onClose={nada} item={item} loading={false} missing={false} stageId="s1" stages={[{ id: "s1", name: LONGA }]} users={[]}
      can={{ edit: true, comment: true, vote: true, delete: true, move: true }} draft="" onDraft={nada} commenting={false}
      onComment={nada} onVote={nada} onMove={nada} onPatch={nada} onDelete={nada}
    />,
  );
  const campo = screen.getByLabelText("Coluna");
  expect(campo.querySelector(".d4-sel-t")?.textContent).toContain(LONGA);
  expect(campo.closest(".d4-fld")?.parentElement?.className).toBe("d4-dm-props");
  // jsdom não mede largura: a regra que impede o campo de crescer com o texto é conferida no CSS.
  expect(readFileSync("src/styles/d4-demandas.css", "utf8")).toMatch(/\.d4-dm-props > \.d4-fld \{ grid-template-columns: minmax\(0, 1fr\); \}/);
});
