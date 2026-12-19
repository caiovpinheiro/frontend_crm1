/** @vitest-environment jsdom */
import { cleanup, render } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({ default: (p: React.ComponentProps<"a">) => <a {...p} /> }));

import { D4PageHeader } from "./d4-page-header";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
afterEach(cleanup);

describe("D4PageHeader", () => {
  it("só título: sem barra, sem abas, sem lugar reservado", () => {
    const { container } = render(<D4PageHeader title="Inbox" subtitle="6 na Entrada" sticky={false} />);
    expect(container.querySelector("h1")?.textContent).toBe("Inbox");
    expect(container.querySelector(".d4-ph-bar")).toBeNull();
    expect(container.querySelector(".d4-ph-tabs")).toBeNull();
    expect(container.querySelector(".d4-ph-global")).toBeNull();
  });
  it("ordem: busca, período, ferramentas, modos, extras, ⋯ e ação primária por último", () => {
    const { container } = render(
      <D4PageHeader title="T" center={<i id="c" />} period={<i id="p" />} tools={<i id="t" />} modes={<i id="m" />} extras={<i id="e" />} menu={<i id="x" />} primary={<i id="a" />} tabs={<i id="ab" />} />,
    );
    const ids = [...container.querySelectorAll("i")].map((n) => n.id);
    expect(ids).toEqual(["c", "p", "m", "t", "e", "x", "a", "ab"]);
    expect(container.querySelector("[data-sticky-page-header]")).toBeTruthy();
  });
});
