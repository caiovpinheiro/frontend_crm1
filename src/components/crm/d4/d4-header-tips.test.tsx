/** @vitest-environment jsdom */
/** Dica nos botões só com ícone do cabeçalho: uma só, sem a do navegador, e não fica presa no toque. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({ default: (p: React.ComponentProps<"a">) => <a {...p} /> }));
vi.mock("@/components/crm/d4/d4-command-palette", () => ({ D4CommandPalette: () => null }));
vi.mock("@/features/product-tour/tour-registry", () => ({ hasTour: () => true }));
vi.mock("@/features/product-tour/start-tour", () => ({ startPageTour: vi.fn() }));

import { PageActionsMenu } from "@/components/crm/page-toolbar";
import { PageTourButton } from "@/features/product-tour/page-tour-button";

import { D4Cmdk } from "./d4-cmdk";
import { D4PageHeader } from "./d4-page-header";

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 5)); });
const items = ["Importar", "Exportar"].map((label) => ({ icon: <i />, label, onClick: vi.fn() }));

beforeEach(() => {
  document.documentElement.classList.add("ui-d4");
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
  vi.unstubAllGlobals();
});

describe("dica dos botões de ícone do cabeçalho", () => {
  it.each([
    ["Buscar ou ir para", <D4Cmdk key="a" variant="icon" />],
    ["Voltar para Widgets", <D4PageHeader key="b" title="Distribuição" back={{ href: "/widgets", label: "Widgets" }} />],
    ["Ações da lista", <PageActionsMenu key="c" aria-label="Ações da lista" items={items} />],
    ["Ajuda desta página", <PageTourButton key="d" tourId="bwipo-keeps" />],
  ])("%s", async (name, node) => {
    render(node);
    const button = document.querySelector<HTMLElement>(`[aria-label="${name}"]`)!;
    fireEvent.pointerMove(button, { pointerType: "mouse" });
    await settle();
    expect(screen.getAllByRole("tooltip")).toHaveLength(1);
    expect(screen.getByRole("tooltip").textContent).toContain(name);
    expect(button.hasAttribute("title")).toBe(false);
    fireEvent.pointerDown(button, { pointerType: "touch" });
    await settle();
    expect(screen.queryByRole("tooltip")).toBeNull();
    act(() => button.focus());
    await settle();
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("voltar com texto não repete o nome na dica; na clássica a ajuda segue sem `title`", async () => {
    render(<D4PageHeader title="Segmentos" back={{ href: "/campaigns", label: "Campanhas", text: true }} />);
    fireEvent.pointerMove(screen.getByRole("link", { name: "Voltar para Campanhas" }), { pointerType: "mouse" });
    await settle();
    expect(screen.queryByRole("tooltip")).toBeNull();
    cleanup();
    document.documentElement.classList.remove("ui-d4");
    render(<PageTourButton tourId="bwipo-keeps" />);
    const button = screen.getByRole("button", { name: "Ajuda desta página" });
    expect(button.hasAttribute("title")).toBe(false);
    expect(button.hasAttribute("data-state")).toBe(false);
  });
});
