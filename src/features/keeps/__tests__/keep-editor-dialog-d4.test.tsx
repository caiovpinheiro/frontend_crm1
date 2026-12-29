/** @vitest-environment jsdom */
/**
 * Editor de nota do Keeps na D4 (protótipo dlg-c2-nota): cabeçalho com fixar e fechar, barra de
 * formatação, lista de tarefas, cor, "dado pendente" desligado e Concluir salvando com as chamadas da clássica.
 */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import { KeepEditorDialogD4 } from "../keep-editor-dialog-d4";
import type { KeepNote } from "../types";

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
  pinned: true,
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
  updatedAt: "2026-01-01T12:00:00Z",
  attachments: [{ id: "a1", fileName: "Proposta.pdf", mimeType: "application/pdf", fileSize: 412 * 1024, url: "https://x.test/p.pdf", createdAt: "2026-01-01T10:00:00Z" }],
  ...over,
});

const onSave = vi.fn();
const onCreate = vi.fn();
const onColor = vi.fn();
const onPin = vi.fn();
const onArchive = vi.fn();
const onOpenChange = vi.fn();

beforeEach(() => {
  onSave.mockReset();
  onCreate.mockReset();
  onColor.mockReset();
  onPin.mockReset();
  onArchive.mockReset();
  onOpenChange.mockReset();
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
});

async function open(props: Partial<Parameters<typeof KeepEditorDialogD4>[0]> = {}) {
  render(
    <KeepEditorDialogD4
      note={note()}
      open
      meName="Marina Albuquerque"
      onOpenChange={onOpenChange}
      onSave={onSave}
      onCreate={onCreate}
      onAttach={vi.fn()}
      onColor={onColor}
      onPin={onPin}
      onArchive={onArchive}
      onTrash={vi.fn()}
      {...props}
    />,
  );
  await act(async () => {
    await new Promise((r) => setTimeout(r, 30));
  });
}

describe("KeepEditorDialogD4", () => {
  it("abre como Editar nota, com fixar, barra de formatação e a lista de tarefas", async () => {
    await open();
    expect(screen.getByRole("heading", { name: "Editar nota" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Fixar no topo" }).getAttribute("aria-pressed")).toBe("true");
    const tb = screen.getByRole("toolbar", { name: "Formatação" });
    for (const n of ["Negrito", "Itálico", "Sublinhado", "Lista com marcadores", "Lista de tarefas", "Inserir link", "Anexar arquivo"]) {
      expect(within(tb).getByRole("button", { name: n })).toBeTruthy();
    }
    // Sem dado no CRM: menção, vínculo e Equipe ficam desligados.
    expect((within(tb).getByRole("button", { name: "Mencionar alguém da equipe" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText("Vinculada a") as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Equipe" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("1 de 2 concluídos")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Proposta.pdf" }).getAttribute("href")).toBe("https://x.test/p.pdf");
    expect(screen.getByRole("radio", { name: "Cor: Menta" }).getAttribute("aria-checked")).toBe("true");
  });

  it("fixar e cor salvam na hora; Concluir salva título e lista", async () => {
    onSave.mockResolvedValue(undefined);
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Fixar no topo" }));
    expect(onPin).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByRole("radio", { name: "Cor: Coral" }));
    expect(onColor).toHaveBeenCalledWith("coral");
    fireEvent.click(screen.getByRole("checkbox", { name: "Concluir: Ligar" }));
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Pendências da semana" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Concluir" }));
    });
    expect(onSave).toHaveBeenCalledTimes(1);
    const arg = onSave.mock.calls[0][0];
    expect(arg.title).toBe("Pendências da semana");
    expect(arg.content.content[0].content.every((i: { attrs: { checked: boolean } }) => i.attrs.checked)).toBe(true);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("nova lista começa com um item e cria com cor e fixar", async () => {
    onCreate.mockResolvedValue(undefined);
    await open({ note: null, newKind: "list" });
    expect(screen.getByRole("heading", { name: "Nova nota" })).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox", { name: "Item 1" }), { target: { value: "Comprar café" } });
    fireEvent.click(screen.getByRole("button", { name: "Fixar no topo" }));
    expect(onPin).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Concluir" }));
    });
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate.mock.calls[0][0].pinned).toBe(true);
    expect(onCreate.mock.calls[0][0].content.content[0].content[0].content[0].content[0].text).toBe("Comprar café");
  });

  it("arquivar fecha a janela", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Arquivar nota" }));
    expect(onArchive).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("nota nova: atalhos da folha em branco; o que o CRM não tem fica desligado, e a lista abre no lugar", async () => {
    await open({ note: null, newKind: "text" });
    expect(screen.getByText(/Folha em branco/)).toBeTruthy();
    const start = document.querySelector(".d4-kn-start") as HTMLElement;
    const chips = [...start.querySelectorAll("button")];
    expect(chips.map((c) => c.disabled)).toEqual([false, true, true]);
    expect(within(start).getAllByText("Dado pendente")).toHaveLength(2);
    fireEvent.click(chips[0]);
    expect(document.querySelector(".d4-kn-start")).toBeNull();
    expect(document.querySelector(".d4-kn-cl")).toBeTruthy();
  });
});
