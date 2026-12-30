/** @vitest-environment jsdom */
/** Quadro de resultados na D4: leva a classe com as cores do tema (claro e escuro) e o selo comum. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/components/inbox/chat-avatar", () => ({ ChatAvatar: () => <i /> }));

import { OmnisearchResultsPanel, OmnisearchStatusPill } from "./omnisearch-results";

afterEach(cleanup);

it("o fundo vem do tema, não do branco fixo", () => {
  render(
    <OmnisearchResultsPanel coords={{ top: 10, left: 10, width: 400 }} loading={false} query="ana" empty={false} total={1}>
      <OmnisearchStatusPill tone="success">Aberto</OmnisearchStatusPill>
    </OmnisearchResultsPanel>,
  );
  expect(screen.getByRole("listbox").classList.contains("d4-omni")).toBe(true);
  expect(screen.getByText("Aberto").classList.contains("d4-badge")).toBe(true);
  const css = readFileSync(resolve(process.cwd(), "src/styles/d4-overlays.css"), "utf8");
  expect(css).toMatch(/\.ui-d4 \.d4-omni \{[^}]*background: var\(--popover\)/);
});
