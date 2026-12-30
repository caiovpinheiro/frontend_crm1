// @vitest-environment jsdom
/** Novo negócio na nova interface: a linha final muda quando o bloco "Outros campos" está na janela. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UI_D4_CLASS } from "@/lib/ui-variant";

const h = vi.hoisted(() => ({ can: true }));

vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => h.can }));
vi.mock("@/features/pipeline-v2/hooks", () => ({
  useCreateDeal: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useTeamUsers: () => ({ data: [] }),
}));
vi.mock("@/features/directory-v2/hooks", () => ({
  useContacts: () => ({ data: undefined, isFetching: false }),
  useCreateContact: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import { AddDealDialog } from "../add-deal-dialog";

const SENTENCE = /Os outros campos ficam na ficha do negócio\./;
const required = { id: "f1", label: "Origem do lead", type: "TEXT", required: true };
const optional = { id: "f2", label: "Módulos de interesse", type: "TEXT", required: false };

async function open(fields: unknown[]) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(fields), { status: 200 })));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AddDealDialog open onOpenChange={vi.fn()} stages={[{ id: "s1", name: "Novo" }]} defaultStageId="s1" pipelineId="p1" />
    </QueryClientProvider>,
  );
  await screen.findByText(required.label);
  // A janela só entra na árvore acessível depois de aberta.
  await screen.findByRole("button", { name: "Criar negócio" });
}

describe("AddDealDialog (nova interface): linha final", () => {
  beforeEach(() => {
    h.can = true;
    document.documentElement.classList.add(UI_D4_CLASS);
    Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1024 });
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  });
  afterEach(() => {
    cleanup();
    document.documentElement.classList.remove(UI_D4_CLASS);
    vi.unstubAllGlobals();
  });

  it("sem o bloco, a frase inteira com o link", async () => {
    await open([required]);
    expect(screen.queryByText("Outros campos do negócio")).toBeNull();
    expect(screen.getByText(SENTENCE)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Gerenciar campos" })).toBeTruthy();
  });

  it("com o bloco (recolhido ao abrir), só o link", async () => {
    await open([required, optional]);
    expect(screen.getByRole("button", { name: /Outros campos do negócio/ }).getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText(SENTENCE)).toBeNull();
    expect(screen.getByRole("link", { name: "Gerenciar campos" })).toBeTruthy();
  });

  it("Empresa: diz onde fica, sem selo de dado pendente", async () => {
    await open([required]);
    expect(screen.getByText(/Veja em/).textContent).toBe("Veja em Ficha do negócio");
    expect(screen.queryByText("Dado pendente")).toBeNull();
  });

  it("quem não pode configurar campos não vê o link", async () => {
    h.can = false;
    await open([required, optional]);
    expect(screen.queryByText(SENTENCE)).toBeNull();
    expect(screen.queryByRole("link", { name: "Gerenciar campos" })).toBeNull();
    cleanup();
    await open([required]);
    expect(screen.getByText(SENTENCE)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Gerenciar campos" })).toBeNull();
  });
});
