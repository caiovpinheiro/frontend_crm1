/** @vitest-environment jsdom */
/** Prévia das mensagens no card: cor do tema na nova interface; na atual, as classes de sempre. */
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));

import { AwaitingMessagesTooltip } from "../deal-card";

afterEach(cleanup);

it("só a nova interface leva a classe com a cor do tema", () => {
  ui.d4 = true;
  const d4 = render(<AwaitingMessagesTooltip texts={["Oi"]} />).container.firstElementChild!;
  expect(d4.classList.contains("d4-awt")).toBe(true);
  cleanup();
  ui.d4 = false;
  const atual = render(<AwaitingMessagesTooltip texts={["Oi"]} />).container.firstElementChild!;
  expect(atual.className).toBe(
    "w-[240px] overflow-hidden rounded-xl border border-black/8 bg-[#f4f5f8] p-2 shadow-[0_10px_28px_rgba(15,20,40,0.18)]",
  );
});
