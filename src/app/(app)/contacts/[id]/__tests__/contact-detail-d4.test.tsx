/** @vitest-environment jsdom */
/**
 * Ficha do contato na nova interface (D4): cabeçalho com ações, Dados,
 * Negócios, Conversas e Linha do tempo (vinda de /timeline), menu "⋯"
 * com teclado e estados de carregando/erro.
 */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const st = vi.hoisted(() => ({
  contact: { data: undefined as unknown, isError: false, error: null as Error | null },
  timeline: { data: [] as unknown[], isLoading: false, isError: false },
  addNote: vi.fn(async () => ({})),
  del: vi.fn(async () => ({})),
  ask: [] as Record<string, unknown>[],
  push: vi.fn(),
  task: [] as Record<string, unknown>[],
  form: [] as Record<string, unknown>[],
  dupes: [] as Record<string, unknown>[],
  d4: true,
  perms: new Set<string>(["contact:edit", "contact:delete"]),
}));

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => st.d4 }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: st.push }) }));
vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("@/lib/public-path", () => ({ rewriteNumericPath: vi.fn(), entityPath: (base: string, e: { id: string }) => `${base}/${e.id}` }));
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: (p: string) => st.perms.has(p) }));
vi.mock("@/features/directory-v2/hooks", () => ({
  useContact: () => st.contact,
  useContactTimeline: () => st.timeline,
  useContactTags: () => ({ data: [] }),
  useUpdateContact: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAddContactNote: () => ({ mutateAsync: st.addNote, isPending: false }),
  useDeleteContact: () => ({ mutateAsync: st.del, isPending: false }),
}));
vi.mock("@/features/pipeline-v2/hooks/use-board", () => ({
  usePipelines: () => ({
    data: [{ id: "pl", stages: [{ id: "s1", position: 0 }, { id: "s2", position: 1 }] }],
  }),
}));
vi.mock("@/features/inbox-v2/extras/contact-tags-popover", () => ({
  ContactTagsPopover: () => <button type="button">tags</button>,
}));
vi.mock("@/features/inbox-v2/extras/task-dialog", () => ({
  TaskDialog: (p: Record<string, unknown>) => {
    st.task.push(p);
    return null;
  },
}));
vi.mock("../../client-page", () => ({
  ConfirmDeleteDialog: (p: Record<string, unknown>) => {
    st.ask.push(p);
    return null;
  },
  ContactFormDialog: (p: Record<string, unknown>) => {
    st.form.push(p);
    return null;
  },
  DuplicatesSheet: (p: Record<string, unknown>) => {
    st.dupes.push(p);
    return null;
  },
}));

import { ConfirmProvider } from "@/hooks/use-confirm";
import { CONV_STATUS_LABEL } from "@/components/crm/feed/event-config";
import ContactDetailClientPage from "../client-page";
import { ContactDetailD4 } from "../contact-detail-d4";

const contact = {
  id: "ct-1",
  number: 1,
  name: "Ana Costa",
  email: "ana@example.com",
  phone: "+55 11 99999-0007",
  avatarUrl: null,
  leadScore: 87,
  lifecycleStage: "SQL",
  source: "Site",
  createdAt: "2026-05-25T12:00:00Z",
  updatedAt: "2026-06-01T12:00:00Z",
  company: { id: "co", number: 1, name: "Acme Tech", domain: null },
  assignedTo: { id: "u1", name: "Gestor Demo" },
  tags: [{ tag: { id: "t1", name: "VIP", color: "#a0f" } }],
  notes: [],
  activities: [],
  deals: [
    {
      id: "d1",
      title: "Implantação",
      value: "48000",
      status: "OPEN",
      stageId: "s2",
      stageName: "Proposta",
      stageColor: "#0af",
      stage: { id: "s2", name: "Proposta", color: "#0af" },
    },
  ],
  conversations: [
    { id: "cv-1", channel: "WHATSAPP", status: "OPEN", inboxName: "Comercial", updatedAt: "2026-06-02T10:00:00Z" },
  ],
};

const timeline = [
  { kind: "note", at: "2026-06-02T15:00:00Z", note: { id: "n1", content: "Ligar amanhã", user: { id: "u1", name: "Gestor Demo" } } },
  { kind: "deal", at: "2026-06-02T09:00:00Z", event: "created", deal: { id: "d1", title: "Implantação", status: "OPEN" } },
  {
    kind: "activity",
    at: "2026-05-30T12:00:00Z",
    activity: { id: "a1", type: "CALL", title: "Follow-up", completed: true, user: { id: "u1", name: "Gestor Demo" } },
  },
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-06-02T18:00:00Z"));
  st.contact = { data: contact, isError: false, error: null };
  st.timeline = { data: timeline, isLoading: false, isError: false };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  st.task.length = 0;
  st.form.length = 0;
  st.dupes.length = 0;
  st.perms = new Set(["contact:edit", "contact:delete"]);
  vi.clearAllMocks();
});

describe("situação da conversa, nos dois modos", () => {
  afterEach(() => { st.d4 = true; vi.unstubAllGlobals(); });

  it.each(Object.entries(CONV_STATUS_LABEL))("nova interface: %s com o nome da Inbox (%s)", (status, nome) => {
    st.contact = { data: { ...contact, conversations: [{ ...contact.conversations[0], status }] }, isError: false, error: null };
    render(<ContactDetailClientPage id="ct-1" />);
    const link = within(screen.getByRole("region", { name: "Conversas" })).getByRole("link");
    expect(link.textContent).toContain(`${nome} · Comercial`);
  });

  it("clássica: segue sem a lista de conversas e sem a situação", () => {
    st.d4 = false;
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    render(<ConfirmProvider><ContactDetailClientPage id="ct-1" /></ConfirmProvider>);
    expect(document.body.textContent).toContain("Ana Costa");
    expect(document.querySelector("[class*='d4-ct-']")).toBeNull();
    expect(screen.queryByRole("region", { name: "Conversas" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/Aberta|Encerrada|Adiada/);
  });
});

describe("Ficha do contato D4", () => {
  it("mostra o cabeçalho com estágio, canal e as ações do protótipo", () => {
    render(<ContactDetailD4 id="ct-1" />);
    expect(screen.getByRole("heading", { level: 1, name: "Ana Costa" })).toBeTruthy();
    expect(screen.getByText("Acme Tech", { selector: ".d4-ct-sub" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Voltar para Contatos" }).getAttribute("href")).toBe("/contacts");
    expect(screen.getByRole("link", { name: /Mensagem/ }).getAttribute("href")).toBe("/inbox?c=cv-1");
    expect(screen.getByRole("link", { name: /Ligar/ }).getAttribute("href")).toBe("tel:+5511999990007");
    expect(screen.getByRole("button", { name: /Nova tarefa/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Agendar reunião/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mais ações do contato" })).toBeTruthy();
  });

  it("sem telefone, Ligar fica desativado", () => {
    st.contact = { data: { ...contact, phone: null }, isError: false, error: null };
    render(<ContactDetailD4 id="ct-1" />);
    const btn = screen.getByRole("button", { name: /Ligar/ }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it("Dados traz os campos da API e Negócios/Conversas viram links", () => {
    render(<ContactDetailD4 id="ct-1" />);
    // Cargo: selo no rótulo e "—" no valor.
    const cargo = [...document.querySelectorAll("dt")].find((n) => n.textContent === "Cargo Dado pendente")!;
    expect(cargo.nextElementSibling!.textContent).toBe("—");
    const dados = screen.getByRole("region", { name: "Dados" });
    const text = dados.textContent ?? "";
    expect(text).toContain("87 de 100");
    expect(text).toContain("SQL");
    expect(text).toContain("Gestor Demo");
    expect(text).toContain("Acme Tech");
    expect(within(dados).getAllByRole("button", { name: /Copiar/ })).toHaveLength(2);
    const deals = screen.getByRole("region", { name: "Negócios" });
    const deal = within(deals).getByRole("link");
    expect(deal.getAttribute("href")).toBe("/pipeline/d1");
    expect(deal.textContent).toContain("Proposta");
    expect(deal.querySelector(".d4-stage")?.getAttribute("data-si")).toBe("2");
    const convs = screen.getByRole("region", { name: "Conversas" });
    const conv = within(convs).getByRole("link");
    expect(conv.getAttribute("href")).toBe("/inbox?c=cv-1");
    expect(conv.textContent).toContain("Aberta");
    expect(conv.textContent).not.toContain("Em aberto");
  });

  it("listas vazias mostram o estado vazio", () => {
    st.contact = { data: { ...contact, deals: [], conversations: [] }, isError: false, error: null };
    render(<ContactDetailD4 id="ct-1" />);
    expect(screen.getByText("Nenhum negócio")).toBeTruthy();
    expect(screen.getByText("Nenhuma conversa")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Mensagem/ }).getAttribute("href")).toBe("/inbox");
  });

  it("Linha do tempo agrupa por dia, deixa marcos à vista e o resto em detalhes", () => {
    render(<ContactDetailD4 id="ct-1" />);
    const tl = screen.getByRole("region", { name: "Linha do tempo" });
    const days = within(tl).getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(days).toEqual(["Hoje", "30 de maio"]);
    const mile = tl.querySelector(".d4-tl-item[data-mile]");
    expect(mile?.textContent).toContain("Criou o negócio Implantação");
    expect(mile?.closest("details")).toBeNull();
    const more = tl.querySelectorAll("details");
    expect(more).toHaveLength(2);
    expect((more[0] as HTMLDetailsElement).open).toBe(true);
    expect((more[1] as HTMLDetailsElement).open).toBe(false);
    expect(more[0].querySelector('[data-tone="note"]')?.textContent).toContain("Ligar amanhã");
    expect(more[1].querySelector('[data-tone="success"]')?.textContent).toContain("Follow-up");
  });

  it("adiciona nota pela Linha do tempo", async () => {
    render(<ContactDetailD4 id="ct-1" />);
    const input = screen.getByLabelText(/nota/i);
    fireEvent.change(input, { target: { value: "  Nova nota  " } });
    await act(async () => {
      fireEvent.submit(input.closest("form")!);
    });
    expect(st.addNote).toHaveBeenCalledWith({ id: "ct-1", content: "Nova nota" });
  });

  it("Nova tarefa e Agendar reunião abrem o composer com o tipo certo", () => {
    render(<ContactDetailD4 id="ct-1" />);
    fireEvent.click(screen.getByRole("button", { name: /Nova tarefa/ }));
    expect(st.task.at(-1)).toMatchObject({ open: true, presetKind: "tarefa", contactId: "ct-1" });
    fireEvent.click(screen.getByRole("button", { name: /Agendar reunião/ }));
    expect(st.task.at(-1)).toMatchObject({ open: true, presetKind: "reuniao" });
  });

  it("menu ⋯: foco no 1º item, setas, Esc devolve o foco e Excluir confirma", async () => {
    render(<ContactDetailD4 id="ct-1" />);
    const trigger = screen.getByRole("button", { name: "Mais ações do contato" });
    fireEvent.click(trigger);
    const items = screen.getAllByRole("menuitem");
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(items[0], { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: /Editar contato/ }));
    expect(st.form.at(-1)).toMatchObject({ open: true });

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: /Mesclar com duplicata/ }));
    expect(st.dupes.at(-1)).toMatchObject({ open: true });

    fireEvent.click(trigger);
    await act(async () => {
      fireEvent.click(screen.getByRole("menuitem", { name: /Excluir contato/ }));
    });
    // A mesma janela da lista de Contatos, com o foco de volta no ⋯. Nada é apagado antes de confirmar.
    const ask = st.ask.at(-1)! as { open: boolean; count: number; name: string; onCancel: () => void; onConfirm: () => void };
    expect(ask).toMatchObject({ open: true, count: 1 });
    expect(ask.name).toBeTruthy();
    expect(document.activeElement).toBe(trigger);
    expect(st.del).not.toHaveBeenCalled();
    await act(async () => ask.onConfirm());
    expect(st.del).toHaveBeenCalledWith("ct-1");
    expect(st.push).toHaveBeenCalledWith("/contacts");
  });

  it("sem permissão, o ⋯ esconde Editar e Excluir (como na lista)", () => {
    st.perms = new Set();
    render(<ContactDetailD4 id="ct-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Mais ações do contato" }));
    const lines = screen.getAllByRole("menuitem").map((i) => [...i.querySelectorAll(".d4-menu-t > span")].map((s) => s.textContent));
    expect(lines).toEqual([
      ["Mesclar com duplicata…", "Comparar campo a campo com um registro repetido"],
      ["Arquivar", "Sai da lista; dá para desfazer"],
    ]);
    const arquivar = screen.getByRole("menuitem", { name: /Arquivar/ }) as HTMLButtonElement;
    expect(arquivar.disabled).toBe(true);
    expect(arquivar.textContent).toContain("Dado pendente");
    expect(arquivar.title).toBe("Ainda não dá para arquivar contatos.");
  });

  it("estados de carregando e erro", () => {
    st.contact = { data: undefined, isError: false, error: null };
    const { unmount } = render(<ContactDetailD4 id="ct-1" />);
    expect(screen.getByText("Carregando contato…")).toBeTruthy();
    unmount();
    st.contact = { data: undefined, isError: true, error: new Error("404") };
    render(<ContactDetailD4 id="ct-1" />);
    expect(screen.getByText("Contato não encontrado")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Voltar a Contatos" }).getAttribute("href")).toBe("/contacts");
  });
});
