/** @vitest-environment jsdom */
/**
 * E-mail na nova interface (D4): pastas (pendentes desligadas), lista, leitura com ações,
 * estados (sem conta, erro, vazio, sem resultado) e janela de Novo e-mail.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { EmailAccount, EmailDetail, EmailListItem } from "../api/types";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("./html-email-frame", () => ({
  HtmlEmailFrame: ({ html }: { html: string }) => <iframe title="Conteúdo do e-mail" sandbox="" srcDoc={html} />,
  decodeIfQuotedPrintable: (s: string) => s,
}));

import { EmailD4, type EmailD4Props } from "./email-d4";

const ACC = { id: "a1", email: "marina@atlas.com.br" } as EmailAccount;
const now = new Date().toISOString();
const mail = (id: string, over: Partial<EmailListItem> = {}): EmailListItem => ({
  id, accountId: "a1", folder: "INBOX", customFolderId: null, threadId: null, fromAddress: `p${id}@x.com`, fromName: `Pessoa ${id}`,
  toAddress: ACC.email, subject: `Assunto ${id}`, bodyText: `Texto ${id}`, isRead: true, receivedAt: now, contact: null, ...over,
} as EmailListItem);

function props(over: Partial<EmailD4Props> = {}): EmailD4Props {
  return {
    accounts: [ACC], accountsLoading: false, accountsError: null, selectedAccountId: undefined, onSelectAccount: vi.fn(),
    customFolders: [], selectedFolder: "INBOX", selectedCustomFolderId: null, counts: { inbox: 1, sent: 0, spam: 0, trash: 0 },
    folderUnread: 1, onSelectFolder: vi.fn(), onSelectCustomFolder: vi.fn(), search: "", onSearch: vi.fn(), unreadOnly: false,
    onUnreadOnly: vi.fn(), emails: [mail("1", { isRead: false }), mail("2")], loading: false, error: null, hasMore: false,
    onLoadMore: vi.fn(), activeId: null, onOpen: vi.fn(), onBack: vi.fn(), detail: null, detailLoading: false, selected: [],
    setSelected: vi.fn(), onArchive: vi.fn(), onSpam: vi.fn(), onTrash: vi.fn(), onReply: vi.fn(), onForward: vi.fn(),
    onNew: vi.fn(), onRefresh: vi.fn(), refreshing: false, onOpenRules: vi.fn(), ...over,
  };
}

afterEach(cleanup);

describe("EmailD4", () => {
  it("mostra cabeçalho, pastas e deixa Rascunhos/Arquivados desligados (dado pendente)", () => {
    const p = props();
    render(<EmailD4 {...p} />);
    expect(screen.getByRole("heading", { name: "E-mail" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "E-mail" }).title).toBe("marina@atlas.com.br");
    expect(document.querySelector(".d4-psum")?.textContent).toBe("1 não lido");
    const pastas = screen.getByRole("group", { name: "Pastas" });
    expect(pastas.querySelector('[aria-pressed="true"]')?.textContent).toContain("Entrada");
    // Sem dado na API: ficam no ⋯, desligadas.
    fireEvent.click(screen.getByRole("button", { name: "Mais ações de e-mail" }));
    for (const nome of [/Rascunhos/, /Arquivados/]) {
      const item = screen.getByRole("menuitem", { name: nome });
      expect((item as HTMLButtonElement).disabled).toBe(true);
      expect(item.textContent).toMatch(/dado pendente/i);
    }
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: /Enviados/ }));
    expect(p.onSelectFolder).toHaveBeenCalledWith("SENT");
    fireEvent.click(screen.getByRole("button", { name: /Escrever/ }));
    expect(p.onNew).toHaveBeenCalled();
  });

  it("lista cartões, marca não lido e abre o e-mail", () => {
    const p = props();
    const { container } = render(<EmailD4 {...p} />);
    const items = container.querySelectorAll(".d4-em-item");
    expect(items).toHaveLength(2);
    expect(items[0].hasAttribute("data-unread")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Abrir e-mail de Pessoa 2/ }));
    expect(p.onOpen).toHaveBeenCalledWith("2");
    expect(screen.getByText("Nenhum e-mail selecionado")).toBeTruthy();
  });

  it("leitura: assunto, remetente, ações e corpo em iframe sem scripts", () => {
    const detail = { ...mail("1"), bodyHtml: "<p>Oi</p>", messageId: null, account: { id: "a1", email: ACC.email, visibility: "PERSONAL" } } as unknown as EmailDetail;
    const p = props({ activeId: "1", detail });
    render(<EmailD4 {...p} />);
    const reader = screen.getByRole("article", { name: "E-mail aberto" });
    expect(reader.querySelector("h2")?.textContent).toBe("Assunto 1");
    expect(reader.querySelector("iframe")?.getAttribute("sandbox")).not.toContain("allow-scripts");
    fireEvent.click(screen.getByRole("button", { name: /Responder/ }));
    fireEvent.click(screen.getByRole("button", { name: /Encaminhar/ }));
    fireEvent.click(screen.getByRole("button", { name: "Voltar para a lista" }));
    expect(p.onReply).toHaveBeenCalled();
    expect(p.onForward).toHaveBeenCalled();
    expect(p.onBack).toHaveBeenCalled();
  });

  it("Excluídos: excluir para sempre fica desligado, com o selo; nas outras pastas continua ligado", () => {
    const detail = { ...mail("1"), bodyHtml: "<p>Oi</p>", messageId: null, account: { id: "a1", email: ACC.email, visibility: "PERSONAL" } } as unknown as EmailDetail;
    const abrir = () => {
      fireEvent.click(screen.getByRole("button", { name: "Mais ações do e-mail" }));
      return screen.getByRole("menuitem", { name: /Excluir/ });
    };
    const lixo = props({ activeId: "1", detail, selectedFolder: "TRASH" });
    render(<EmailD4 {...lixo} />);
    fireEvent.click(screen.getByRole("button", { name: "Mais ações de e-mail" }));
    const sempre = screen.getByRole<HTMLButtonElement>("menuitem", { name: /Excluir para sempre/ });
    expect(sempre.disabled).toBe(true);
    expect(sempre.textContent).toContain("Dado pendente");
    fireEvent.click(screen.getByRole("button", { name: "Mais ações de e-mail" }));
    fireEvent.click(abrir());
    expect(lixo.onTrash).not.toHaveBeenCalled();
    cleanup();
    const entrada = props({ activeId: "1", detail });
    render(<EmailD4 {...entrada} />);
    expect(screen.queryByText(/dado pendente/)).toBeNull();
    fireEvent.click(abrir());
    expect(entrada.onTrash).toHaveBeenCalledTimes(1);
  });

  it("estados: sem conta, erro, caixa em dia e sem resultado", () => {
    const { rerender } = render(<EmailD4 {...props({ accounts: [] })} />);
    expect(screen.getByRole("link", { name: "Conectar conta" }).getAttribute("href")).toBe("/settings/email-accounts");
    const onRefresh = vi.fn();
    rerender(<EmailD4 {...props({ emails: [], error: "Falhou", onRefresh })} />);
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onRefresh).toHaveBeenCalled();
    rerender(<EmailD4 {...props({ emails: [] })} />);
    expect(screen.getByText("Caixa de entrada em dia")).toBeTruthy();
    rerender(<EmailD4 {...props({ emails: [], search: "xyz" })} />);
    expect(screen.getByText("Nenhum e-mail com esses filtros")).toBeTruthy();
  });
});
