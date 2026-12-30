/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  FLOW_CATEGORY_OPTIONS,
  publishBlocker,
  toUpsertInput,
  type FlowDefDetail,
} from "@/features/legacy-v1/settings/message-models/flows-id";

import { FlowEditorD4 } from "./flow-editor-d4";
import { FLOW_CATEGORY_PT, categoryOptions, mappingOptions, newQuestion, publishProblem, publishedOrder, toDraft } from "./flow-editor-logic";

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "f1" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/settings/message-models/flows/f1",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../_v2-shell", () => ({
  SETTINGS_HUB_BACK: { href: "/settings", label: "Configurações" },
  SettingsV2Shell: ({ tabs, children }: { tabs?: React.ReactNode; children: React.ReactNode }) => (
    <main>
      {tabs}
      {children}
    </main>
  ),
}));

const field = (id: string, extra: Partial<FlowDefDetail["screens"][0]["fields"][0]> = {}) => ({
  id,
  fieldKey: `chave_${id}`,
  label: `Pergunta ${id}`,
  fieldType: "TEXT",
  options: [] as string[],
  required: false,
  sortOrder: 0,
  mapping: null,
  ...extra,
});

/** Um flow com tudo que pode vir salvo, até o que a tela não oferece mais. */
function flow(extra: Partial<FlowDefDetail> = {}): FlowDefDetail {
  return {
    id: "f1",
    name: " Matrícula ",
    status: "DRAFT",
    flowCategory: "SURVEY",
    metaFlowId: null,
    screens: [
      {
        id: "s1",
        title: "Seus dados",
        sortOrder: 0,
        fields: [
          field("a", { required: true, mapping: { targetKind: "DEAL_NATIVE", nativeKey: "title", customFieldId: null } }),
          field("b", { sortOrder: 1, fieldType: "DROPDOWN", options: ["Manhã", "Noite"], mapping: { targetKind: "CUSTOM_FIELD", nativeKey: null, customFieldId: "cf1" } }),
        ],
      },
      {
        id: "s2",
        title: "Contato",
        sortOrder: 1,
        fields: [
          field("c", { fieldType: "EMAIL", mapping: { targetKind: "CONTACT_NATIVE", nativeKey: "email", customFieldId: null } }),
          field("d", { sortOrder: 1, fieldType: "SELECT", options: ["Sim"], mapping: { targetKind: "CUSTOM_FIELD", nativeKey: null, customFieldId: "apagado" } }),
        ],
      },
    ],
    ...extra,
  };
}

/** O conteúdo salvo, sem os códigos internos: é o que o PUT tem de devolver igual. */
function content(f: FlowDefDetail) {
  return {
    name: f.name,
    flowCategory: f.flowCategory,
    screens: f.screens.map((s) => ({
      title: s.title,
      sortOrder: s.sortOrder,
      fields: s.fields.map(({ id: _id, ...rest }) => rest),
    })),
  };
}

type Call = { url: string; method: string; body: unknown };
let calls: Call[] = [];
let stored: FlowDefDetail;
let publishReply: () => Response;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });

beforeEach(() => {
  document.documentElement.classList.add("ui-d4");
  // jsdom não tem showModal/close.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  calls = [];
  stored = flow();
  publishReply = () => {
    stored = { ...stored, status: "PUBLISHED", metaFlowId: "999" };
    return json({ metaFlowId: "999" });
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (method !== "GET") calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      if (url.includes("lead-mapping-fields"))
        return json({ nativeFields: [{ key: "title", label: "Título do negócio" }], customFields: [{ id: "cf1", name: "turno", label: "Turno", type: "SELECT" }] });
      if (url.endsWith("/publish")) return publishReply();
      if (method === "PUT") {
        const b = JSON.parse(String(init?.body)) as Pick<FlowDefDetail, "name" | "flowCategory" | "screens">;
        // Como o CRM: recria telas e perguntas com códigos novos.
        stored = {
          ...stored,
          name: b.name,
          flowCategory: b.flowCategory,
          screens: b.screens.map((s, si) => ({ ...s, id: `n${si}`, fields: s.fields.map((f, fi) => ({ ...f, id: `n${si}${fi}` })) })),
        };
        return json(stored);
      }
      if (url.includes("/api/whatsapp-flow-definitions/f1")) return json(stored);
      return json({}, 404);
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function open() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FlowEditorD4 />
    </QueryClientProvider>,
  );
  await screen.findByRole("tablist", { name: "Telas do flow" });
}
const saveBar = () => screen.queryByRole("region", { name: "Alterações não salvas" });
const pick = async (combo: HTMLElement, option: RegExp) => {
  fireEvent.click(combo);
  fireEvent.click(await screen.findByRole("option", { name: option }));
};

describe("editor de Flow (D4): nada muda sozinho", () => {
  it("o que seria salvo sem mexer é igual ao que foi carregado", () => {
    expect(toUpsertInput(toDraft(flow()))).toEqual(content(flow()));
  });

  it("abrir não mostra a barra de salvar nem chama nada", async () => {
    await open();
    expect(saveBar()).toBeNull();
    expect(calls).toEqual([]);
  });

  it("publicar sem mexer pede confirmação, salva o mesmo conteúdo e depois publica", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Publicar na Meta" }));
    const janela = await screen.findByRole("alertdialog");
    expect(calls).toEqual([]);
    expect(within(janela).getByRole("list").textContent).toContain("não podem mais ser mudadas");
    fireEvent.click(within(janela).getByRole("button", { name: "Publicar na Meta" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(calls.map((c) => `${c.method} ${c.url.replace(/^.*\/api/, "/api")}`)).toEqual([
      "PUT /api/whatsapp-flow-definitions/f1",
      "POST /api/whatsapp-flow-definitions/f1/publish",
    ]);
    expect(calls[0].body).toEqual(content(flow()));
    expect(await screen.findByText("Publicado")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Publicar na Meta" })).toBeNull();
  });

  it("erro ao publicar fica na janela e dá para cancelar", async () => {
    publishReply = () => json({ message: "A Meta recusou.", validationErrors: [{ message: "Falta o rodapé" }] }, 502);
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Publicar na Meta" }));
    const janela = await screen.findByRole("alertdialog");
    fireEvent.click(within(janela).getByRole("button", { name: "Publicar na Meta" }));
    expect((await within(janela).findByRole("alert")).textContent).toBe("A Meta recusou. (Falta o rodapé)");
    fireEvent.click(within(janela).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });
});

describe("editor de Flow (D4): categoria em português", () => {
  it("cada nome guarda o código de hoje, e código desconhecido não se perde", () => {
    expect(categoryOptions("SURVEY").map((o) => o.value)).toEqual([...FLOW_CATEGORY_OPTIONS]);
    expect(categoryOptions("NOVA_DA_META").at(-1)).toMatchObject({ value: "NOVA_DA_META" });
    expect(Object.keys(FLOW_CATEGORY_PT)).toEqual([...FLOW_CATEGORY_OPTIONS]);
  });

  it("escolher Agendamento grava APPOINTMENT_BOOKING e mais nada muda", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: /^Mais opções/ }));
    await pick(screen.getByRole("combobox", { name: "Categoria" }), /^Agendamento/);
    // Barra comum (D4SaveBar): o Salvar é o primário, legível.
    expect(saveBar()!.classList.contains("d4-savebar")).toBe(true);
    expect(within(saveBar()!).getByRole("button", { name: "Salvar" }).classList.contains("d4-btn-primary")).toBe(true);
    fireEvent.click(within(saveBar()!).getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(saveBar()).toBeNull());
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toEqual({ ...content(flow()), flowCategory: "APPOINTMENT_BOOKING" });
  });
});

describe("editor de Flow (D4): edição", () => {
  it("Descartar volta ao salvo sem chamar nada", async () => {
    await open();
    const nome = screen.getByRole("textbox", { name: "Nome do flow" });
    fireEvent.change(nome, { target: { value: "Outro" } });
    fireEvent.click(within(saveBar()!).getByRole("button", { name: "Descartar" }));
    expect((nome as HTMLInputElement).value).toBe(" Matrícula ");
    expect(saveBar()).toBeNull();
    expect(calls).toEqual([]);
  });

  it("Gravar em, dentro da pergunta, grava a mesma ligação da clássica", async () => {
    await open();
    await pick(screen.getByRole("combobox", { name: "Gravar em (resposta de Pergunta a)" }), /^Turno/);
    fireEvent.click(within(saveBar()!).getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    const body = calls[0].body as ReturnType<typeof content>;
    expect(body.screens[0].fields[0].mapping).toEqual({ targetKind: "CUSTOM_FIELD", nativeKey: null, customFieldId: "cf1" });
  });

  it("flow na Meta: só Gravar em; sem publicar, sem adicionar e sem nome para editar", async () => {
    stored = flow({ status: "PUBLISHED", metaFlowId: "123" });
    await open();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Publicar na Meta" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Adicionar/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Atualizar perguntas da Meta" })).toBeTruthy();
    await pick(screen.getByRole("combobox", { name: "Gravar em (resposta de Pergunta a)" }), /^Não gravar/);
    fireEvent.click(within(saveBar()!).getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect((calls[0].body as ReturnType<typeof content>).screens[0].fields[0].mapping).toBeNull();
  });
});

/**
 * Ordem do que vai para a Meta: a mesma volta de `buildWaFlowJsonObject`, em
 * `src/lib/meta-whatsapp/build-static-wa-flow-json.ts` do backend (cada título entra direto na
 * tela; as perguntas, num formulário que vem depois). Se lá mudar, mude aqui e em `publishedOrder`.
 */
function metaOrder(body: ReturnType<typeof content>) {
  const headings: string[] = [];
  const form: string[] = [];
  for (const s of body.screens) {
    if (s.title.trim()) headings.push(s.title.trim().slice(0, 80));
    for (const f of s.fields) form.push(f.label.trim().slice(0, 80));
  }
  return [...headings, ...form];
}
const previewText = () => {
  const form = screen.getByRole("group", { name: "Formulário como o contato vê" });
  return [...form.querySelectorAll(".d4-fe-ph, .d4-fe-pl, .d4-fe-pf > .d4-fe-pbox:first-child")].map((e) => e.textContent);
};

describe("prévia na ordem da publicação", () => {
  it("a prévia do rascunho tem a mesma ordem do que é publicado", async () => {
    await open();
    const seen = previewText();
    expect(seen).toEqual(["Seus dados", "Contato", "Pergunta a", "Pergunta b", "Pergunta c", "Pergunta d"]);
    fireEvent.click(screen.getByRole("button", { name: "Publicar na Meta" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Publicar na Meta" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(seen).toEqual(metaOrder(calls[0].body as ReturnType<typeof content>));
  });

  it("tela sem título ou sem perguntas não muda a ordem", () => {
    const f = flow();
    f.screens[0].title = " ";
    f.screens.push({ id: "s3", title: "Fim", sortOrder: 2, fields: [] });
    const { titles, questions } = publishedOrder(f);
    expect([...titles.map((t) => t.text), ...questions.map((q) => q.field.label)]).toEqual(metaOrder(content(f)));
  });

  it("flow que já está na Meta mostra tela por tela e avisa na legenda", async () => {
    stored = flow({ status: "PUBLISHED", metaFlowId: "123" });
    await open();
    expect(previewText()).toEqual(["Seus dados", "Pergunta a", "Pergunta b", "Contato", "Pergunta c", "Pergunta d"]);
    expect(screen.getByText(/Se o flow foi criado neste CRM/)).toBeTruthy();
  });
});

describe("contas do editor de Flow", () => {
  it("trava a publicação nos mesmos casos da clássica", () => {
    const dup = flow();
    dup.screens[1].fields[0].fieldKey = "CHAVE_a";
    const semOpcao = flow();
    semOpcao.screens[0].fields[1].options = ["", " "];
    const vazio = flow({ screens: [{ id: "s", title: "T", sortOrder: 0, fields: [] }] });
    for (const f of [flow(), dup, semOpcao, vazio]) expect(publishProblem(f) === null).toBe(publishBlocker(f) === null);
    expect(publishProblem(dup)).toMatchObject({ screen: 1, fieldId: "c", at: "key" });
    expect(publishProblem(semOpcao)).toMatchObject({ screen: 0, fieldId: "b", at: "options" });
    expect(publishProblem(vazio)).toMatchObject({ at: "empty" });
  });

  it("pergunta nova não repete chave de outra tela", () => {
    const f = flow({
      screens: [
        { id: "s1", title: "1", sortOrder: 0, fields: [field("a", { fieldKey: "campo_1" })] },
        { id: "s2", title: "2", sortOrder: 1, fields: [] },
      ],
    });
    expect(newQuestion(f, f.screens[1]).fieldKey).toBe("campo_2");
  });

  it("ligação salva fora da lista continua à vista", () => {
    expect(mappingOptions([], [], "TEXT", "n:email", true).at(-1)).toMatchObject({ value: "n:email", label: "Campo do contato (email)" });
    expect(mappingOptions([], [], "TEXT", "cf:x", true).at(-1)).toMatchObject({ value: "cf:x", label: "Campo fora da lista" });
    expect(mappingOptions([], [{ id: "d", name: "d", label: "RG", type: "DOCUMENT" }], "TEXT", "", true)).toHaveLength(1);
    expect(mappingOptions([], [{ id: "d", name: "d", label: "RG", type: "DOCUMENT" }], "PHOTO", "", true)).toHaveLength(2);
  });
});
