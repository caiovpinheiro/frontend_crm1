/** @vitest-environment jsdom */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach } from "vitest";

import { D4HeaderChips } from "@/components/crm/d4/d4-header-parts";
import { KEEPS_CHIPS, KeepCardD4, KeepsToolbarD4, KeepsViewSegD4, keepChipFilter, keepWhen } from "../keeps-d4";
import type { KeepNote } from "@/features/keeps/types";

const note = (over: Partial<KeepNote> = {}): KeepNote => ({
  id: "n1",
  title: "Pendências",
  content: {
    type: "doc",
    content: [
      {
        type: "taskList",
        content: [
          { type: "taskItem", attrs: { checked: true }, content: [{ type: "paragraph", content: [{ type: "text", text: "Enviar proposta" }] }] },
          { type: "taskItem", attrs: { checked: false }, content: [{ type: "paragraph", content: [{ type: "text", text: "Ligar" }] }] },
        ],
      },
    ],
  },
  plainText: "",
  pinned: false,
  favorite: false,
  archived: false,
  trashed: false,
  trashedAt: null,
  source: "crm",
  color: "mint",
  categoryId: null,
  importBatchId: null,
  position: 0,
  createdAt: "2026-01-01T10:00:00Z",
  updatedAt: "2026-01-01T10:00:00Z",
  attachments: [],
  ...over,
});

const onPin = vi.fn();
const onContent = vi.fn();
const onChip = vi.fn();

describe("Keeps D4", () => {
  beforeEach(() => {
    onPin.mockReset();
    onContent.mockReset();
    onChip.mockReset();
  });
  afterEach(() => {
    cleanup();
  });

  it("menu ⋯: explica a lixeira só fora dela, e os itens sem função seguem com Dado pendente", () => {
    const abrir = (over: Partial<KeepNote>, trashLabel: string) => {
      render(<KeepCardD4 note={note(over)} meName="Ana" onOpen={() => undefined} onTrash={() => undefined} trashLabel={trashLabel} />);
      fireEvent.click(screen.getByRole("button", { name: "Mais ações da nota" }));
      const text = screen.getByRole("menu").textContent ?? "";
      cleanup();
      return text;
    };
    const menu = abrir({}, "Mover para a lixeira");
    expect(menu).toContain("Dá para restaurar pela Lixeira");
    expect(menu.match(/Dado pendente/g)).toHaveLength(3);
    expect(abrir({ trashed: true }, "Excluir para sempre")).not.toContain("restaurar");
  });

  it("cartão: título, lista com progresso, fixar e marcar item", () => {
    render(<KeepCardD4 note={note()} meName="Ana" onOpen={() => undefined} onPin={onPin} onContent={onContent} />);
    expect(screen.getByRole("heading", { name: "Pendências" })).toBeTruthy();
    expect(screen.getByText(/1 de 2/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fixar nota no topo" }));
    expect(onPin).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("checkbox", { name: "Ligar" }));
    expect(onContent).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Só eu")).toBeTruthy();
  });

  it("chips: Compartilhadas desligada, demais trocam o filtro", () => {
    render(<KeepsToolbarD4 q="" onQ={() => undefined} chip="all" onChip={onChip} counts={{ all: 3 }} />);
    expect((screen.getByRole("button", { name: "Compartilhadas" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("button", { name: /Todas/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Lixeira" }));
    expect(onChip).toHaveBeenCalledWith("trash");
  });

  it("filtro de chips e tempo relativo", () => {
    const items = [note({ id: "a", pinned: true }), note({ id: "b", content: { type: "doc", content: [] } })];
    expect(keepChipFilter(items, "pinned").map((n) => n.id)).toEqual(["a"]);
    expect(keepChipFilter(items, "lists").map((n) => n.id)).toEqual(["a"]);
    const now = Date.parse("2026-01-01T12:00:00Z");
    expect(keepWhen("2026-01-01T11:55:00Z", now)).toBe("há 5 min");
    expect(keepWhen("2026-01-01T09:00:00Z", now)).toBe("há 3 h");
  });

  it("cabeçalho: Keeps/Categorias trocam a visão no alvo do tour; os chips do cabeçalho são só os que funcionam", () => {
    const on = vi.fn();
    const { container } = render(<KeepsViewSegD4 mode="normal" onChange={on} />);
    expect(container.querySelector('[data-tour="keeps-view-mode"]')).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Categorias" }));
    expect(on).toHaveBeenCalledWith("categories");
    expect(KEEPS_CHIPS.map((c) => c.label)).toEqual(["Todas", "Fixadas", "Listas", "Arquivadas", "Lixeira"]);
  });
});

describe("alvos do passeio guiado", () => {
  afterEach(cleanup);
  it("no celular a busca e os filtros existem: o passeio não fica esperando um alvo que não vem", () => {
    const { container } = render(<KeepsToolbarD4 q="" onQ={() => {}} chip="all" onChip={() => {}} counts={{}} />);
    expect(container.querySelector('[data-tour="keeps-search"] input')).toBeTruthy();
    expect(container.querySelector('[data-tour="keeps-folders"]')?.textContent).toContain("Lixeira");
  });

  it("no computador os filtros do cabeçalho levam o alvo", () => {
    const { container } = render(<D4HeaderChips label="Filtros" tourId="keeps-folders" options={KEEPS_CHIPS} value="all" onChange={() => {}} />);
    expect(container.querySelector('[data-tour="keeps-folders"]')?.textContent).toContain("Arquivadas");
  });
});
