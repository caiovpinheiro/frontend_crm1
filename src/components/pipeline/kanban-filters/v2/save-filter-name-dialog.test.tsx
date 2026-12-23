/** @vitest-environment jsdom */
/** D4: nome do filtro salvo pedido em janela (obrigatório, erro embaixo do campo). */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/ui/form-dialog", () => ({
  FormDialog: ({ open, title, description, children, footer }: { open: boolean; title: string; description?: string; children: React.ReactNode; footer: React.ReactNode }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {description ? <p>{description}</p> : null}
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
    expect(screen.getByText("Dê um nome ao filtro.")).toBeTruthy();
    expect(screen.getByLabelText("Nome").getAttribute("aria-invalid")).toBe("true");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("envia o nome sem espaços nas pontas", () => {
    const onSubmit = vi.fn();
    render(<SaveFilterNameDialogD4 open saving={false} canShare onCancel={() => {}} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "  Quentes  " } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(onSubmit).toHaveBeenCalledWith("Quentes", { isShared: false, isDefault: false });
  });

  it("envia compartilhar e padrão marcados", () => {
    const onSubmit = vi.fn();
    render(<SaveFilterNameDialogD4 open saving={false} canShare onCancel={() => {}} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Quentes" } });
    fireEvent.click(screen.getByLabelText("Compartilhar com a equipe"));
    fireEvent.click(screen.getByLabelText("Definir como filtro padrão do Kanban"));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(onSubmit).toHaveBeenCalledWith("Quentes", { isShared: true, isDefault: true });
  });

  it("sem permissão de compartilhar (membro), a caixa aparece desligada (protótipo)", () => {
    render(<SaveFilterNameDialogD4 open saving={false} canShare={false} onCancel={() => {}} onSubmit={vi.fn()} />);
    expect((screen.getByLabelText("Compartilhar com a equipe") as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByLabelText("Definir como filtro padrão do Kanban")).toBeTruthy();
  });

  it("subtítulo 'N critérios neste filtro.' e placeholder do protótipo", () => {
    render(<SaveFilterNameDialogD4 open saving={false} canShare criteria={3} onCancel={() => {}} onSubmit={vi.fn()} />);
    expect(screen.getByText("3 critérios neste filtro.")).toBeTruthy();
    expect(screen.getByPlaceholderText("Ex.: Meus leads de hoje").getAttribute("maxlength")).toBe("60");
  });

  it("nome repetido não envia e avisa", () => {
    const onSubmit = vi.fn();
    render(<SaveFilterNameDialogD4 open saving={false} canShare existingNames={["Quentes"]} onCancel={() => {}} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: " quentes " } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Já existe um filtro salvo com esse nome.")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
