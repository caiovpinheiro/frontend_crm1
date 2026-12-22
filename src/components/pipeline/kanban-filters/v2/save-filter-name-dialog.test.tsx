/** @vitest-environment jsdom */
/** D4: nome do filtro salvo pedido em janela (obrigatório, erro embaixo do campo). */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/ui/form-dialog", () => ({
  FormDialog: ({ open, title, children, footer }: { open: boolean; title: string; children: React.ReactNode; footer: React.ReactNode }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {children}
        {footer}
      </div>
    ) : null,
  formLabelClass: "",
  formControlClass: "",
}));

import { SaveFilterNameDialogD4 } from "./save-filter-name-dialog";

afterEach(cleanup);

describe("SaveFilterNameDialogD4", () => {
  it("vazio mostra o erro embaixo do campo e não envia", () => {
    const onSubmit = vi.fn();
    render(<SaveFilterNameDialogD4 open saving={false} canShare onCancel={() => {}} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByRole("alert").textContent).toBe("Informe o nome do filtro.");
    expect(screen.getByLabelText(/Nome do filtro/).getAttribute("aria-invalid")).toBe("true");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("envia o nome sem espaços nas pontas", () => {
    const onSubmit = vi.fn();
    render(<SaveFilterNameDialogD4 open saving={false} canShare onCancel={() => {}} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText(/Nome do filtro/), { target: { value: "  Quentes  " } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(onSubmit).toHaveBeenCalledWith("Quentes", { isShared: false, isDefault: false });
  });

  it("envia compartilhar e padrão marcados", () => {
    const onSubmit = vi.fn();
    render(<SaveFilterNameDialogD4 open saving={false} canShare onCancel={() => {}} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText(/Nome do filtro/), { target: { value: "Quentes" } });
    fireEvent.click(screen.getByLabelText("Compartilhar com a equipe"));
    fireEvent.click(screen.getByLabelText("Definir como filtro padrão do Kanban"));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(onSubmit).toHaveBeenCalledWith("Quentes", { isShared: true, isDefault: true });
  });

  it("sem permissão de compartilhar (membro), a caixa não aparece", () => {
    render(<SaveFilterNameDialogD4 open saving={false} canShare={false} onCancel={() => {}} onSubmit={vi.fn()} />);
    expect(screen.queryByLabelText("Compartilhar com a equipe")).toBeNull();
    expect(screen.getByLabelText("Definir como filtro padrão do Kanban")).toBeTruthy();
  });
});
