/** @vitest-environment jsdom */
/**
 * O que o passo "Template" grava no fluxo, nas duas interfaces. Escrito contra a tela de antes do
 * redesenho e mantido igual depois: escolher, preencher com texto e com o atalho "{", trocar,
 * limpar e reabrir um passo antigo têm de deixar a configuração idêntica.
 */
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import receptivo from "../fixtures/receptivo-geral.json";
import { NodeConfigEditor } from "../inline-editor";

type Cfg = Record<string, unknown>;

const APROVADOS = [
  {
    metaTemplateId: "m1",
    metaTemplateName: "lembrete_prova",
    label: "Lembrete da prova",
    language: "pt_BR",
    category: "UTILITY",
    headerPreview: "Olá, {{1}}",
    bodyPreview: "Sua prova é em {{1}}, na sala {{2}}.",
    footerPreview: "Equipe",
    headerFormat: "TEXT",
    buttons: [
      { type: "QUICK_REPLY", text: "Confirmar" },
      { type: "URL", text: "Acessar prova", url: "https://prova.exemplo.com/{{1}}" },
      { type: "QUICK_REPLY", text: "Remarcar" },
    ],
  },
  {
    metaTemplateId: "m2",
    metaTemplateName: "form_clt",
    label: "Formulário CLT",
    language: "pt_BR",
    category: "MARKETING",
    bodyPreview: "Preencha o formulário, {{1}}.",
    headerFormat: "NONE",
    buttons: [{ type: "QUICK_REPLY", text: "Começar" }],
  },
  { metaTemplateId: "m3", metaTemplateName: "aviso_simples", label: "Aviso simples", language: "pt_BR", category: "UTILITY", bodyPreview: "Bom dia!", buttons: [] },
];

const json = (o: unknown) => ({ ok: true, status: 200, json: async () => o }) as unknown as Response;

let gravado: Cfg[] = [];
const ultimo = () => gravado[gravado.length - 1];

function abrir(inicial: Cfg) {
  gravado = [];
  function Passo() {
    const [config, setConfig] = useState<Cfg>(inicial);
    return (
      <NodeConfigEditor
        stepType="send_whatsapp_template"
        config={config}
        steps={[{ value: "p2", label: "Passo 2" }]}
        inheritedChannelId="ch-1"
        onChange={(next) => {
          gravado.push(next);
          setConfig(next);
        }}
      />
    );
  }
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Passo />
    </QueryClientProvider>,
  );
}

/** Abre a escolha do template (campo com o texto dado) e escolhe; confirma quando a escolha tem botão próprio. */
async function escolher(gatilho: RegExp, opcao: RegExp) {
  const abre = await waitFor(() => {
    const b = screen.getAllByRole("button").find((el) => gatilho.test(el.textContent ?? "") && !(el as HTMLButtonElement).disabled);
    if (!b) throw new Error("gatilho do template não encontrado");
    return b;
  });
  fireEvent.pointerDown(abre, { button: 0, ctrlKey: false });
  if (!document.querySelector('[role="menuitem"], [role="option"], dialog')) fireEvent.click(abre);
  const item = await waitFor(() => {
    const alvos = [...document.querySelectorAll<HTMLElement>('[role="menuitem"], [role="option"], dialog button')].filter((el) => opcao.test(el.textContent ?? ""));
    if (!alvos[0]) throw new Error("opção não encontrada");
    return alvos[0];
  });
  fireEvent.click(item);
  const confirma = screen.queryByRole("button", { name: "Usar template", hidden: true });
  if (confirma) fireEvent.click(confirma);
}

const campos = () => screen.getAllByPlaceholderText(/^(Texto ou \{ para variáveis|Ex\.: \{\{dealCustomFields)/) as HTMLInputElement[];
function digitar(el: HTMLInputElement, value: string) {
  fireEvent.change(el, { target: { value } });
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const u = String(input);
      if (u.includes("/whatsapp-template-configs/approved")) return json(APROVADOS);
      if (u.includes("/custom-fields")) return json([{ name: "codigo_da_prova", label: "Código da prova", type: "TEXT" }]);
      return json([]);
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("ui-d4");
});

const DO_MODELO = {
  buttons: [
    { id: "btn_0", title: "Confirmar", gotoStepId: "" },
    { id: "btn_1", title: "Remarcar", gotoStepId: "" },
  ],
  bodyPreview: "Sua prova é em {{1}}, na sala {{2}}.",
  languageCode: "pt_BR",
};

for (const ui of ["classica", "d4"] as const) {
  describe(`passo Template grava os mesmos dados (${ui})`, () => {
    beforeEach(() => {
      document.documentElement.classList.toggle("ui-d4", ui === "d4");
    });

    it("escolher, preencher com texto e com o atalho {, trocar e limpar", async () => {
      abrir({ timeoutMs: 60000, nextStepId: "p2" });
      await escolher(/Selecione um template/, /Lembrete da prova/);
      await waitFor(() => expect(campos()).toHaveLength(4));
      expect(ultimo()).toEqual({
        timeoutMs: 60000,
        nextStepId: "p2",
        templateName: "lembrete_prova",
        ...DO_MODELO,
        components: [
          { type: "header", parameters: [{ type: "text", text: "" }] },
          { type: "body", parameters: [{ type: "text", text: "" }, { type: "text", text: "" }] },
          { type: "button", sub_type: "url", index: "1", parameters: [{ type: "text", text: "" }] },
        ],
      });

      const [cabecalho, corpo1, corpo2, botao] = campos();
      digitar(cabecalho, "Ana");
      digitar(campos()[1], "12/11");
      expect(corpo1).toBe(campos()[1]);
      // "{" abre a lista; escolher troca o que foi digitado pelo campo do CRM.
      digitar(corpo2, "Sala {");
      fireEvent.mouseDown(await screen.findByTitle("{{deal.title}}"));
      await waitFor(() => expect(campos()[2].value).toBe("Sala {{deal.title}}"));
      digitar(botao, "{cod");
      fireEvent.mouseDown(await screen.findByTitle("{{dealCustomFields.codigo_da_prova}}"));
      await waitFor(() => expect(campos()[3].value).toBe("{{dealCustomFields.codigo_da_prova}}"));
      const preenchido = {
        timeoutMs: 60000,
        nextStepId: "p2",
        templateName: "lembrete_prova",
        ...DO_MODELO,
        components: [
          { type: "header", parameters: [{ type: "text", text: "Ana" }] },
          { type: "body", parameters: [{ type: "text", text: "12/11" }, { type: "text", text: "Sala {{deal.title}}" }] },
          { type: "button", sub_type: "url", index: "1", parameters: [{ type: "text", text: "{{dealCustomFields.codigo_da_prova}}" }] },
        ],
      };
      expect(ultimo()).toEqual(preenchido);

      // Trocar: o que era do template anterior sai.
      await escolher(/Lembrete da prova/, /Aviso simples/);
      await waitFor(() => expect(ultimo().bodyPreview).toBe("Bom dia!"));
      expect(ultimo()).toEqual({ timeoutMs: 60000, nextStepId: "p2", templateName: "aviso_simples", buttons: [], bodyPreview: "Bom dia!", languageCode: "pt_BR", components: [] });

      // Limpar a escolha só esvazia o nome.
      const antes = ultimo();
      await escolher(/Aviso simples/, /Selecione um template|Tirar template/);
      await waitFor(() => expect(ultimo().templateName).toBe(""));
      expect(ultimo()).toEqual({ ...antes, templateName: "" });
    });

    it("abrir um passo antigo já preenchido não grava nada; mexer em um campo mantém o resto", async () => {
      const salvo: Cfg = {
        __rfPos: { x: 10, y: 20 },
        __hasExplicitEdges: true,
        templateName: "lembrete_prova",
        templateLabel: "Lembrete da prova",
        templateCategory: "UTILITY",
        channelId: "ch-1",
        ...DO_MODELO,
        buttons: [
          { id: "btn_0", title: "Confirmar", gotoStepId: "p2" },
          { id: "btn_1", title: "Remarcar", gotoStepId: "" },
        ],
        components: [
          { type: "header", parameters: [{ type: "text", text: "{{contact.name|first_name}}" }] },
          { type: "body", parameters: [{ type: "text", text: "{{dealCustomFields.data}}" }, { type: "text", text: "3" }] },
          { type: "button", sub_type: "url", index: "1", parameters: [{ type: "text", text: "abc" }] },
        ],
      };
      abrir(structuredClone(salvo));
      await waitFor(() => expect(campos().map((c) => c.value)).toEqual(["{{contact.name|first_name}}", "{{dealCustomFields.data}}", "3", "abc"]));
      await act(async () => {});
      expect(gravado).toEqual([]);

      digitar(campos()[2], "4");
      const esperado = structuredClone(salvo) as { components: { parameters: { text: string }[] }[] };
      esperado.components[1].parameters[1].text = "4";
      expect(ultimo()).toEqual(esperado);
    });

    it("abrir o passo de um fluxo importado (sem prévia salva) completa só o que falta", async () => {
      const passo = (receptivo as { steps: { type: string; config: Cfg }[] }).steps.find((s) => s.config.templateName === "form_clt")!;
      abrir(structuredClone(passo.config));
      await waitFor(() => expect(gravado).toHaveLength(1));
      const esperado = {
        ...passo.config,
        buttons: [{ id: "btn_0", title: "Começar", gotoStepId: "" }],
        bodyPreview: "Preencha o formulário, {{1}}.",
        languageCode: "pt_BR",
        components: [{ type: "body", parameters: [{ type: "text", text: "" }] }],
      };
      expect(ultimo()).toEqual(esperado);
      digitar(campos()[0], "Ana");
      expect(ultimo()).toEqual({ ...esperado, components: [{ type: "body", parameters: [{ type: "text", text: "Ana" }] }] });
    });
  });
}
