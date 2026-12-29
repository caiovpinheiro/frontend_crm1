/** @vitest-environment jsdom */
/** Simular: o foco entra no diálogo assim que o `<dialog>` abre, para o Esc já valer. */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/features/distribution/hooks", () => ({
  useSimulateDistribution: () => ({ mutate: vi.fn(), isPending: false, data: undefined, error: null }),
}));
// O diálogo real abre o `<dialog>` um quadro depois (rAF + showModal): aqui ele aparece depois de 2 quadros.
vi.mock("@/components/ui/form-dialog", async () => {
  const React = await import("react");
  return {
    FormDialogIcon: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    formDialogCancelClass: "",
    formDialogPrimaryClass: "",
    FormDialog: ({ open, className, footer, children }: { open: boolean; className?: string; footer?: React.ReactNode; children: React.ReactNode }) => {
      const [shown, setShown] = React.useState(false);
      React.useEffect(() => {
        if (!open) return;
        const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
        return () => cancelAnimationFrame(id);
      }, [open]);
      return open ? (
        <dialog open={shown || undefined}>
          <div className={className}>
            {children}
            {footer}
          </div>
        </dialog>
      ) : null;
    },
  };
});

import { SimulateDialog } from "./simulate-dialog";

afterEach(() => cleanup());

describe("SimulateDialog", () => {
  it("achado 20: leva o foco para dentro do diálogo assim que ele abre", async () => {
    render(<SimulateDialog open onOpenChange={() => {}} />);
    await waitFor(() => {
      const panel = document.querySelector("dialog[open] .d4-dist-dlg");
      expect(panel).not.toBeNull();
      expect(panel!.contains(document.activeElement)).toBe(true);
    });
    expect(screen.getByRole("button", { name: "Fechar" })).toBeTruthy();
  });

  it("Departamento, Perfil e Dono aparecem desligados, com selo e motivo", () => {
    render(<SimulateDialog open onOpenChange={() => {}} />);
    for (const name of ["Departamento", "Perfil do lead", "Dono do contato"]) {
      const field = screen.getByLabelText(new RegExp(name), { selector: "button,select,input" }) as HTMLButtonElement;
      expect(field.disabled).toBe(true);
    }
    const badges = screen.getAllByText("Dado pendente");
    expect(badges).toHaveLength(3);
    for (const b of badges) expect(b.title).toMatch(/^Ainda não dá/);
  });

  it("volta 2 (F): ao fechar, o foco volta para quem abriu", async () => {
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Simular próximo lead
          </button>
          <SimulateDialog open={open} onOpenChange={setOpen} />
        </>
      );
    }
    render(<Host />);
    const opener = screen.getByRole("button", { name: "Simular próximo lead" });
    opener.focus();
    opener.click();
    await waitFor(() => expect(document.querySelector("dialog[open] .d4-dist-dlg")!.contains(document.activeElement)).toBe(true));
    screen.getByRole("button", { name: "Fechar" }).click();
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
});
