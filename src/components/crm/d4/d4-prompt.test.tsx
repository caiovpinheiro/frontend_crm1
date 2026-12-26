/** @vitest-environment jsdom */
/** D4: pergunta com um campo no lugar do window.prompt (link no editor de e-mail e no Keep). */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/ui/form-dialog", () => ({
  FormDialog: ({ open, title, children, footer }: { open: boolean; title: string; children: React.ReactNode; footer: React.ReactNode }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {children}
        {footer}
      </div>
    ) : null,
}));

import { useD4Prompt, type D4PromptOptions } from "./d4-prompt";

afterEach(cleanup);

function Host({ opts, onResult }: { opts: D4PromptOptions; onResult: (v: string | null) => void }) {
  const { prompt, dialog } = useD4Prompt();
  return (
    <>
      <button type="button" onClick={async () => onResult(await prompt(opts))}>
        abrir
      </button>
      {dialog}
    </>
  );
}

const LINK: D4PromptOptions = {
  title: "Link",
  label: "Endereço do link",
  defaultValue: "https://",
  confirmLabel: "Aplicar",
  validate: (v) => (v === "" || /^https?:\/\/.+/.test(v) ? null : "Use um endereço http, https, mailto ou tel."),
};

describe("useD4Prompt", () => {
  it("valor válido resolve com o texto e fecha", async () => {
    const onResult = vi.fn();
    render(<Host opts={LINK} onResult={onResult} />);
    fireEvent.click(screen.getByText("abrir"));
    const input = screen.getByLabelText("Endereço do link") as HTMLInputElement;
    expect(input.value).toBe("https://");
    fireEvent.change(input, { target: { value: "https://bwipo.com" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Aplicar" })));
    expect(onResult).toHaveBeenCalledWith("https://bwipo.com");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("valor inválido mostra o erro e não fecha; Cancelar resolve null", async () => {
    const onResult = vi.fn();
    render(<Host opts={LINK} onResult={onResult} />);
    fireEvent.click(screen.getByText("abrir"));
    fireEvent.change(screen.getByLabelText("Endereço do link"), { target: { value: "javascript:alert(1)" } });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
    expect(screen.getByText("Use um endereço http, https, mailto ou tel.")).toBeTruthy();
    expect(onResult).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Cancelar" })));
    expect(onResult).toHaveBeenCalledWith(null);
  });
});
