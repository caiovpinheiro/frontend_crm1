/** @vitest-environment jsdom */
/**
 * Painel do negócio à direita da Inbox na nova interface (protótipo
 * `ixDealAside`): cabeçalho escuro com o negócio, Perfil/Produto no
 * segmentado e blocos marcados com `data-d4-part`; recolhido some (reabre
 * pelo botão "Negócio" do cabeçalho da conversa).
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ role: undefined as string | undefined }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "me", name: "Ana", role: session.role } }, status: "authenticated" }),
}));
const perms = vi.hoisted(() => ({ denied: [] as string[], keys: [] as string[] }));
vi.mock("@/hooks/use-my-permissions", () => ({
  useCan: (key: string) => !perms.denied.includes(key),
  useMyPermissions: () => ({ data: { permissions: perms.keys } }),
}));
vi.mock("@/components/pipeline/deal-detail/sidebar", () => ({ DealProductsSection: () => null, DealQuotasSection: () => <p>cotas do negócio</p> }));
vi.mock("@/components/pipeline/deal-detail/deal-companies-section", () => ({
  DealCompaniesSection: () => null,
  useDealCompanyList: () => ({ data: d4Acts.companies, isLoading: false }),
}));
// Ações rápidas e Próxima ação (d4-deal-actions): tarefas, softphone e empresas sem rede.
const d4Acts = vi.hoisted(() => ({
  tasks: [] as { id: string; title: string; completed: boolean; scheduledAt: string | null; createdAt: string }[],
  complete: vi.fn(),
  companies: [] as { companyId: string; isPrimary: boolean; company: { name: string } }[],
}));
vi.mock("@/features/directory-v2/hooks", () => ({
  useActivities: () => ({ data: { items: d4Acts.tasks }, isLoading: false, isError: false }),
}));
vi.mock("@/components/pipeline/deal-workspace/panels/activities", () => ({
  useCreateDealTask: () => ({ handleCreate: vi.fn(), pending: false }),
  useCompleteDealTask: () => d4Acts.complete,
}));
vi.mock("@/components/crm/activities/activity-composer", () => ({
  ActivityComposer: ({ open }: { open: boolean }) => (open ? <div role="dialog" aria-label="Nova tarefa" /> : null),
}));
vi.mock("@/features/softphone/hooks/use-calls-widget", () => ({ useCallsWidget: () => ({ enabled: true }) }));
vi.mock("@/features/softphone/hooks/use-deal-dial", () => ({
  useDealDial: () => ({ dial: vi.fn(), canDial: true, loading: false, error: null }),
}));

vi.mock("@/components/crm/tracked-info-section", () => ({
  TrackedInfoSection: () => null,
  trackedFilledCount: () => ({ filled: 0, total: 13, meta: 0 }),
}));
vi.mock("@/features/conversations-settings/hooks/use-departments", () => ({
  useDepartments: () => ({ data: [] }),
}));

import { ContactAside } from "@/components/crm/contact-aside";
import { D4Menu, type D4MenuItem } from "@/components/crm/d4";
import { TooltipProvider } from "@/components/crm/tooltip-glass";

type Contact = Parameters<typeof ContactAside>[0]["contact"];

const contact = {
  contactId: "ct1",
  name: "Ana Beatriz Costa",
  phone: "+55 11 99999-0007",
  email: "ana@example.com",
  deals: [
    {
      id: "d1",
      number: 101,
      title: "Implantação CRM Acme",
      value: 48000,
      stageId: "s2",
      stageName: "Proposta",
      pipelineName: "Vendas B2B",
      origin: "WhatsApp",
      status: "OPEN",
      funnelSegments: [
        { id: "s1", name: "Contato", color: "#999", position: 0 },
        { id: "s2", name: "Proposta", color: "#999", position: 1 },
        { id: "s3", name: "Fechamento", color: "#999", position: 2 },
      ],
      assigneeSlot: <button type="button">Gestor Demo</button>,
      customFields: [{ fieldId: "f1", label: "Segmento", value: null }],
    },
  ],
} as unknown as Contact;

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
  return (
    <QueryClientProvider client={qc}>
      <TooltipProvider>{ui}</TooltipProvider>
    </QueryClientProvider>
  );
}

// Relógio parado: as datas omitem o ano só quando é o ano atual.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 19, 12));
  document.documentElement.classList.add("ui-d4");
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
  session.role = undefined;
  perms.denied = [];
  perms.keys = [];
  document.documentElement.classList.remove("ui-d4");
  window.localStorage.clear();
});

describe("ContactAside (D4)", () => {
  it("cabeçalho escuro do negócio: título, legenda, valor, progresso e responsável", () => {
    const onToggle = vi.fn();
    render(wrap(<ContactAside contact={contact} onToggleCollapse={onToggle} />));
    const hero = document.querySelector(".d4-hero")!;
    expect(hero.getAttribute("data-si")).toBe("2");
    expect(screen.getByRole("heading", { level: 2, name: "Implantação CRM Acme" })).toBeTruthy();
    expect(hero.querySelector(".d4-hero-cap")?.textContent).toBe("#101 · Vendas B2B · Etapa 2 de 3");
    expect(hero.querySelector(".d4-hero-val")?.textContent).toMatch(/R\$\s?48\.000/);
    const steps = hero.querySelectorAll(".d4-hero-progress > li");
    expect(Array.from(steps).map((li) => li.getAttribute("data-state"))).toEqual(["done", "current", "todo"]);
    expect(hero.querySelector(".d4-hero-own")?.textContent).toBe("Gestor Demo");
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel do negócio" }));
    expect(onToggle).toHaveBeenCalled();
    // sem a abinha lateral da interface atual
    expect(screen.queryByRole("button", { name: "Recolher painel de contato" })).toBeNull();
  });

  it("Organizar seções: quadro com Concluir e linhas com setas, que gravam a mesma ordem do arrastar", () => {
    render(wrap(<ContactAside contact={contact} />));
    expect(document.querySelector(".d4-so-bar")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Organizar seções desta lateral" }));
    const ban = screen.getByRole("group", { name: "Organizar seções" });
    const names = () => [...document.querySelectorAll(".d4-so-n")].map((e) => e.textContent);
    const [a, b] = names();
    expect([a, b].sort()).toEqual(["Contato", "Negócio"]);
    fireEvent.click(screen.getByRole("button", { name: `Descer ${a}` }));
    expect(names()).toEqual([b, a]);
    expect(Object.values({ ...window.localStorage }).some((v) => String(v).includes("campos-negocio"))).toBe(true);
    fireEvent.click(within(ban).getByRole("button", { name: "Concluir" }));
    expect(document.querySelector(".d4-so-bar")).toBeNull();
    expect(screen.queryByRole("group", { name: "Organizar seções" })).toBeNull();
  });

  it("Organizar seções: admin e gestor abrem o Configurar campos; os outros só leem onde fica", async () => {
    const abre = () => {
      cleanup();
      render(wrap(<ContactAside contact={contact} contactFieldConfigSlot={<p>blocos do painel</p>} />));
      fireEvent.click(screen.getByRole("button", { name: "Organizar seções desta lateral" }));
      return screen.getByRole("group", { name: "Organizar seções" });
    };
    const semAtalho = (ban: HTMLElement) => {
      expect(ban.textContent).toContain("Veja em Configurar campos");
      expect(within(ban).queryByRole("button", { name: "Configurar campos" })).toBeNull();
    };
    session.role = "MEMBER";
    semAtalho(abre());
    session.role = "ADMIN";
    perms.denied = ["settings:custom_fields"];
    semAtalho(abre());
    perms.denied = [];
    session.role = "MANAGER";
    fireEvent.click(within(abre()).getByRole("button", { name: "Configurar campos" }));
    expect(screen.getByText("blocos do painel")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Organizar seções" })).toBeNull();
    await waitFor(() => expect(document.activeElement?.getAttribute("aria-label")).toBe("Fechar configurações"));
  });

  it("conversa sem negócio: bloco Negócio vinculado, com Criar negócio desligado e o caminho por Contatos", () => {
    render(wrap(<ContactAside contact={{ ...contact, deals: [] } as unknown as Contact} />));
    const block = screen.getByRole("region", { name: "Negócio vinculado" });
    expect(within(block).getByText("Nenhum negócio vinculado a esta conversa.")).toBeTruthy();
    expect((within(block).getByRole("button", { name: "Criar negócio" }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(block).queryByText("Dado pendente")).toBeNull();
    // Quem não vê Contatos no menu lê o caminho, sem atalho.
    expect(block.textContent).toContain("Veja em Contatos");
    expect(within(block).queryByRole("link")).toBeNull();
    cleanup();
    perms.keys = ["*"];
    render(wrap(<ContactAside contact={{ ...contact, deals: [] } as unknown as Contact} />));
    expect(screen.getByRole("link", { name: "Contatos" }).getAttribute("href")).toBe("/contacts");
    expect(screen.queryByRole("region", { name: "Campos do negócio" })).toBeNull();
  });

  it("Campos do negócio: campos fora do painel ficam em 'Mais N campos', vazio vira 'Sem valor'", () => {
    render(wrap(<ContactAside contact={contact} />));
    const fields = screen.getByRole("region", { name: "Campos do negócio" });
    expect(fields.querySelector(".d4-ficha-fld")).toBeNull();
    fireEvent.click(within(fields).getByRole("button", { name: "Mais 1 campo" }));
    const row = fields.querySelector(".d4-ficha-fld")!;
    expect(row.querySelector("dt")?.textContent).toBe("Segmento");
    expect(row.querySelector("dd")?.textContent).toBe("Sem valor");
    expect(row.hasAttribute("data-empty")).toBe(true);
    expect(within(fields).getByRole("button", { name: "Mostrar menos" })).toBeTruthy();
  });

  it("Campos do negócio do painel: uma linha por campo, com lápis (e '+' sem valor)", () => {
    const comCampos = {
      ...contact,
      panelFields: [
        { fieldId: "f1", label: "Segmento", value: "Educação", type: "TEXT", entityType: "deal", entityId: "d1" },
        { fieldId: "f2", label: "Usuários", value: "", type: "NUMBER", entityType: "deal", entityId: "d1" },
      ],
    } as unknown as Contact;
    render(wrap(<ContactAside contact={comCampos} />));
    const fields = screen.getByRole("region", { name: "Campos do negócio" });
    const labels = Array.from(fields.querySelectorAll(".d4-ficha-fld > dt")).map((n) => n.textContent);
    expect(labels).toEqual(["Segmento", "Usuários"]);
    expect(within(fields).getByRole("button", { name: "Editar Segmento" })).toBeTruthy();
    expect(within(fields).getByRole("button", { name: "Adicionar valor em Usuários" })).toBeTruthy();
    // "Segmento" está no painel: não se repete em "Mais N campos"
    expect(within(fields).queryByRole("button", { name: /^Mais/ })).toBeNull();
  });

  it("bloco Negócio como o protótipo: Valor | Criado em, Origem | Canal; Empresa depois; sem #id (está no cartão azul)", () => {
    const comCanal = {
      ...contact,
      connection: { id: "c1", name: "Vendas", type: "WHATSAPP", phoneNumber: "5511988887777" },
      deals: [{ ...contact.deals![0], createdAt: "2026-12-02T10:00:00Z" }],
    } as unknown as Contact;
    render(wrap(<ContactAside contact={comCanal} />));
    const block = screen.getByRole("region", { name: "Negócio" });
    const labels = Array.from(block.querySelectorAll("dt")).map((n) => n.textContent);
    expect(labels).toEqual(["Valor", "Criado em", "Origem", "Canal", "Empresa"]);
    expect(within(block).getByText("Sem empresa")).toBeTruthy();
    expect(block.querySelector(".d4-ficha-num")).toBeNull();
    expect(block.classList.contains("d4-ficha-titend")).toBe(true);
    expect(block.querySelector("dd")?.textContent).toMatch(/R\$\s?48\.000/);
    expect(within(block).getByText("02/12")).toBeTruthy();
    expect(document.querySelector(".d4-hero-kv")).toBeNull();
  });

  it("d4TagsNode substitui as linhas 'Do contato' / 'Da conversa'", () => {
    render(wrap(<ContactAside contact={contact} d4TagsNode={<div className="d4-ficha-tags">VIP</div>} contactTagsNode={<span>X</span>} />));
    const block = screen.getByRole("region", { name: "Tags" });
    expect(within(block).getByText("VIP")).toBeTruthy();
    expect(within(block).queryByText("Do contato")).toBeNull();
  });

  it("Tags à mostra (sem recolher), depois os blocos sem lugar no protótipo e, por último, Abrir ficha completa", () => {
    render(wrap(<ContactAside contact={contact} contactTagsNode={<span>VIP</span>} tagsNode={<span>Suporte</span>} />));
    const block = screen.getByRole("region", { name: "Tags" });
    expect(within(block).queryByRole("button", { name: /Tags/ })).toBeNull();
    const pane0 = block.parentElement!;
    // Os três blocos só da D4: mesmo cartão recolhido (ícone + título + chevron no fim).
    for (const nome of ["Campos do contato", "Informação rastreada"]) {
      const b = within(pane0).getByRole("region", { name: nome });
      expect(b.classList.contains("d4-ficha-fold")).toBe(true);
      expect(within(b).getByRole("button", { name: nome }).getAttribute("aria-expanded")).toBe("false");
      expect(b.querySelector(".d4-ficha-ic")).toBeTruthy();
    }
    expect(within(block).getByText("VIP")).toBeTruthy();
    expect(within(block).getByText("Suporte")).toBeTruthy();
    const after = block.nextElementSibling!;
    expect(after.getAttribute("aria-labelledby") ? after.textContent : "").toContain("Campos do contato");
    const ficha = screen.getByRole("link", { name: /Abrir ficha completa/ });
    expect(ficha.getAttribute("href")).toBe("/contacts/ct1");
    const pane = ficha.parentElement!;
    const last = Array.from(pane.children).filter((n) => !n.matches("[data-d4-state]")).pop();
    expect(last).toBe(ficha);
  });

  it("Perfil/Produto no segmentado e blocos marcados para o visual D4", () => {
    const { container } = render(wrap(<ContactAside contact={contact} />));
    const tabs = container.querySelector(".d4-ficha-bar")!;
    const perfil = tabs.querySelector('[data-d4-part="side-tab"][aria-pressed="true"]');
    expect(perfil?.textContent).toContain("Perfil");
    expect(container.querySelector('[data-d4-part="cas"] .d4-ficha-blk')).toBeTruthy();
    expect(container.querySelectorAll('[data-d4-part="side-tab"]')).toHaveLength(2);
  });

  it("Cotas só para quem pode abrir o Pipeline, onde elas já existiam", () => {
    const open = () => {
      render(wrap(<ContactAside contact={contact} />));
      fireEvent.click(screen.getByRole("button", { name: "Produto" }));
    };
    open();
    expect(screen.getByText("cotas do negócio")).toBeTruthy();
    cleanup();
    perms.denied = ["pipeline:view"];
    open();
    perms.denied = [];
    expect(screen.queryByText("cotas do negócio")).toBeNull();
  });

  it("cartão azul vem direto: ⋯ e Fechar no topo dele, título embaixo, sem cabeçalho do contato", () => {
    const comMenu = { ...contact, deals: [{ ...contact.deals![0], menuSlot: <button type="button">Mais ações</button> }] } as Contact;
    render(wrap(<ContactAside contact={comMenu} onToggleCollapse={() => {}} />));
    const tools = document.querySelector(".d4-hero-tools")!;
    const ordem = Array.from(tools.querySelectorAll("button")).map((b) => b.getAttribute("aria-label") ?? b.textContent);
    expect(ordem).toEqual(["Mais ações", "Fechar painel do negócio"]);
    expect(document.querySelector(".d4-hero-top > h2")?.textContent).toBe("Implantação CRM Acme");
    expect(document.querySelector(".d4-ficha-head")).toBeNull();
    expect(screen.queryByText(/toque para expandir/)).toBeNull();
  });

  // Produção (9d527c29, contact-aside.tsx:1249 e use-aside-view-mode.ts): foco ou compacta, guardada no
  // navegador em `crm:aside-view-mode`. Na nova interface a troca mora no ⋯ da ficha.
  const comMenuFor = {
    ...contact,
    deals: [{ ...contact.deals![0], menuFor: (_: D4MenuItem[], extra: D4MenuItem[] = []) => <D4Menu label="Mais ações do negócio" menuLabel="Ações do negócio" items={extra} /> }],
  } as unknown as Contact;
  it.each([
    ["com negócio, no ⋯ do cartão", comMenuFor, "Mais ações do negócio"],
    ["sem negócio, no ⋯ do cabeçalho", { ...contact, deals: [] } as unknown as Contact, "Mais ações da ficha"],
  ])("visão compacta %s: marca o estado e lembra a escolha", async (_nome, quem, botao) => {
    const abrir = async () => {
      fireEvent.click(screen.getByRole("button", { name: botao }));
      return screen.findByRole("menuitemcheckbox", { name: "Visão compacta" });
    };
    const views = () => new Set(Array.from(document.querySelectorAll(".d4-ficha-kv")).map((el) => el.getAttribute("data-view")));
    const first = render(wrap(<ContactAside contact={quem} />));
    expect(screen.queryByRole("button", { name: /^Visão/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Campos do contato/ }));
    const flds = () => document.querySelector(".d4-ficha-flds")?.getAttribute("data-view") ?? null;
    expect(flds()).toBeNull();
    const item = await abrir();
    expect(item.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(item);
    await waitFor(() => expect(flds()).toBe("compact"));
    expect(views().has("focus")).toBe(false);
    expect(window.localStorage.getItem("crm:aside-view-mode")).toBe("compact");
    first.unmount();
    render(wrap(<ContactAside contact={quem} />));
    const again = await abrir();
    expect(again.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(again);
    await waitFor(() => expect(window.localStorage.getItem("crm:aside-view-mode")).toBe("focus"));
  });

  it("nenhum campo ou ação da ficha sumiu", () => {
    const cheio = {
      ...contact,
      contactNumber: 7,
      source: "Site",
      cpf: "123.456.789-00",
      rg: "12.345.678-9",
      cep: "01310-100",
      houseNumber: "1000",
      birthDate: "1991-03-14",
      whatsappUsername: "ana.costa",
    } as unknown as Contact;
    const { container } = render(wrap(<ContactAside contact={cheio} onToggleCollapse={() => {}} siteContextNode={<p>No site agora</p>} contactFieldConfigSlot={<p>cfg</p>} dealFieldConfigSlot={<p>cfg</p>} />));
    // "Campos do contato" começa recolhido; aberto, mostra o resto do contato.
    fireEvent.click(within(screen.getByRole("region", { name: "Campos do contato" })).getByRole("button", { name: /Campos do contato/ }));
    const rotulos = Array.from(container.querySelectorAll("dt")).map((e) => e.textContent);
    for (const r of ["Origem", "Valor", "Nome", "Telefone", "E-mail", "Número do contato", "@ WhatsApp", "CPF", "RG", "CEP", "Data de nascimento"]) expect(rotulos).toContain(r);
    expect(screen.getByText("No site agora")).toBeTruthy();
    const nomes = screen.getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent ?? "");
    for (const n of ["Fechar painel do negócio", "Configurar campos de contato", "Configurar campos de negócio", "Mais 1 campo"]) expect(nomes).toContain(n);
    // Protótipo: o título de Dados não tem #número nem lápis (o número foi para Campos do contato).
    const dados = screen.getByRole("region", { name: "Dados" });
    expect(dados.querySelector(".d4-ficha-meta")).toBeNull();
    expect(within(dados).queryByRole("button", { name: "Editar dados de contato" })).toBeNull();
    expect(nomes).toEqual(expect.arrayContaining([expect.stringMatching(/Perfil/), expect.stringMatching(/Produto/)]));
    expect(screen.getByRole("region", { name: "Dados" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Negócio" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Campos do negócio" })).toBeTruthy();
  });

  it("cartão azul: probabilidade da etapa atual (winProbability de GET /api/pipelines), só em aberto", () => {
    const comProb = {
      ...contact,
      deals: [{ ...contact.deals![0], funnelSegments: contact.deals![0].funnelSegments!.map((f, i) => ({ ...f, winProbability: [10, 35, 80][i] })) }],
    } as Contact;
    const { unmount } = render(wrap(<ContactAside contact={comProb} />));
    expect(document.querySelector(".d4-hero-prob")?.textContent).toBe("35% de probabilidade");
    unmount();
    render(wrap(<ContactAside contact={{ ...comProb, deals: [{ ...comProb.deals![0], status: "WON" }] } as Contact} />));
    expect(document.querySelector(".d4-hero-prob")).toBeNull();
  });

  it("com 2 negócios, Campos do negócio do negócio aberto no cartão já vem aberto", () => {
    const dois = {
      ...contact,
      deals: [contact.deals![0], { ...contact.deals![0], id: "d2", number: 102, title: "Renovação" }],
      panelFields: [{ fieldId: "f9", label: "Segmento", value: "Educação", type: "TEXT", entityType: "deal", entityId: "d1" }],
    } as unknown as Contact;
    render(wrap(<ContactAside contact={dois} />));
    const campos = screen.getByRole("region", { name: "Campos do negócio" });
    // Protótipo: sem a seta de recolher; as linhas já aparecem.
    expect(within(campos).queryByRole("button", { name: /Campos do negócio/ })).toBeNull();
    expect(within(campos).getByText("Educação")).toBeTruthy();
  });

  it("Dados como o protótipo: sem recolher, Responsável sempre e sem Score de engajamento (o CRM não calcula)", () => {
    render(wrap(<ContactAside contact={contact} />));
    const bloco = screen.getByRole("region", { name: "Dados" });
    expect(bloco.querySelector("h2 button")).toBeNull();
    const labels = Array.from(bloco.querySelectorAll("dt")).map((n) => n.textContent);
    expect(labels).toContain("Responsável");
    expect(within(bloco).queryByRole("meter")).toBeNull();
    expect(within(bloco).queryByText(/Score de engajamento/)).toBeNull();
    expect(within(bloco).queryByText("Dado pendente")).toBeNull();
  });

  it("recolher um bloco esconde só o conteúdo dele", () => {
    render(wrap(<ContactAside contact={contact} />));
    const bloco = screen.getByRole("region", { name: "Campos do contato" });
    const botao = bloco.querySelector("h2 button")!;
    expect(botao.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(botao);
    expect(botao.getAttribute("aria-expanded")).toBe("true");
    expect(bloco.querySelector(".d4-ficha-c")).toBeTruthy();
  });

  it("perdido: selo no cartão e o motivo só no aviso abaixo", () => {
    const perdido = { ...contact, deals: [{ ...contact.deals![0], status: "LOST", lostReason: "Preço alto" }] } as Contact;
    render(wrap(<ContactAside contact={perdido} />));
    expect(document.querySelector(".d4-hero")!.getAttribute("data-si")).toBe("lost");
    expect(document.querySelector(".d4-hero .d4-badge")?.textContent).toBe("Perdido");
    expect(screen.getByRole("note").textContent).toContain("Preço alto");
    expect(screen.getAllByText(/Preço alto/)).toHaveLength(1);
  });

  it("vários negócios: o 1º abre no cartão, os outros ficam em linhas; sem cabeçalho do contato", () => {
    const onToggle = vi.fn();
    const dois = { ...contact, deals: [contact.deals![0], { ...contact.deals![0], id: "d2", number: 202, title: "Renovação" }] } as Contact;
    render(wrap(<ContactAside contact={dois} onToggleCollapse={onToggle} />));
    expect(screen.queryByRole("heading", { level: 2, name: "Ana Beatriz Costa" })).toBeNull();
    expect(document.querySelector(".d4-hero-top > h2")?.textContent).toBe("Implantação CRM Acme");
    const linha = document.querySelector(".d4-cas-deal")!;
    expect(linha.textContent).toContain("#202");
    fireEvent.click(linha);
    expect(document.querySelector(".d4-hero-top > h2")?.textContent).toBe("Renovação");
    expect(document.querySelector(".d4-cas-deal")?.textContent).toContain("#101");
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel do negócio" }));
    expect(onToggle).toHaveBeenCalled();
  });

  it("recolhido não deixa nada na tela", () => {
    const { container } = render(wrap(<ContactAside contact={contact} collapsed />));
    expect(container.innerHTML).toBe("");
  });

  it("sem negócio: cabeçalho do contato com Fechar na mesma linha", () => {
    const onToggle = vi.fn();
    render(wrap(<ContactAside contact={{ ...contact, deals: [] }} onToggleCollapse={onToggle} />));
    expect(screen.getByRole("heading", { level: 2, name: "Ana Beatriz Costa" })).toBeTruthy();
    expect(document.querySelector(".d4-hero")).toBeNull();
    expect(document.querySelector(".d4-ficha-head .d4-ficha-acts button")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel do contato" }));
    expect(onToggle).toHaveBeenCalled();
  });
});

describe("ContactAside fora da D4", () => {
  it("mantém o hero e a abinha atuais", () => {
    document.documentElement.classList.remove("ui-d4");
    render(wrap(<ContactAside contact={contact} onToggleCollapse={() => {}} />));
    expect(document.querySelector(".d4-hero, .d4-ficha")).toBeNull();
    expect(screen.getByRole("button", { name: "Recolher painel de contato" })).toBeTruthy();
  });
});

describe("ContactAside (D4) — ações rápidas, Dados e Próxima ação", () => {
  beforeEach(() => {
    window.localStorage.removeItem("crm:contact-aside:section-order-v4");
    d4Acts.tasks = [];
    d4Acts.companies = [];
    d4Acts.complete.mockReset();
  });

  it("ordem do Perfil: ações rápidas → Dados → Próxima ação → Negócio → Campos do negócio", () => {
    const { container } = render(wrap(<ContactAside contact={{ ...contact, assignee: "Marina" } as Contact} />));
    const pane = container.querySelector('[data-d4-part="aside"]')!;
    expect(pane.firstElementChild?.getAttribute("aria-label")).toBe("Ações rápidas");
    const titulos = [...pane.querySelectorAll(".d4-ficha-blk-head > h2")].map((h) => h.textContent);
    expect(titulos.slice(0, 5)).toEqual(["Dados", "Próxima ação", "Negócio", "Campos do negócio", "Campos do contato"]);
    const dados = screen.getByRole("region", { name: "Dados" });
    const rotulos = [...dados.querySelectorAll("dt")].map((n) => n.textContent);
    expect(rotulos).toEqual(["Telefone", "E-mail", "Responsável", "Etapa"]);
  });

  it("ordem com o Chat do site: … → Campos do contato → No site agora", () => {
    const { container } = render(
      wrap(<ContactAside contact={contact} siteContextNode={<section className="d4-ficha-blk" data-testid="site" />} />),
    );
    const pane = container.querySelector('[data-d4-part="aside"]')!;
    const filhos = [...pane.children];
    const contato = filhos.findIndex((n) => n.querySelector("h2")?.textContent === "Campos do contato");
    const site = filhos.findIndex((n) => n.getAttribute("data-testid") === "site");
    const pilha = filhos.findIndex((n) => n.classList.contains("d4-ficha-stack"));
    expect(pilha).toBeGreaterThan(0);
    expect(contato).toBe(pilha + 1);
    expect(site).toBe(contato + 1);
  });

  it("Campos do contato: recolhido com 'N de M preenchidos', engrenagem e lápis por linha", () => {
    const cheio = {
      ...contact,
      source: "Site",
      cpf: "123.456.789-00",
      panelFields: [
        { fieldId: "c1", label: "Curso", value: "Administração", type: "TEXT", entityType: "contact", entityId: "ct1" },
        { fieldId: "c2", label: "Turno", value: "", type: "TEXT", entityType: "contact", entityId: "ct1" },
      ],
    } as unknown as Contact;
    render(wrap(<ContactAside contact={cheio} contactFieldConfigSlot={<p>cfg</p>} />));
    const bloco = screen.getByRole("region", { name: "Campos do contato" });
    // Nome, Origem, CPF e Curso preenchidos; Turno vazio.
    expect(bloco.querySelector(".d4-ficha-sum")?.textContent).toBe("4 de 5 preenchidos");
    expect(bloco.querySelector(".d4-ficha-c")).toBeNull();
    expect(within(bloco).getByRole("button", { name: "Configurar campos de contato" })).toBeTruthy();
    // A engrenagem saiu do bloco Dados.
    expect(within(screen.getByRole("region", { name: "Dados" })).queryByRole("button", { name: "Configurar campos de contato" })).toBeNull();
    fireEvent.click(within(bloco).getByRole("button", { name: /Campos do contato/ }));
    expect(within(bloco).getByRole("button", { name: "Editar Nome" })).toBeTruthy();
    expect(within(bloco).getByRole("button", { name: "Editar Origem" })).toBeTruthy();
    expect(within(bloco).getByRole("button", { name: "Editar Curso" })).toBeTruthy();
    expect(within(bloco).getByRole("button", { name: "Adicionar valor em Turno" })).toBeTruthy();
    expect(within(bloco).getByText("123.456.789-00")).toBeTruthy();
  });

  it("E-mail: clique de mouse solta o foco (sem anel aceso depois); pelo teclado o foco fica", () => {
    render(wrap(<ContactAside contact={contact} />));
    const link = within(screen.getByRole("group", { name: "Ações rápidas" })).getByRole("link", { name: /E-mail/ });
    link.addEventListener("click", (e) => e.preventDefault());
    link.focus();
    fireEvent.click(link, { detail: 0 });
    expect(document.activeElement).toBe(link);
    fireEvent.click(link, { detail: 1 });
    expect(document.activeElement).not.toBe(link);
  });

  it("Ligar, E-mail (mailto) e Nova tarefa (abre o composer da aba Tarefas)", () => {
    render(wrap(<ContactAside contact={contact} />));
    const acts = screen.getByRole("group", { name: "Ações rápidas" });
    // Protótipo `.b-qacts`: Ligar é o 1º botão.
    expect(within(acts).getAllByRole("button")[0].getAttribute("aria-label")).toMatch(/^Ligar para/);
    expect(within(acts).getByRole("link", { name: /E-mail/ }).getAttribute("href")).toBe("mailto:ana@example.com");
    fireEvent.click(within(acts).getByRole("button", { name: "Nova tarefa" }));
    expect(screen.getByRole("dialog", { name: "Nova tarefa" })).toBeTruthy();
  });

  it("Ligar sem telefone: continua no lugar, desligado e com o motivo", () => {
    const semTel = { ...contact, phone: null } as unknown as Contact;
    render(wrap(<ContactAside contact={semTel} />));
    const acts = screen.getByRole("group", { name: "Ações rápidas" });
    const ligar = within(acts).getByRole("button", { name: /^Ligar/ });
    expect((ligar as HTMLButtonElement).disabled).toBe(true);
    expect(ligar.getAttribute("title")).toBe("O contato não tem telefone");
  });

  it("Próxima ação: a tarefa pendente mais próxima, com Concluir", () => {
    d4Acts.tasks = [
      { id: "t2", title: "Depois", completed: false, scheduledAt: "2099-01-02T10:00:00Z", createdAt: "2026-01-01T00:00:00Z" },
      { id: "t1", title: "Reunião de fechamento", completed: false, scheduledAt: "2099-01-01T10:00:00Z", createdAt: "2026-01-01T00:00:00Z" },
      { id: "t0", title: "Feita", completed: true, scheduledAt: "2000-01-01T10:00:00Z", createdAt: "2026-01-01T00:00:00Z" },
    ];
    render(wrap(<ContactAside contact={contact} />));
    const nx = screen.getByRole("region", { name: "Próxima ação" });
    expect(within(nx).getByText("Reunião de fechamento")).toBeTruthy();
    fireEvent.click(within(nx).getByRole("button", { name: "Concluir" }));
    expect(d4Acts.complete).toHaveBeenCalledWith(expect.objectContaining({ id: "t1" }));
  });

  it("Próxima ação vazia: estado do protótipo e Agendar ação", () => {
    render(wrap(<ContactAside contact={contact} />));
    const nx = screen.getByRole("region", { name: "Próxima ação" });
    expect(within(nx).getByText(/Nada agendado/)).toBeTruthy();
    expect(within(nx).getByRole("button", { name: "Agendar ação" })).toBeTruthy();
  });

  it("Campos do negócio: caixa interna, obrigatório, Sim/Não, pílulas, link e data por extenso, sem contador", () => {
    const comCampos = {
      ...contact,
      panelFields: [
        { fieldId: "f1", label: "Segmento", value: "", type: "TEXT", required: true, entityType: "deal", entityId: "d1" },
        { fieldId: "f2", label: "Decisor", value: "false", type: "BOOLEAN", entityType: "deal", entityId: "d1" },
        { fieldId: "f3", label: "Módulos", value: '["Inbox","Pipeline"]', type: "MULTI_SELECT", entityType: "deal", entityId: "d1" },
        { fieldId: "f4", label: "Proposta", value: "https://exemplo.com/p-103", type: "URL", entityType: "deal", entityId: "d1" },
        { fieldId: "f5", label: "Implantação", value: "2027-01-18", type: "DATE", entityType: "deal", entityId: "d1" },
        { fieldId: "f6", label: "Concorrente", value: "", type: "TEXT", entityType: "deal", entityId: "d1" },
      ],
    } as unknown as Contact;
    render(wrap(<ContactAside contact={comCampos} />));
    const campos = screen.getByRole("region", { name: "Campos do negócio" });
    expect(campos.classList.contains("d4-ficha-cf")).toBe(true);
    expect(campos.querySelector(".d4-ficha-sum")).toBeNull();
    expect(campos.textContent).not.toMatch(/preenchid/);
    expect(within(campos).getByRole("status").textContent).toBe("Falta preencher: Segmento");
    expect(campos.querySelector(".d4-ficha-fld[data-missing] .d4-ficha-req")).toBeTruthy();
    expect(within(campos).getByText("Obrigatório")).toBeTruthy();
    expect(within(campos).getByText("Não")).toBeTruthy();
    expect(campos.textContent).not.toMatch(/false/);
    expect([...campos.querySelectorAll(".d4-fv-opt")].map((o) => o.textContent)).toEqual(["Inbox", "Pipeline"]);
    const link = within(campos).getByRole("link", { name: /exemplo\.com\/p-103/ });
    expect(link.getAttribute("href")).toBe("https://exemplo.com/p-103");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(within(campos).getByText("18 de janeiro de 2027")).toBeTruthy();
    expect(within(campos).getByText("Sem valor")).toBeTruthy();
  });
});

