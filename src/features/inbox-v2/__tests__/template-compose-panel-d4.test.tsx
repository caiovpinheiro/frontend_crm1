/** @vitest-environment jsdom */
/** Painel de template na nova interface: desenho do protótipo, mesma chamada e mesmos campos obrigatórios. */
import { readFileSync } from "node:fs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ sendTemplate: vi.fn() }));
vi.mock("@/features/inbox-v2/api", () => api);
vi.mock("@/features/inbox-v2/hooks", () => ({
  applyOutboundPreviewToInboxCaches: vi.fn(),
  emitConversationReopened: vi.fn(),
  messagesKey: (id: string) => ["messages", id] as const,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/ui/confirm-dialog", () => ({
  useConfirm: () => ({ confirm: async () => true, dialog: null }),
}));
vi.mock("@/features/inbox-v2/extras/channel-pick-modal", () => ({ ChannelPickModal: () => null }));
vi.mock("@/features/inbox-v2/extras/channel-selector", () => ({ ChannelSelector: () => null }));

import {
  TemplateComposePanel,
  type PendingTemplate,
} from "@/features/inbox-v2/extras/template-compose-panel";

const TEMPLATE = {
  name: "envio_proposta",
  content: "Oi {{1}}, segue a proposta.",
  category: "UTILITY",
  language: "pt_BR",
  metaTemplateId: "g-1",
  operatorVariables: [{ component: "body", key: "1", label: "Nome do cliente", example: "Marina" }],
} as unknown as PendingTemplate;

function renderPanel() {
  const onCancel = vi.fn();
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <TemplateComposePanel conversationId="conv-1" template={TEMPLATE} onCancel={onCancel} />
    </QueryClientProvider>,
  );
  return { container, onCancel };
}
const send = () => screen.getByRole("button", { name: "Enviar template" }) as HTMLButtonElement;

beforeEach(() => document.documentElement.classList.add("ui-d4"));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  document.documentElement.classList.remove("ui-d4");
});

describe("TemplateComposePanel na D4", () => {
  it("mostra a prévia na bolha, a categoria em português e a variável vazia", () => {
    const { container } = renderPanel();
    expect(screen.getByText("Utilidade · pt-BR · o texto não pode ser editado")).toBeTruthy();
    expect(screen.getByText("Template · envio_proposta")).toBeTruthy();
    // Sem valor, a prévia mostra o nome da variável na etiqueta.
    expect(container.querySelector(".d4-bub .d4-tplp-var")?.textContent).toBe("Nome do cliente");
    const input = screen.getByLabelText(/Nome do cliente/) as HTMLInputElement;
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("Ex.: Marina");
    expect(send().disabled).toBe(true);
    // Texto fora de <span>: no celular a regra geral esconderia o nome do botão.
    expect(send().querySelector("span")).toBeNull();
  });

  it("preenchida, a prévia acompanha e o envio leva os mesmos dados de antes", async () => {
    api.sendTemplate.mockResolvedValue({ message: { id: "m1" } });
    const { container } = renderPanel();
    fireEvent.change(screen.getByLabelText(/Nome do cliente/), { target: { value: "Ana" } });
    expect(container.querySelector(".d4-bub strong")?.textContent).toBe("Ana");
    fireEvent.click(send());
    await waitFor(() => expect(api.sendTemplate).toHaveBeenCalledTimes(1));
    expect(api.sendTemplate.mock.calls[0]).toEqual([
      "conv-1",
      {
        templateName: "envio_proposta",
        bodyPreview: "Oi Ana, segue a proposta.",
        languageCode: "pt_BR",
        components: [{ type: "body", parameters: [{ type: "text", text: "Ana" }] }],
        flowToken: null,
        flowActionData: null,
        templateGraphId: "g-1",
        channelId: null,
      },
    ]);
  });

  it("JSON do Flow inválido bloqueia o envio e mostra o erro no campo", () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText(/Nome do cliente/), { target: { value: "Ana" } });
    fireEvent.click(screen.getByRole("button", { name: "Flow (opcional)" }));
    const json = screen.getByLabelText("JSON inicial do Flow");
    fireEvent.change(json, { target: { value: "{oops" } });
    fireEvent.click(send());
    expect(screen.getByRole("alert").textContent).toBe("JSON inválido. Corrija ou deixe em branco.");
    expect(json.getAttribute("aria-invalid")).toBe("true");
    expect(api.sendTemplate).not.toHaveBeenCalled();
  });

  it("Cancelar e o X fecham o painel", () => {
    const { onCancel } = renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar template" }));
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it("fica numa camada acima das carinhas de reagir (z-10)", () => {
    const css = readFileSync("src/styles/d4-template-painel.css", "utf8");
    const z = Number(/\.d4-tplp \{[^}]*z-index: (\d+)/.exec(css)?.[1]);
    expect(z).toBeGreaterThan(10);
  });

  it("na interface atual segue o painel de sempre", () => {
    document.documentElement.classList.remove("ui-d4");
    const { container } = renderPanel();
    expect(container.querySelector(".d4-tplp")).toBeNull();
    expect(screen.getByText("Preencha e valide as variáveis")).toBeTruthy();
    expect(screen.getByText("Utility")).toBeTruthy();
  });
});
