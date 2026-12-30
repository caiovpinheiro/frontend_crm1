/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let search = "";
const replace = vi.fn((url: string) => {
  search = url.split("?")[1] ?? "";
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search),
  usePathname: () => "/settings/permissions",
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { role: "ADMIN" } } }),
}));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/app/(app)/settings/_v2-shell", () => ({
  SETTINGS_HUB_BACK: { href: "/settings", label: "Configurações" },
  SettingsV2Shell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import { PermissionsD4 } from "@/app/(app)/settings/permissions/permissions-d4";
import { roleDisplayName } from "@/lib/access-role-label";

const act1 = (resource: string, label: string, ...actions: string[]) => ({ resource, label, actions: actions.map((a) => ({ action: a, label: `${label} ${a}` })) });
const CATALOG = {
  resources: [
    act1("contact", "Contatos", "view", "create", "edit", "delete", "export", "merge"),
    act1("conversation", "Conversas", "view", "claim", "delete_messages"),
    act1("deal", "Negócios", "view", "create", "edit", "delete"),
    act1("report", "Relatórios", "view", "export"),
    act1("settings", "Configurações", "team"),
    act1("nav", "Navegação", "contacts", "calls"),
  ],
};
const base = { description: "x", sharedInbox: false, mediaAccess: true, seeTeam: false, seeUnassigned: true, stageGrants: [], pipelineGrants: [], fieldGrants: [], sidebarItems: null, assignments: [], _count: { assignments: 0 } };
const person = { id: "a1", user: { id: "u2", name: "Marina Alves", email: "m@x.com" } };
const MEMBER = { ...base, id: "member", name: "MEMBER", systemPreset: "MEMBER", isSystem: true, permissions: ["nav:calls", "settings:team", "contact:view", "contact:export", "conversation:view", "velha:chave"], assignments: [person], _count: { assignments: 1 } };
const FIN = { ...base, id: "fin", name: "Financeiro", systemPreset: null, isSystem: false, permissions: ["report:view", "settings:team", "nav:contacts"], stageGrants: [{ stageId: "s9", canView: false, canEdit: false }] };
const ADMIN = { ...base, id: "admin", name: "ADMIN", systemPreset: "ADMIN", isSystem: true, permissions: ["*"] };

type Req = { m: string; p: string; body: Record<string, unknown> };
let sent: Req[] = [];
let failDelete = false;

beforeEach(() => {
  search = "";
  sent = [];
  failDelete = false;
  // O <dialog> nativo não abre no jsdom.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  const roles: Record<string, unknown> = { admin: ADMIN, member: MEMBER, fin: FIN };
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const p = new URL(String(input), "http://x").pathname;
    const m = init?.method ?? "GET";
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    if (m !== "GET") sent.push({ m, p, body });
    const J = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
    if (p === "/api/permissions/catalog") return J(CATALOG);
    if (p === "/api/users") return J([{ ...person.user, role: "MEMBER", systemOnline: true }]);
    if (p === "/api/settings/permissions") return J({ visibility: { MEMBER: "own", MANAGER: "all" }, unassigned: { MEMBER: true, MANAGER: true } });
    if (p === "/api/roles" && m === "GET") return J(Object.values(roles).map((r) => ({ ...(r as object), assignments: undefined, stageGrants: undefined })));
    if (p === "/api/roles") {
      roles.novo = { ...base, ...body, id: "novo", isSystem: false, systemPreset: null };
      return J(roles.novo, 201);
    }
    const id = /^\/api\/roles\/([^/]+)$/.exec(p)?.[1];
    if (id) {
      if (m === "DELETE") return failDelete ? J({ message: "Este grupo tem 2 membros. Mova-os para outro grupo antes de excluir." }, 400) : J({ ok: true });
      if (m === "PUT") roles[id] = { ...(roles[id] as object), ...body };
      return J(roles[id]);
    }
    return J([]);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function open(qs = "") {
  search = qs;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <PermissionsD4 denied={false} accessRole="ADMIN" />
    </QueryClientProvider>,
  );
}
const cell = (name: string) => screen.findByRole("checkbox", { name });
const save = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  });
};
const puts = () => sent.filter((r) => r.m === "PUT" && r.p.startsWith("/api/roles/"));

describe("Permissões na D4", () => {
  it("nomes em português e o Operador aberto; nada é gravado só por abrir", async () => {
    open();
    expect(await screen.findByRole("heading", { name: "Operador" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Administrador/ })).toBeTruthy();
    expect(screen.queryByText(/\b(ADMIN|MEMBER|MANAGER)\b/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
    expect(sent).toEqual([]);
  });

  // Produção (9d527c29, settings/permissions/client-page.tsx:376): o título é o nome que veio da API.
  it("papel pronto: Gestor/Operador para o código cru e o nome da API quando a organização trocou", () => {
    expect(roleDisplayName({ name: "MANAGER", systemPreset: "MANAGER" })).toBe("Gestor");
    expect(roleDisplayName({ name: "MEMBER", systemPreset: "MEMBER" })).toBe("Operador");
    expect(roleDisplayName({ name: "Consultor", systemPreset: "MEMBER" })).toBe("Consultor");
    expect(roleDisplayName({ name: "Financeiro", systemPreset: null })).toBe("Financeiro");
  });

  it("marcar uma célula grava só aquela permissão a mais, com o resto como veio", async () => {
    open();
    fireEvent.click(await cell("Criar em Contatos"));
    await save();
    await waitFor(() => expect(puts()).toHaveLength(1));
    expect(puts()[0]!.body).toEqual({
      permissions: [...MEMBER.permissions, "contact:create"],
      sidebarItems: null,
      sharedInbox: false,
      mediaAccess: true,
      stageGrants: [],
      pipelineGrants: [],
      fieldGrants: [],
    });
    // Alcance não mudou: a visibilidade da organização não é regravada.
    expect(sent).toHaveLength(1);
  });

  it("marcar uma ação liga Ver da linha; desmarcar Ver limpa a linha e o pedido leva só isso", async () => {
    open("role=fin");
    fireEvent.click(await cell("Editar em Contatos"));
    const on = async (n: string) => ((await cell(n)) as HTMLInputElement).checked;
    expect([await on("Ver em Contatos"), await on("Editar em Contatos"), await on("Criar em Contatos"), await on("Ver em Negócios")]).toEqual([true, true, false, false]);
    await save();
    await waitFor(() => expect(puts()).toHaveLength(1));
    expect(puts()[0]!.body.permissions).toEqual([...FIN.permissions, "contact:view", "contact:edit"]);
  });

  it("desmarcar Ver limpa a linha, e o pedido mantém o que a tabela não mostra", async () => {
    open();
    fireEvent.click(await cell("Ver em Contatos"));
    expect(((await cell("Exportar em Contatos")) as HTMLInputElement).checked).toBe(false);
    await save();
    const dlg = await screen.findByRole("alertdialog");
    expect(dlg.textContent).toContain("Contatos: sem acesso ao módulo");
    // Protótipo: quadrado laranja e botão sem ícone.
    expect(dlg.querySelector('[data-d4-part="confirm-ic"]')?.getAttribute("data-d4-tone")).toBe("warning");
    const go = within(dlg).getByRole("button", { name: "Retirar e salvar" });
    expect(go.querySelector("svg")).toBeNull();
    await act(async () => {
      fireEvent.click(go);
    });
    await waitFor(() => expect(puts()).toHaveLength(1));
    expect(puts()[0]!.body.permissions).toEqual(["nav:calls", "settings:team", "conversation:view", "velha:chave"]);
  });

  it("o motivo do Dado pendente chega ao leitor de tela na célula desligada", async () => {
    open();
    const box = (await cell("Criar em Inbox")) as HTMLInputElement;
    expect(box.disabled).toBe(true);
    const why = (el: Element) => document.getElementById(el.getAttribute("aria-describedby") ?? "")?.textContent;
    expect(why(box)).toBe("Criar e Editar ainda não existem para Inbox.");
    expect(why(await cell("Exportar em Empresas"))).toBe("Ver, Criar, Editar, Excluir, Exportar e Alcance ainda não existem para Empresas.");
    expect(why(screen.getByLabelText("Alcance de Contatos"))).toBe("Alcance ainda não existe para Contatos.");
    expect((await cell("Ver em Contatos")).hasAttribute("aria-describedby")).toBe(false);
  });

  it("marcar e desmarcar volta ao carregado e a barra some", async () => {
    open("role=fin");
    fireEvent.click(await cell("Ver em Contatos"));
    // Barra comum (D4SaveBar): o Salvar é o primário, legível.
    expect(screen.getByRole("button", { name: "Salvar" }).classList.contains("d4-btn-primary")).toBe(true);
    expect(screen.getByRole("region", { name: "Alterações não salvas" }).classList.contains("d4-savebar")).toBe(true);
    fireEvent.click(await cell("Ver em Contatos"));
    expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
  });

  it("retirar permissão de quem usa o papel pede confirmação antes de gravar", async () => {
    open();
    fireEvent.click(await cell("Exportar em Contatos"));
    await save();
    const dlg = await screen.findByRole("alertdialog");
    expect(within(dlg).getByText("1 pessoa tem o papel Operador.")).toBeTruthy();
    expect(dlg.textContent).toContain("Contatos: sem exportar");
    expect(sent).toEqual([]);
    await act(async () => {
      fireEvent.click(within(dlg).getByRole("button", { name: /Retirar e salvar/ }));
    });
    await waitFor(() => expect(puts()).toHaveLength(1));
    expect(puts()[0]!.body.permissions).toEqual(MEMBER.permissions.filter((k) => k !== "contact:export"));
  });

  it("Administrador: tudo marcado e travado", async () => {
    open("role=admin");
    const box = (await cell("Ver em Contatos")) as HTMLInputElement;
    expect([box.checked, box.disabled]).toEqual([true, true]);
  });

  it("duplicar cria com as permissões salvas do papel e o alcance da organização", async () => {
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Duplicar papel" }));
    const nome = (await screen.findByLabelText(/Nome do papel/)) as HTMLInputElement;
    expect(nome.value).toBe("Operador (cópia)");
    const criar = await screen.findByRole("button", { name: "Criar papel" });
    await act(async () => {
      fireEvent.click(criar);
    });
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ m: "POST", p: "/api/roles", body: { name: "Operador (cópia)", permissions: MEMBER.permissions, seeTeam: false, seeUnassigned: true } });
  });

  it("excluir mostra dentro da janela a recusa do servidor, sem a palavra grupo", async () => {
    failDelete = true;
    open("role=fin");
    fireEvent.click(await screen.findByRole("button", { name: "Excluir" }));
    const dlg = await screen.findByRole("alertdialog");
    await act(async () => {
      fireEvent.click(within(dlg).getByRole("button", { name: /Excluir papel/ }));
    });
    expect(await within(dlg).findByText("Este papel tem 2 pessoas. Mude o papel delas antes de excluir.")).toBeTruthy();
  });

  it("sem acesso: não busca papéis", async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <PermissionsD4 denied accessRole="MEMBER" />
      </QueryClientProvider>,
    );
    expect(screen.getByText("Você não tem acesso a Permissões")).toBeTruthy();
    expect(screen.getByText(/Seu papel \(Operador\)/)).toBeTruthy();
    expect(screen.queryByText("Papéis")).toBeNull();
  });
});
