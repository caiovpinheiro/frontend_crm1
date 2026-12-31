/** @vitest-environment jsdom */
/** Nova interface: o que o CRM não faz não aparece (nem desligado) nestas janelas. */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ImageLightbox } from "@/components/crm/image-lightbox";
import { LossReasonDialogD4 } from "@/components/pipeline/loss-reason-d4";
import { ResultD4 } from "@/features/pipeline-v2/import-panel-d4";
import { UI_D4_CLASS } from "@/lib/ui-variant";

beforeEach(() => document.documentElement.classList.add(UI_D4_CLASS));
afterEach(() => {
  cleanup();
  expect(screen.queryByText("Dado pendente")).toBeNull();
  document.documentElement.classList.remove(UI_D4_CLASS);
});

it("imagem ampliada: Baixar e Abrir em nova aba; sem Abrir na conversa, anterior e próximo", () => {
  render(<ImageLightbox src="https://x.example/a.png" alt="a.png" open onOpenChange={vi.fn()} />);
  expect(screen.getByRole("button", { name: "Baixar imagem", hidden: true })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Abrir em nova aba", hidden: true })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Abrir na conversa|Arquivo anterior|Próximo arquivo/, hidden: true })).toBeNull();
  expect(document.querySelector("[title^='Dado pendente']")).toBeNull();
});

it("marcar como perdido: só o motivo", () => {
  render(
    <LossReasonDialogD4
      open
      onOpenChange={vi.fn()}
      title="Marcar como perdido"
      description=""
      reasons={[{ id: "r1", label: "Preço" }]}
      required
      allowOther={false}
      selected=""
      onSelect={vi.fn()}
      customReason=""
      onCustomReason={vi.fn()}
      canSubmit={false}
      onSubmit={vi.fn()}
      emptyText=""
    />,
  );
  expect(screen.getByText("Preço")).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/Concorrente|Nota|tarefa de retorno|Dado pendente/);
});

it("importação concluída: mostra as falhas, sem baixar linhas puladas", () => {
  render(<ResultD4 result={{ totalRows: 2, created: 1, updated: 0, skipped: 1, failed: [{ row: 3, message: "Sem nome" }] }} um="contato" varios="contatos" />);
  expect(screen.getByText("Sem nome")).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/Baixar as linhas puladas|Dado pendente/);
});
