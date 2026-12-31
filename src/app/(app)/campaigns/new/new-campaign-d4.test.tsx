/** @vitest-environment jsdom */
/**
 * Nova campanha na nova interface (D4): as 4 etapas sobre o MESMO estado e o
 * MESMO POST da janela clássica. Aqui os hooks de dados são trocados por
 * dados fixos e o que se confere é o corpo enviado, a navegação e os erros.
 */
import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  d4: true,
  push: vi.fn(),
  createMutate: vi.fn(),
  previewCalls: [] as unknown[],
  previewCount: 3,
  created: false,
  pending: false,
  refetchSegments: vi.fn(),
}));

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: h.push }) }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated" }) }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("@/features/product-tour", () => ({ PageTourButton: () => null }));
vi.mock("@/features/dashboard-v2/components/multi-select-popover", () => ({
  MultiSelectPopover: ({ label }: { label: string }) => <button type="button">{label}</button>,
}));

const CHANNELS = [
  { id: "ch1", name: "WhatsApp Oficial", type: "WHATSAPP", provider: "META_CLOUD_API", status: "CONNECTED" },
  { id: "ch2", name: "WhatsApp Celular", type: "WHATSAPP", provider: "BAILEYS_MD", status: "CONNECTED" },
  { id: "ch3", name: "WhatsApp Caído", type: "WHATSAPP", provider: "BAILEYS_MD", status: "DISCONNECTED" },
];
const TEMPLATES = [
  { name: "boas_vindas", language: "pt_BR", status: "APPROVED", category: "MARKETING", bodyPreview: "Olá, seja bem-vindo!" },
  { name: "boas_vindas", language: "en_US", status: "APPROVED", bodyPreview: "Welcome!" },
  { name: "com_variavel", language: "pt_BR", status: "APPROVED", bodyPreview: "Oi {{1}}, tudo bem?" },
  { name: "reprovado", language: "pt_BR", status: "REJECTED", bodyPreview: "Não vale" },
];
const SEGMENTS = [{ id: "sg1", name: "Clientes VIP", filters: { tagIds: ["t1"], hasPhone: true } }];
const AUTOMATIONS = [
  { id: "a1", name: "Fluxo de boas-vindas", active: true },
  { id: "a2", name: "Fluxo parado", active: false },
];
const OPTIONS = {
  tags: [{ id: "t1", name: "VIP", color: "#fff" }],
  pipelines: [],
  users: [],
};

vi.mock("@/features/campaigns/hooks", async () => {
  const React = await import("react");
  const q = <T,>(data: T) => ({ data, isLoading: false, isError: false, refetch: vi.fn() });
  return {
    useChannels: () => q(CHANNELS),
    useSegments: () => ({ ...q(SEGMENTS), refetch: h.refetchSegments }),
    useAudienceOptions: () => q(OPTIONS),
    useTemplates: () => q(TEMPLATES),
    useAutomations: () => q(AUTOMATIONS),
    useCreateCampaign: () => ({ mutate: h.createMutate, isPending: h.pending, isSuccess: h.created }),
    usePreviewAudience: () => {
      const [vars, setVars] = React.useState<unknown>(undefined);
      return {
        mutate: (f: unknown) => {
          h.previewCalls.push(f);
          setVars(f);
        },
        variables: vars,
        isPending: false,
        isError: false,
        isSuccess: vars !== undefined,
        data: vars === undefined ? undefined : { count: h.previewCount, sample: [{ id: "c1", name: "Ana Souza", phone: "+5511999990000" }] },
      };
    },
  };
});

import { escolherData } from "@/test-utils/escolher-data";
import NewCampaignClientPage from "./client-page";

const fetchMock = vi.fn(async () => ({ ok: true, json: async () => [] }));

function Page() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <NewCampaignClientPage />
    </QueryClientProvider>
  );
}

/** O passo 1 abre em "Segmento salvo" (como o protótipo); estes testes seguem o caminho por condições. */
function mount() {
  const view = render(<Page />);
  fireEvent.click(screen.getByRole("button", { name: "Condições" }));
  return view;
}
const radio = (name: RegExp | string) => screen.getByRole("radio", { name });
const next = () => fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
const stepTitle = () => screen.getByRole("heading", { level: 2, name: /Quem vai receber|O que será enviado|Quando enviar|Revise antes de criar/ });
const create = () => fireEvent.click(screen.getByRole("button", { name: "Criar campanha" }));

function typeName(v = "Black Friday") {
  fireEvent.change(screen.getByLabelText("Nome da campanha"), { target: { value: v } });
}

beforeEach(() => {
  // O dia sai do calendário, mês a mês: o "hoje" fixo deixa as datas do teste perto dele.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-11-10T12:00:00") });
  h.d4 = true;
  h.push.mockReset();
  h.createMutate.mockReset();
  h.previewCalls.length = 0;
  h.previewCount = 3;
  h.created = false;
  h.pending = false;
  h.refetchSegments.mockReset();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.unstubAllGlobals();
});

describe("Nova campanha D4 · corpo do POST", () => {
  it("template: campos de hoje, sem scheduledAt, e vai para a campanha criada", () => {
    h.createMutate.mockImplementation((_b, o) => o.onSuccess({ campaign: { id: "x", number: 7 } }));
    mount();
    typeName();
    next();
    fireEvent.click(radio(/Último canal conversado/));
    fireEvent.click(radio(/boas_vindas.*Português/));
    next();
    expect(stepTitle().textContent).toBe("Quando enviar");
    next();
    expect(stepTitle().textContent).toBe("Revise antes de criar");
    create();
    expect(h.createMutate).toHaveBeenCalledTimes(1);
    expect(h.createMutate.mock.calls[0][0]).toEqual({
      name: "Black Friday",
      type: "TEMPLATE",
      useLastConversationChannel: true,
      sendRate: 80,
      filters: { hasPhone: true },
      templateName: "boas_vindas",
      templateLanguage: "pt_BR",
    });
    expect(h.push).toHaveBeenCalledWith("/campaigns/7");
  });

  it("revisão: canal desconectado conhecido mostra o aviso com Reconectar; opt-in é caixa normal que não trava", () => {
    mount();
    typeName();
    next();
    fireEvent.click(radio(/Texto livre/));
    fireEvent.click(radio(/WhatsApp Celular/));
    fireEvent.change(screen.getByLabelText("Mensagem"), { target: { value: "Oi" } });
    next();
    next();
    expect(screen.getByRole("alert", { name: "WhatsApp desconectado" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Reconectar" }).getAttribute("href")).toBe("/settings/channels");
    const optin = screen.getByRole("checkbox", { name: /opt-in/ });
    expect(optin.hasAttribute("disabled")).toBe(false);
    fireEvent.click(optin);
    expect((optin as HTMLInputElement).checked).toBe(true);
    // O canal escolhido está conectado: o aviso geral aparece, mas a nota segue a de rascunho.
    expect(screen.queryByText("Reconecte o WhatsApp para continuar.")).toBeNull();
    expect(screen.getByText(/criada como rascunho/)).toBeTruthy();
    // Selo junto do rótulo, nunca texto solto no lugar do valor.
    expect(screen.queryByText("dado pendente")).toBeNull();
    for (const b of screen.getAllByText("Dado pendente")) expect(b.className).toContain("d4-badge");
    expect(screen.getByRole("heading", { name: /Custo estimado/ }).textContent).toContain("Dado pendente");
    // Voltar escrito e a etapa atual.
    expect(screen.getByRole("link", { name: "Voltar para Campanhas" }).textContent).toBe("Campanhas");
    expect(screen.getByText("Etapa 4 de 4 · Revisão")).toBeTruthy();
  });

  it("texto livre: canal escolhido, velocidade limitada a 20 e agendamento em ISO", () => {
    mount();
    typeName("  Aviso  ");
    next();
    fireEvent.click(radio(/Texto livre/));
    fireEvent.click(radio(/WhatsApp Celular/));
    fireEvent.change(screen.getByLabelText("Mensagem"), { target: { value: "Olá a todos" } });
    next();
    fireEvent.click(radio(/Agendar/));
    escolherData(screen.getByLabelText("Dia e hora"), "2027-12-20T10:00");
    next();
    create();
    expect(h.createMutate.mock.calls[0][0]).toEqual({
      name: "Aviso",
      type: "TEXT",
      useLastConversationChannel: false,
      sendRate: 20,
      channelId: "ch2",
      filters: { hasPhone: true },
      textContent: "Olá a todos",
      scheduledAt: new Date("2027-12-20T10:00").toISOString(),
    });
  });

  it("segmento escolhido mostra quantos contatos tem; nada de 'dado pendente' solto", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Segmento salvo" }));
    expect(screen.queryByText("dado pendente")).toBeNull();
    fireEvent.click(radio(/Clientes VIP/));
    return waitFor(() => expect(radio(/Clientes VIP/).closest("label")!.textContent).toContain("3 contatos"));
  });

  it("automação com segmento: segmentId no lugar dos filtros", () => {
    mount();
    typeName("Fluxo");
    fireEvent.click(screen.getByRole("button", { name: "Segmento salvo" }));
    fireEvent.click(radio(/Clientes VIP/));
    next();
    fireEvent.click(radio(/Automação/));
    fireEvent.click(radio(/Último canal conversado/));
    fireEvent.click(radio(/Fluxo de boas-vindas/));
    expect(screen.queryByRole("radio", { name: /Fluxo parado/ })).toBeNull();
    next();
    next();
    create();
    expect(h.createMutate.mock.calls[0][0]).toEqual({
      name: "Fluxo",
      type: "AUTOMATION",
      useLastConversationChannel: true,
      sendRate: 80,
      segmentId: "sg1",
      automationId: "a1",
    });
  });

  it("cria uma vez só, sem fetch de envio, e a revisão diz que é rascunho (o e2e confere a rede)", () => {
    mount();
    typeName();
    next();
    fireEvent.click(radio(/Último canal conversado/));
    fireEvent.click(radio(/boas_vindas.*Português/));
    next();
    next();
    create();
    const urls = fetchMock.mock.calls.map((c) => String((c as unknown[])[0]));
    expect(urls.filter((u) => /launch|schedule/.test(u))).toEqual([]);
    expect(h.createMutate).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Nada é enviado agora/)).toBeTruthy();
  });
});

describe("Nova campanha D4 · navegação e erros", () => {
  it("depois de criada, outro clique antes de trocar de página não cria de novo", () => {
    const view = mount();
    typeName();
    next();
    fireEvent.click(radio(/Último canal conversado/));
    fireEvent.click(radio(/boas_vindas.*Português/));
    next();
    next();
    create();
    h.created = true;
    view.rerender(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Criando…" }));
    expect(h.createMutate).toHaveBeenCalledTimes(1);
  });

  it("com o envio em andamento, o botão não cria de novo", () => {
    const view = mount();
    typeName();
    next();
    fireEvent.click(radio(/Último canal conversado/));
    fireEvent.click(radio(/boas_vindas.*Português/));
    next();
    next();
    h.pending = true;
    view.rerender(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Criando…" }));
    expect(h.createMutate).not.toHaveBeenCalled();
  });

  it("etapa Mensagem fala português simples; o campo Idioma mostra o nome e, ao digitar, o código", () => {
    mount();
    typeName();
    next();
    fireEvent.click(radio(/Último canal conversado/));
    expect(document.body.textContent).not.toMatch(/pt_BR|en_US|\bAPI\b|Cloud|Baileys|janela 24h/);
    const lang = screen.getByLabelText("Idioma") as HTMLInputElement;
    expect(lang.value).toBe("Português (Brasil)");
    fireEvent.focus(lang);
    expect(lang.value).toBe("pt_BR");
    fireEvent.blur(lang);
    expect(lang.value).toBe("Português (Brasil)");
  });

  it("idioma: a revisão mostra o mesmo idioma que vai no POST", () => {
    mount();
    typeName();
    next();
    fireEvent.click(radio(/Último canal conversado/));
    fireEvent.click(radio(/boas_vindas.*Português/));
    const lang = screen.getByLabelText("Idioma");

    fireEvent.change(lang, { target: { value: " " } });
    next();
    expect(screen.getByText("Informe o idioma do template.")).toBeTruthy();
    expect(stepTitle().textContent).toBe("O que será enviado");

    fireEvent.change(lang, { target: { value: "es" } });
    expect(screen.getByText(/Não há versão aprovada de “boas_vindas” em Espanhol/)).toBeTruthy();
    // há versão nesse idioma: ela passa a ser a escolhida
    fireEvent.change(lang, { target: { value: "en_US" } });
    expect((radio(/boas_vindas.*Inglês/) as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByText(/Não há versão aprovada/)).toBeNull();

    next();
    next();
    expect(screen.getAllByText("Template boas_vindas · Inglês (Estados Unidos)").length).toBe(2);
    expect(screen.queryByText(/boas_vindas · Português/)).toBeNull();
    create();
    expect(h.createMutate.mock.calls[0][0]).toMatchObject({ templateName: "boas_vindas", templateLanguage: "en_US" });
  });

  it("velocidade: passar por Texto livre não muda a de quem volta para Template", () => {
    mount();
    typeName();
    next();
    fireEvent.click(radio(/Texto livre/));
    fireEvent.click(radio(/Template Meta/));
    fireEvent.click(radio(/Último canal conversado/));
    fireEvent.click(radio(/boas_vindas.*Português/));
    next();
    next();
    expect(screen.getByText("80 msgs/s")).toBeTruthy();
    create();
    expect(h.createMutate.mock.calls[0][0].sendRate).toBe(80);
  });

  it("segmentos: relê ao abrir e ao voltar para a janela", () => {
    mount();
    expect(h.refetchSegments).toHaveBeenCalledTimes(1);
    fireEvent.focus(window);
    expect(h.refetchSegments).toHaveBeenCalledTimes(2);
  });

  it("trocar o público tira o número antigo na hora, antes de a contagem nova chegar", async () => {
    mount();
    await screen.findByText("contatos na audiência", undefined, { timeout: 2000 });
    fireEvent.click(screen.getByRole("button", { name: "Segmento salvo" }));
    fireEvent.click(radio(/Clientes VIP/));
    expect(screen.queryByText("contatos na audiência")).toBeNull();
    expect(screen.getByText(/Contando contatos/)).toBeTruthy();
    await screen.findByText("contatos na audiência", undefined, { timeout: 2000 });
    expect(h.previewCalls.at(-1)).toEqual({ tagIds: ["t1"], hasPhone: true });
  });

  it("o stepper não deixa pular etapa que ainda não foi alcançada", () => {
    mount();
    const steps = screen.getByRole("list", { name: "Etapas da campanha" });
    const s3 = within(steps).getByRole("button", { name: /Agendamento/ });
    expect(s3.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(s3);
    expect(stepTitle().textContent).toBe("Quem vai receber");
    expect(within(steps).getByRole("button", { name: /Público/ }).getAttribute("aria-current")).toBe("step");
  });

  it("nome vazio: erro inline, foco no campo e sem avançar", () => {
    mount();
    next();
    const input = screen.getByLabelText("Nome da campanha") as HTMLInputElement;
    expect(stepTitle().textContent).toBe("Quem vai receber");
    expect(screen.getByText("Informe o nome da campanha para continuar.")).toBeTruthy();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("d4cn-name-err");
    expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: "Ok" } });
    expect(screen.queryByText("Informe o nome da campanha para continuar.")).toBeNull();
  });

  it("voltar e apagar o nome: o stepper volta a validar a etapa atual", () => {
    mount();
    typeName();
    next();
    expect(stepTitle().textContent).toBe("O que será enviado");
    fireEvent.click(within(screen.getByRole("list", { name: "Etapas da campanha" })).getByRole("button", { name: /Público/ }));
    typeName("");
    fireEvent.click(within(screen.getByRole("list", { name: "Etapas da campanha" })).getByRole("button", { name: /Mensagem/ }));
    expect(stepTitle().textContent).toBe("Quem vai receber");
    expect(screen.getByText("Informe o nome da campanha para continuar.")).toBeTruthy();
  });

  it("etapa 2 pede canal e template; ao trocar o canal o template escolhido é limpo", () => {
    mount();
    typeName();
    next();
    next();
    expect(screen.getByText("Selecione um canal de envio.")).toBeTruthy();
    expect(screen.getByText("Escolha um template aprovado.")).toBeTruthy();
    expect(document.activeElement).toBe(radio(/Último canal conversado/));

    fireEvent.click(radio(/Último canal conversado/));
    fireEvent.click(radio(/boas_vindas.*Inglês/));
    expect((radio(/boas_vindas.*Inglês/) as HTMLInputElement).checked).toBe(true);
    // mesmo nome, outro idioma: a escolha é por nome + idioma
    expect((radio(/boas_vindas.*Português/) as HTMLInputElement).checked).toBe(false);

    fireEvent.click(radio(/WhatsApp Oficial/));
    expect((radio(/boas_vindas.*Inglês/) as HTMLInputElement).checked).toBe(false);
    next();
    expect(screen.getByText("Escolha um template aprovado.")).toBeTruthy();
    expect(stepTitle().textContent).toBe("O que será enviado");
  });

  it("o canal vem logo depois da lista de templates, antes de Idioma e Tipo", () => {
    mount();
    typeName();
    next();
    const before = (x: Element, y: Element) => Boolean(x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING);
    const channel = document.getElementById("d4cn-channel")!;
    expect(screen.getByText(/logo abaixo/)).toBeTruthy();
    expect(before(document.getElementById("d4cn-template")!, channel)).toBe(true);
    expect(before(channel, screen.getByLabelText("Idioma"))).toBe(true);
    expect(before(channel, radio(/Texto livre/))).toBe(true);
    fireEvent.click(radio(/Texto livre/));
    expect(document.querySelectorAll("#d4cn-channel")).toHaveLength(1);
    expect(before(document.getElementById("d4cn-channel")!, radio(/Texto livre/))).toBe(true);
  });

  it("Salvar rascunho fica desligado, com o selo e o motivo em português simples", () => {
    mount();
    const b = screen.getByRole("button", { name: "Salvar rascunho" }) as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    const badge = b.nextElementSibling!;
    expect(badge.textContent).toBe("Dado pendente");
    expect(badge.getAttribute("title")).toMatch(/só é criada no último passo/);
  });

  it("trocar o tipo também limpa o template, mas clicar no tipo já marcado não", () => {
    mount();
    typeName();
    next();
    fireEvent.click(radio(/Último canal conversado/));
    fireEvent.click(radio(/boas_vindas.*Português/));
    fireEvent.click(radio(/Template Meta/));
    expect((radio(/boas_vindas.*Português/) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(radio(/Automação/));
    fireEvent.click(radio(/Template Meta/));
    expect((radio(/boas_vindas.*Português/) as HTMLInputElement).checked).toBe(false);
  });

  it("agendar sem data bloqueia; voltar para 'Ao lançar' libera e limpa a data", () => {
    mount();
    typeName();
    next();
    fireEvent.click(radio(/Último canal conversado/));
    fireEvent.click(radio(/boas_vindas.*Português/));
    next();
    fireEvent.click(radio(/Agendar/));
    next();
    expect(stepTitle().textContent).toBe("Quando enviar");
    expect(screen.getByText("Escolha o dia e a hora do envio.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Dia e hora"));
    fireEvent.click(radio(/Ao lançar a campanha/));
    next();
    expect(stepTitle().textContent).toBe("Revise antes de criar");
    create();
    expect(h.createMutate.mock.calls[0][0]).not.toHaveProperty("scheduledAt");
  });

  it("data passada só avisa; fora do horário comercial só informa", () => {
    mount();
    typeName();
    next();
    fireEvent.click(radio(/Último canal conversado/));
    fireEvent.click(radio(/boas_vindas.*Português/));
    next();
    fireEvent.click(radio(/Agendar/));
    escolherData(screen.getByLabelText("Dia e hora"), "2027-10-01T10:00");
    expect(screen.getByText("Esta data já passou. A campanha vai sair assim que for lançada.")).toBeTruthy();
    escolherData(screen.getByLabelText("Dia e hora"), "2028-01-04T22:30");
    expect(screen.queryByText(/já passou/)).toBeNull();
    expect(screen.getByText(/Fora do horário comercial. Este envio começa às 22:30/)).toBeTruthy();
    next();
    expect(stepTitle().textContent).toBe("Revise antes de criar");
    expect(screen.getAllByText("04/01/2028 às 22:30").length).toBeGreaterThan(1);
    expect(screen.queryByText(/já passou/)).toBeNull();

    // com data passada, a revisão repete o aviso e mostra o ano
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    escolherData(screen.getByLabelText("Dia e hora"), "2027-10-01T10:00");
    next();
    expect(screen.getAllByText("01/10/2027 às 10:00").length).toBeGreaterThan(1);
    expect(screen.getByText(/já passou/)).toBeTruthy();
  });

  it("o erro do servidor aparece na revisão como alerta", () => {
    h.createMutate.mockImplementation((_b, o) => o.onError(new Error("Canal sem permissão.")));
    mount();
    typeName();
    next();
    fireEvent.click(radio(/Último canal conversado/));
    fireEvent.click(radio(/boas_vindas.*Português/));
    next();
    next();
    create();
    expect(screen.getByRole("alert").textContent).toContain("Canal sem permissão.");
  });

  it("público: conta em qualquer etapa e mostra amostra; 0 contatos só avisa", async () => {
    h.previewCount = 0;
    mount();
    await waitFor(() => expect(h.previewCalls.length).toBeGreaterThan(0), { timeout: 2000 });
    const box = await screen.findByText("contatos na audiência");
    expect(box.closest("[role=status]")?.getAttribute("data-d4-tone")).toBe("warning");
    typeName();
    next();
    expect(stepTitle().textContent).toBe("O que será enviado");
  });
});

describe("Nova campanha D4 · mapeamento de variáveis", () => {
  it("o que foi mapeado sobrevive a ir e voltar, aparece na prévia e vai no POST", async () => {
    mount();
    typeName();
    next();
    fireEvent.click(radio(/Último canal conversado/));
    fireEvent.click(radio(/com_variavel/));
    // A variável sai numa etiqueta própria: confere o texto inteiro da linha e do balão.
    const comTexto = (texto: string) =>
      [...document.querySelectorAll(".d4-cn-opt, .d4-jan-row, .d4-tpl-bub")].filter((el) => el.textContent?.includes(texto));
    expect(comTexto("Oi {{1}}, tudo bem?").length).toBeGreaterThan(1); // opção da lista + prévia sem mapa

    // sem mapear: o aviso só aparece depois de tentar avançar
    next();
    expect(stepTitle().textContent).toBe("O que será enviado");
    expect(screen.getByText("1 variável sem campo. A Meta rejeita o envio.")).toBeTruthy();

    const select = screen.getByLabelText("Variável {{1}}");
    expect(select.getAttribute("aria-invalid")).toBe("true");
    fireEvent.click(select);
    fireEvent.click(await screen.findByRole("option", { name: "Primeiro nome do contato" }));
    await waitFor(() => expect(comTexto("Oi Primeiro nome do contato, tudo bem?")).toHaveLength(1));

    next();
    expect(stepTitle().textContent).toBe("Quando enviar");
    fireEvent.click(within(screen.getByRole("list", { name: "Etapas da campanha" })).getByRole("button", { name: /Mensagem/ }));
    expect(stepTitle().textContent).toBe("O que será enviado");
    expect(screen.getByLabelText("Variável {{1}}").textContent).toContain("Primeiro nome do contato");

    next();
    next();
    create();
    const body = h.createMutate.mock.calls[0][0];
    expect(body.templateName).toBe("com_variavel");
    expect(JSON.stringify(body.templateComponents)).toContain("{{contact.name|first_name}}");
  });
});

describe("Nova campanha · interface clássica", () => {
  it("continua sendo o diálogo de 3 passos", () => {
    h.d4 = false;
    render(<Page />);
    expect(screen.getByText("Passo 1 de 3 · Defina o básico do disparo")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Etapas da campanha" })).toBeNull();
    act(() => undefined);
  });
});
