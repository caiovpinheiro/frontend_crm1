// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import { SignatureControl } from "@/features/inbox-v2/extras/composer/signature-control";
import type { ComposerSignature } from "@/features/inbox-v2/extras/composer/use-composer-signature";

const signature = {
  sigEnabled: true,
  sigValue: "Ana",
  sigEditing: false,
  setSigEditing: () => {},
  sigDraft: "",
  setSigDraft: () => {},
  effectiveSignature: "Ana",
  persistSigEnabled: () => {},
  persistSigValue: () => {},
} as unknown as ComposerSignature;

const show = (signatureEditable = false) =>
  render(
    <TooltipProvider>
      <SignatureControl signature={signature} agentName="Ana" signatureEditable={signatureEditable} />
    </TooltipProvider>,
  );

describe("nome da assinatura", () => {
  afterEach(() => {
    cleanup();
    document.documentElement.classList.remove("ui-d4");
  });

  it("na nova usa o tamanho legenda da escala", () => {
    document.documentElement.classList.add("ui-d4");
    show();
    expect(screen.getByText("Ana").className).toContain("text-[length:var(--text-caption)]");
    expect(screen.getByText("Ana").className).not.toContain("11.5px");
  });

  it("na clássica as classes são as da produção", () => {
    show();
    expect(screen.getByText("Ana").className).toBe(
      "max-w-[140px] truncate font-body text-[11.5px] font-semibold transition-colors text-[var(--text-primary)]",
    );
  });

  it("na clássica o lápis segue sem dica nenhuma", () => {
    show(true);
    expect(screen.getByRole("button", { name: "Editar assinatura" }).hasAttribute("title")).toBe(false);
  });
});
