/** @vitest-environment jsdom */
/**
 * Menu "/" com template Meta de botão URL dinâmico: os botões precisam chegar
 * ao painel de envio. Sem eles o painel não pede o final do link e a Meta
 * recusa o envio com 131008 ("Button at index 0 of type Url requires a
 * parameter").
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "u1" } }, status: "authenticated" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { useSlashMenu } from "@/components/inbox/slash-command-menu";
import { slashTemplateToPending } from "@/features/inbox-v2/extras/template-compose-panel";
import { chatTemplateSlots } from "@/components/automations/template-variables";

const BUTTONS = [
  { type: "URL", text: "Acessar sua prova", url: "https://prova.test/{{1}}" },
];
const META = [
  {
    id: "cfg-1",
    metaTemplateId: "g-1",
    metaTemplateName: "multipla_com_link_da_prova",
    label: "",
    language: "pt_BR",
    category: "UTILITY",
    bodyPreview: "Sua prova online já está disponível!",
    headerPreview: "Sua prova está liberada",
    hasButtons: true,
    buttonTypes: ["URL"],
    hasVariables: false,
    operatorVariables: [],
    buttons: BUTTONS,
  },
];

function json(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

describe("menu / — template Meta com botão URL", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        if (url.includes("/api/whatsapp-template-configs/agent-enabled")) return json(META);
        return json([]);
      }),
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("leva os botões do template até o painel, que pede o final do link", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(
      () =>
        useSlashMenu({
          draft: "/",
          setDraft: () => {},
          textareaRef: { current: null },
          onPickMetaTemplate: () => {},
          whatsappFeatures: true,
        }),
      { wrapper },
    );

    await waitFor(() =>
      expect(result.current.state.items.some((i) => i.kind === "meta-template")).toBe(true),
    );
    const item = result.current.state.items.find((i) => i.kind === "meta-template");
    if (!item || item.kind !== "meta-template") throw new Error("sem item meta-template");
    expect(item.buttons).toEqual(BUTTONS);

    const pending = slashTemplateToPending(item);
    expect(pending.buttons).toEqual(BUTTONS);
    const slots = chatTemplateSlots(
      pending.content,
      pending.headerText,
      pending.operatorVariables,
      pending.buttons,
    );
    expect(slots.some((s) => s.component === "button" && (s.buttonIndex ?? 0) === 0)).toBe(true);
  });
});
