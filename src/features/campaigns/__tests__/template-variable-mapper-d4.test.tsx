/** @vitest-environment jsdom */
/**
 * Variáveis do template na campanha (D4): o que vai no pedido de criação. Escrito contra a tela de
 * antes do redesenho e mantido igual depois.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CampaignTemplateVariableMapper } from "@/features/campaigns/template-variable-mapper";
import type { TemplateRow } from "@/features/campaigns/types";

const TPL: TemplateRow = {
  name: "lembrete_prova",
  language: "pt_BR",
  status: "APPROVED",
  bodyPreview: "Oi {{1}}, sua prova é {{2}}.",
  headerFormat: "IMAGE",
  headerExampleUrl: "https://midia.exemplo.com/a.jpg",
  operatorVariables: [{ key: "1", label: "Nome do aluno", crmField: "{{contact.name|first_name}}" }],
  buttons: [
    { type: "QUICK_REPLY", text: "Ok" },
    { type: "URL", text: "Ver", url: "https://prova.exemplo.com/{{1}}" },
  ],
};

beforeEach(() => {
  document.documentElement.classList.add("ui-d4");
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => [{ name: "data_prova", label: "Data da prova" }] })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("ui-d4");
});

async function escolher(rotulo: RegExp, opcao: string) {
  fireEvent.click(screen.getByLabelText(rotulo));
  fireEvent.click(await screen.findByRole("option", { name: opcao }));
}

describe("variáveis do template na campanha (D4)", () => {
  it("padrão da criação, campos escolhidos e mídia vão iguais ao de sempre", async () => {
    const onChange = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CampaignTemplateVariableMapper template={TPL} onChange={onChange} variant="d4" />
      </QueryClientProvider>,
    );
    const midia = { headerMediaSource: "template", headerMediaType: "image", headerMediaExampleUrl: "https://midia.exemplo.com/a.jpg" };
    const componentes = (b2: string, botao: string) => [
      { type: "body", parameters: [{ type: "text", text: "{{contact.name|first_name}}" }, { type: "text", text: b2 }] },
      { type: "button", sub_type: "url", index: "1", parameters: [{ type: "text", text: botao }] },
    ];
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith({ version: 1, components: componentes("", ""), ...midia }));

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    await escolher(/Variável \{\{2\}\}/, "Negócio: Data da prova");
    await escolher(/final da URL/, "Título do negócio");
    expect(onChange).toHaveBeenLastCalledWith({ version: 1, components: componentes("{{dealCustomFields.data_prova}}", "{{deal.title}}"), ...midia });
    expect(screen.getByText("Link enviado: https://prova.exemplo.com/{{deal.title}}")).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: /Campo do negócio/ }));
    await escolher(/Campo com a URL da imagem/, "Negócio: Data da prova");
    expect(onChange).toHaveBeenLastCalledWith({
      version: 1,
      components: componentes("{{dealCustomFields.data_prova}}", "{{deal.title}}"),
      headerMediaSource: "field",
      headerMediaUrl: "{{dealCustomFields.data_prova}}",
      headerMediaType: "image",
    });
  });
});
