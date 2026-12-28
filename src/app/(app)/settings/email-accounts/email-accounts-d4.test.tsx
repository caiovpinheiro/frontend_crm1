/** @vitest-environment jsdom */
/** Contas de e-mail na nova interface: lista, ações, estados e a janela Conectar/Editar. */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
const api = vi.hoisted(() => ({ connectEmailAccount: vi.fn(), updateEmailAccount: vi.fn() }));
vi.mock("@/features/email-v2/api/accounts", () => api);

import { ConnectEmailModal } from "@/features/email-v2/components/connect-email-modal";
import type { EmailAccount } from "@/features/email-v2/api/types";

import { EmailAccountsD4, emailAccountsMeta } from "./email-accounts-d4";

const conta = {
  id: "e1", email: "vendas@atlas.com.br", imapHost: "imap.gmail.com", imapPort: 993, imapEncryption: "SSL_TLS",
  smtpHost: "smtp.gmail.com", smtpPort: 587, smtpEncryption: "STARTTLS", visibility: "SHARED", groupInThreads: true,
  createContactsForReplies: false, unreadCount: 2, createdAt: "2026-04-01T10:00:00Z", lastSyncedAt: null,
} as EmailAccount;

function props(over: Partial<ComponentProps<typeof EmailAccountsD4>> = {}): ComponentProps<typeof EmailAccountsD4> {
  return {
    accounts: [conta], rows: [conta], loading: false, error: null, search: "", onSearch: vi.fn(), syncingId: null,
    dirFor: (f) => (f === "email" ? "asc" : null), onSort: vi.fn(), formatDate: () => "Nunca", onRefresh: vi.fn(),
    onConnect: vi.fn(), onEdit: vi.fn(), onSync: vi.fn(), onDisconnect: vi.fn(), ...over,
  };
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("EmailAccountsD4", () => {
  it("resume os indicadores na linha de contexto", () => {
    expect(emailAccountsMeta([conta])).toBe("1 conta · 1 compartilhada · 0 pessoais · 1 com não lidos");
  });

  it("sincroniza, edita, desconecta e ordena", async () => {
    const p = props();
    render(<EmailAccountsD4 {...p} />);
    fireEvent.click(screen.getByRole("button", { name: "Sincronizar vendas@atlas.com.br" }));
    expect(p.onSync).toHaveBeenCalledWith(conta);
    fireEvent.click(screen.getByRole("button", { name: "Editar vendas@atlas.com.br" }));
    expect(p.onEdit).toHaveBeenCalledWith(conta);
    fireEvent.click(screen.getByRole("button", { name: "Servidor" }));
    expect(p.onSort).toHaveBeenCalledWith("imapHost");
    fireEvent.click(screen.getByRole("button", { name: "Mais ações de vendas@atlas.com.br" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Desconectar" }));
    expect(p.onDisconnect).toHaveBeenCalledWith(conta);
  });

  it("falha ao carregar não vira 'nenhuma conta'", () => {
    const p = props({ accounts: [], rows: [], error: "Falhou" });
    render(<EmailAccountsD4 {...p} />);
    expect(screen.queryByText("Nenhuma conta de e-mail conectada")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(p.onRefresh).toHaveBeenCalled();
  });
});

describe("Janela Conectar / Editar", () => {
  const botao = (name: string) => screen.getByRole("button", { name, hidden: true });

  it("não avança sem provedor e endereço", () => {
    render(<ConnectEmailModal open onOpenChange={vi.fn()} onSuccess={vi.fn()} />);
    fireEvent.submit(document.querySelector("form")!);
    expect(screen.getByText("Selecione o provedor de e-mail.")).toBeTruthy();
    expect(screen.getByText("Insira um endereço de e-mail válido.")).toBeTruthy();
    expect(api.connectEmailAccount).not.toHaveBeenCalled();
  });

  it("editar: senha em branco não vai ao servidor", async () => {
    api.updateEmailAccount.mockResolvedValue({ ok: true, account: conta });
    const onSuccess = vi.fn();
    render(<ConnectEmailModal open onOpenChange={vi.fn()} onSuccess={onSuccess} account={conta} />);
    fireEvent.click(screen.getByRole("radio", { name: /^Pessoal/, hidden: true }));
    fireEvent.submit(document.querySelector("form")!);
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("e1"));
    const [id, corpo] = api.updateEmailAccount.mock.calls[0];
    expect(id).toBe("e1");
    expect(corpo).toMatchObject({ visibility: "PERSONAL", imapHost: "imap.gmail.com", smtpPort: 587 });
    expect(corpo).not.toHaveProperty("password");
  });

  it("servidores à mão mantêm os valores do provedor e o erro do servidor aparece", async () => {
    api.updateEmailAccount.mockResolvedValue({ ok: false, field: "form", message: "O servidor recusou a senha." });
    render(<ConnectEmailModal open onOpenChange={vi.fn()} onSuccess={vi.fn()} account={conta} />);
    fireEvent.click(botao("Configurar servidores manualmente"));
    expect((screen.getByLabelText(/Servidor IMAP/) as HTMLInputElement).value).toBe("imap.gmail.com");
    fireEvent.submit(document.querySelector("form")!);
    expect(await screen.findByText("O servidor recusou a senha.")).toBeTruthy();
  });
});
