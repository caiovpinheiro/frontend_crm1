// @vitest-environment jsdom
/** API docs na D4: o índice rola a área da página até a seção, sem depender de `offsetTop`. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/crm/d4/d4-cmdk", () => ({ D4Cmdk: () => null }));
vi.mock("@/components/crm/d4/d4-page-header", () => ({ D4PageHeader: () => null }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));

import { DevelopersD4 } from "./developers-d4";

afterEach(cleanup);

const sections = ["intro", "auth", "limites", "contatos"].map((id) => ({ id, title: `Seção ${id}`, content: "texto" }));

describe("API docs na nova interface", () => {
  it("o índice leva à seção pela distância na tela, também com a página já rolada", () => {
    render(<DevelopersD4 sections={sections} ContentBlock={({ text }) => <p>{text}</p>} CodeBlock={() => null} />);
    const box = screen.getByRole("main");
    const scrollTo = vi.fn();
    Object.assign(box, { scrollTo });
    box.scrollTop = 200;
    box.getBoundingClientRect = () => ({ top: 60 }) as DOMRect;
    document.getElementById("d4-k1-dv-contatos")!.getBoundingClientRect = () => ({ top: 760 }) as DOMRect;
    fireEvent.click(screen.getAllByRole("button", { name: /Seção contatos/ })[0]);
    expect(scrollTo).toHaveBeenCalledWith({ top: 200 + 700 - 16, behavior: "smooth" });
  });
});
