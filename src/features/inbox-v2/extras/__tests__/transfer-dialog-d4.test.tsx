/** @vitest-environment jsdom */
/**
 * Janela "Transferir conversa" da nova interface: mesma chamada da interface clássica,
 * botão desligado sem escolha, campos sem dado desligados com selo, clássica sem a janela.
 */
import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  transfer: vi.fn(),
  pending: false,
  users: [
    { id: "u1", name: "Thiago Souza", email: "t@x", agentStatus: { status: "OFFLINE" }, systemOnline: false },
    { id: "u2", name: "Rafael Lima", email: "r@x", role: "MANAGER", systemOnline: true },
  ],
}));

vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: { permissions: ["*"] } }), useCan: () => true }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "u2" } } }) }));
vi.mock("@/components/crm/tooltip-glass", () => ({ TooltipGlass: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/components/auth/require-permission", () => ({
  RequirePermission: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/features/inbox-v2/hooks", () => ({
  useTeamUsers: () => ({ data: h.users, isLoading: false }),
  useTransferConversation: () => ({ mutate: h.transfer, isPending: h.pending }),
}));
vi.mock("@/features/conversations-settings/hooks/use-departments", () => ({
  useDepartments: () => ({
    data: [
      { id: "d1", name: "Vendas", color: "#2563eb", _count: { members: 3, conversations: 1 } },
      { id: "d2", name: "Suporte", color: "#16a34a", keepDealOwner: true },
    ],
    isLoading: false,
  }),
}));
vi.mock("@/features/inbox-v2/hooks/apply-outbound-inbox-card", () => ({
  findCachedConversationRow: () => ({ contact: { name: "Ana Prado" }, assignedTo: { name: "Thiago Souza" } }),
}));
vi.mock("@tanstack/react-query", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-query")>()),
  useQueryClient: () => ({}),
}));

import { TransferPopover } from "../transfer-popover";

function setD4(on: boolean) {
  document.documentElement.classList.toggle("ui-d4", on);
}

beforeEach(() => {
  setD4(true);
  h.transfer.mockReset();
  h.pending = false;
});
afterEach(() => {
  cleanup();
  setD4(false);
});

const props = { conversationId: "c1", currentAssigneeId: "u1", currentDepartmentId: "d1" };

function openFromMenu() {
  const r = render(<TransferPopover {...props} hideTrigger openRequest={0} />);
  r.rerender(<TransferPopover {...props} hideTrigger openRequest={1} />);
  return r;
}

const dialog = () => document.querySelector("dialog") as HTMLDialogElement;
const inDialog = () => within(dialog());
const q = { hidden: true } as const;
const go = () => dialog().querySelector<HTMLButtonElement>(".d4-jan-go")!;
const radio = (name: RegExp) => inDialog().getByRole("radio", { ...q, name });
const tab = (name: string) => inDialog().getByRole("button", { ...q, name });

/** Mesma escolha na interface clássica; devolve o que ela manda. */
function classicPayload(names: RegExp[]) {
  setD4(false);
  render(<TransferPopover {...props} />);
  fireEvent.click(document.querySelector("button")!);
  for (const name of names) fireEvent.click(screen.getByRole("button", { name }));
  fireEvent.click(screen.getByRole("button", { name: "Transferir" }));
  const sent = h.transfer.mock.calls[0][0];
  cleanup();
  h.transfer.mockReset();
  setD4(true);
  return sent;
}

describe("Janela Transferir conversa (D4)", () => {
  it("abre pelo ⋯ com título, de quem é a conversa e o botão desligado", () => {
    openFromMenu();
    expect(inDialog().getByText("Transferir conversa")).toBeTruthy();
    expect(inDialog().getByText("Conversa com Ana Prado · hoje com Thiago Souza.")).toBeTruthy();
    expect(go().disabled).toBe(true);
    expect(go().textContent).toBe("Transferir");
    expect(radio(/Rafael Lima \(você\)/).getAttribute("aria-checked")).toBe("false");
    expect(radio(/Thiago Souza/).textContent).toContain("Responsável atual");
    expect(inDialog().getByRole("searchbox", { ...q, name: "Buscar pessoa" }).hasAttribute("data-autofocus")).toBe(true);
  });

  it("linha de pessoa: responsável primeiro, papel sob o nome, presença na dica do selo e carga sem número", () => {
    openFromMenu();
    const [first, second] = inDialog().getAllByRole("radio", q);
    expect(first.textContent).toContain("Thiago Souza");
    expect(first.querySelector('[data-d4-tone="info"]')!.getAttribute("title")).toBe("Nunca acessou");
    expect(second.querySelector("b + span")!.textContent).toBe("Gestor");
    expect(first.querySelector("b + span")!.textContent).toBe("—");
    expect(second.querySelector(".d4-xfd-load")!.textContent).toBe("—");
  });

  it("pessoa: mesma chamada da clássica e o nome do escolhido vai no rótulo do botão", () => {
    const expected = classicPayload([/Rafael Lima/]);
    openFromMenu();
    fireEvent.click(radio(/Rafael Lima/));
    expect(go().disabled).toBe(false);
    expect(go().textContent).toBe("Transferir");
    expect(go().getAttribute("aria-label")).toBe("Transferir para Rafael Lima");
    fireEvent.click(go());
    expect(h.transfer.mock.calls[0][0]).toEqual(expected);
    expect(h.transfer.mock.calls[0][0]).toEqual({ conversationId: "c1", assignedToId: "u2", keepDealOwner: false });
  });

  it("departamento: mesma chamada da clássica, com a regra do destino", () => {
    const expected = classicPayload([/Suporte/]);
    openFromMenu();
    fireEvent.click(tab("Departamento"));
    expect(radio(/Vendas/).textContent).toContain("3 pessoas");
    expect(radio(/Vendas/).textContent).toContain("1 conversa aberta");
    fireEvent.click(radio(/Suporte/));
    fireEvent.click(go());
    expect(h.transfer.mock.calls[0][0]).toEqual(expected);
    expect(expected).toEqual({ conversationId: "c1", departmentId: "d2", keepDealOwner: true });
  });

  it("pessoa e departamento juntos continuam numa chamada só", () => {
    const expected = classicPayload([/Rafael Lima/, /Suporte/]);
    openFromMenu();
    fireEvent.click(radio(/Rafael Lima/));
    fireEvent.click(inDialog().getByRole("combobox", q));
    fireEvent.click(inDialog().getByRole("option", { ...q, name: /Suporte/ }));
    fireEvent.click(go());
    expect(h.transfer.mock.calls[0][0]).toEqual(expected);
  });

  it("trocar de aba não apaga pessoa, departamento nem o dono do negócio (como na produção)", () => {
    openFromMenu();
    fireEvent.click(radio(/Rafael Lima/));
    fireEvent.click(tab("Departamento"));
    expect(go().disabled).toBe(false);
    fireEvent.click(radio(/Suporte/));
    fireEvent.click(radio(/Conversa e negócio/));
    fireEvent.click(tab("Pessoa"));
    expect(radio(/Rafael Lima/).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(go());
    expect(h.transfer.mock.calls[0][0]).toEqual({ conversationId: "c1", assignedToId: "u2", departmentId: "d2", keepDealOwner: false });
  });

  it("clicar de novo na marcada desmarca, pessoa e departamento (como na produção)", () => {
    openFromMenu();
    fireEvent.click(radio(/Rafael Lima/));
    fireEvent.click(radio(/Rafael Lima/));
    expect(radio(/Rafael Lima/).getAttribute("aria-checked")).toBe("false");
    expect(go().disabled).toBe(true);
    fireEvent.click(tab("Departamento"));
    fireEvent.click(radio(/Suporte/));
    fireEvent.click(radio(/Suporte/));
    expect(radio(/Suporte/).getAttribute("aria-checked")).toBe("false");
    expect(go().disabled).toBe(true);
  });

  it("escolher pessoa offline ou departamento não mostra aviso (como na produção)", () => {
    openFromMenu();
    fireEvent.click(radio(/Thiago Souza/));
    expect(dialog().textContent).not.toContain("Pode demorar para responder");
    fireEvent.click(tab("Departamento"));
    fireEvent.click(radio(/Suporte/));
    expect(dialog().textContent).not.toContain("assume a conversa");
  });

  it("setas andam e escolhem na lista", () => {
    openFromMenu();
    const first = inDialog().getAllByRole("radio", q)[0];
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(inDialog().getAllByRole("radio", q)[1].getAttribute("aria-checked")).toBe("true");
  });

  it("nota interna e aviso ao cliente: desligados, com selo e explicação", () => {
    openFromMenu();
    expect(dialog().querySelector("textarea")!.disabled).toBe(true);
    expect(dialog().querySelector<HTMLInputElement>('input[type="checkbox"]')!.disabled).toBe(true);
    const why = [...dialog().querySelectorAll('[data-d4-tone="warning"][title]')].map((b) => b.getAttribute("title"));
    expect(why).toHaveLength(2);
    expect(why.join(" ")).toContain("Nenhuma mensagem é enviada");
  });

  it("depois de um erro o foco volta ao botão de confirmar", () => {
    const r = openFromMenu();
    const again = () => r.rerender(<TransferPopover {...props} hideTrigger openRequest={1} />);
    fireEvent.click(radio(/Rafael Lima/));
    h.pending = true;
    again();
    expect(go().disabled).toBe(true);
    (document.activeElement as HTMLElement | null)?.blur();
    h.pending = false;
    again();
    expect(document.activeElement).toBe(go());
  });

  it.each([
    ["Cancelar", () => fireEvent.click(tab("Cancelar"))],
    ["Esc", () => fireEvent.keyDown(dialog(), { key: "Escape" })],
    ["clique fora", () => (fireEvent.pointerDown(dialog()), fireEvent.click(dialog()))],
  ])("enviando, %s fecha a janela (como na produção)", (_, close) => {
    const r = openFromMenu();
    fireEvent.click(radio(/Rafael Lima/));
    h.pending = true;
    r.rerender(<TransferPopover {...props} hideTrigger openRequest={1} />);
    expect(go().disabled).toBe(true);
    close();
    expect(dialog()).toBeNull();
  });

  it("Cancelar fecha sem chamar nada", () => {
    openFromMenu();
    fireEvent.click(tab("Cancelar"));
    expect(dialog()).toBeNull();
    expect(h.transfer).not.toHaveBeenCalled();
  });

  it("sem conversa o gatilho fica desligado, como hoje", () => {
    render(<TransferPopover conversationId={null} />);
    expect(document.querySelector("button")!.disabled).toBe(true);
  });

  it("clássica: sem janela e com o menu de sempre", () => {
    setD4(false);
    render(<TransferPopover {...props} />);
    fireEvent.click(document.querySelector("button")!);
    expect(dialog()).toBeNull();
    expect(screen.getByText("Escolha um agente e/ou um departamento.")).toBeTruthy();
    expect(screen.queryByText("Dado pendente")).toBeNull();
  });

  it("a tela continua exigindo a permissão de transferir nos dois lugares", () => {
    const src = readFileSync("src/app/(app)/inbox/_v2-client.tsx", "utf8");
    const guarded = src.match(/<RequirePermission permission="conversation:transfer">(?:(?!<\/RequirePermission>)[\s\S])*?<TransferPopover/g);
    expect(guarded).toHaveLength(2);
  });


  it("fila de cada pessoa: leva a Distribuição; por departamento o dado ainda não existe", () => {
    openFromMenu();
    const cap = () => dialog().querySelector(".d4-xfd-cap")!;
    expect(cap().textContent).toBe("Fila de conversas de cada pessoaVeja em Distribuição");
    expect(cap().querySelector("a")?.getAttribute("href")).toBe("/widgets/distribution");
    fireEvent.click(inDialog().getByRole("button", { ...q, name: "Departamento" }));
    expect(cap().textContent).toContain("Dado pendente");
  });
});
