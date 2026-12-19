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
  it("abas na linha principal, entre o título e a barra; a frase vira dica e texto de leitor de tela", () => {
    const { container } = render(
      <D4PageHeader title="T" hint="Explica a tela" tabs={<div role="tablist" />} primary={<button type="button">Novo</button>} />,
    );
    const main = container.querySelector(".d4-ph-main")!;
    expect([...main.children].map((n) => n.className)).toEqual(["d4-ph-id", "d4-ph-tabs", "d4-ph-bar"]);
    expect(main.querySelector('.d4-ph-tabs > [role="tablist"]')).toBeTruthy();
    expect(container.querySelector("h1")?.getAttribute("title")).toBe("Explica a tela");
    expect(container.querySelector("p.d4-sr")?.textContent).toBe("Explica a tela");
  });
  it("ordem: abas, busca, período, ferramentas, modos, extras, ⋯ e ação primária por último", () => {
    const { container } = render(
      <D4PageHeader title="T" center={<i id="c" />} period={<i id="p" />} tools={<i id="t" />} modes={<i id="m" />} extras={<i id="e" />} menu={<i id="x" />} primary={<i id="a" />} tabs={<i id="ab" />} />,
    );
    const ids = [...container.querySelectorAll("i")].map((n) => n.id);
    expect(ids).toEqual(["ab", "c", "p", "m", "t", "e", "x", "a"]);
    expect(container.querySelector("[data-sticky-page-header]")).toBeTruthy();
  });
});
