/** @vitest-environment jsdom */
/** Janela Novo e-mail (D4): o que ainda não funciona fica à vista, desligado e com o selo ao lado. */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("./email-rich-editor", () => ({ EmailRichEditor: () => <div /> }));
vi.mock("./compose-view", () => ({
  useComposeState: ({ accounts }: { accounts: { id: string }[] }) => ({
    editorRef: { current: null }, accountId: accounts[0]?.id ?? "", setAccountId: vi.fn(), to: "", setTo: vi.fn(), subject: "", setSubject: vi.fn(),
    attachmentFiles: [], attachmentsInput: null, attachmentsError: null, errors: {}, setErrors: vi.fn(), loading: false, handleSend: vi.fn(),
    openAttachments: vi.fn(), addAttachments: vi.fn(), removeAttachment: vi.fn(), bodyHtml: "", setBodyHtml: vi.fn(), setBodyText: vi.fn(), editorKey: "k",
  }),
}));

import type { EmailAccount } from "../api/types";
import type { ComposeDraft } from "../utils/compose-draft";
import { ComposeDialogD4 } from "./compose-d4";

const acc = (id: string) => ({ id, email: `${id}@x.com` }) as EmailAccount;
const open = (accounts: EmailAccount[]) =>
  render(<ComposeDialogD4 open accounts={accounts} draft={{ mode: "new" } as ComposeDraft} onClose={() => {}} onSent={() => {}} />);
const button = (name: string) => screen.getByRole("button", { name, hidden: true }) as HTMLButtonElement;
const from = () => screen.getByRole("combobox", { name: "De", hidden: true }) as HTMLButtonElement;

afterEach(cleanup);

describe("Novo e-mail (D4)", () => {
  it("Cc e Cco juntos, Modelo e Agendar envio: desligados, com selo e motivo sem texto técnico", () => {
    open([acc("a1")]);
    expect(button("Cc").parentElement).toBe(button("Cco").parentElement);
    const rows = [button("Cc").parentElement!, screen.getByRole("combobox", { name: "Modelo", hidden: true }).closest(".d4-em-tplrow")!, button("Agendar envio").parentElement!];
    for (const row of rows) {
      const badge = row.querySelector(".d4-badge")!;
      expect(badge.textContent).toBe("Dado pendente");
      expect(badge.getAttribute("title")).toMatch(/^Ainda não/);
      expect(badge.getAttribute("title")).not.toMatch(/servidor|API/);
    }
    for (const name of ["Cc", "Cco", "Agendar envio"]) expect(button(name).disabled).toBe(true);
  });

  it("De não é dado pendente: só trava com uma conta, e diz por quê", () => {
    open([acc("a1")]);
    expect(from().disabled).toBe(true);
    expect(from().closest("[title]")?.getAttribute("title")).toMatch(/Só há uma conta/);
    cleanup();
    open([acc("a1"), acc("a2")]);
    expect(from().disabled).toBe(false);
    expect(from().closest("[title]")).toBeNull();
  });
});
