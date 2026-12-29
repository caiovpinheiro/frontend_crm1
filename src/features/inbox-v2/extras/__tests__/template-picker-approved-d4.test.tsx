// @vitest-environment jsdom
/** Templates do WhatsApp na nova interface: a consulta dos aprovados é só para o selo. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UI_D4_CLASS } from "@/lib/ui-variant";

vi.mock("@/features/inbox-v2/hooks", () => ({
  useMessages: () => ({ data: undefined }),
  messagesKey: (id: string) => ["messages", id],
  applyOutboundPreviewToInboxCaches: vi.fn(),
  emitConversationReopened: vi.fn(),
}));

import { TemplatePickerList } from "../template-picker-popover";

const enabled = [
  { id: "t1", metaTemplateId: "m1", metaTemplateName: "boas_vindas", label: "boas_vindas", category: "UTILITY", language: "pt_BR", bodyPreview: "Olá {{1}}!" },
];
const approved = [{ metaTemplateId: "m1", metaTemplateName: "boas_vindas" }];
let approvedStatus = 200;
const calls: string[] = [];
const onSelect = vi.fn();

function open() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TemplatePickerList conversationId="c1" selectedId={null} onSelect={onSelect} query="" onQueryChange={vi.fn()} category="all" onCategoryChange={vi.fn()} />
    </QueryClientProvider>,
  );
}

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

describe("selo Aprovado", () => {
  beforeEach(() => {
    approvedStatus = 200;
    calls.length = 0;
    onSelect.mockReset();
    document.documentElement.classList.add(UI_D4_CLASS);
    vi.stubGlobal("fetch", vi.fn(async (input: string | URL) => {
      const path = new URL(String(input), "http://localhost").pathname;
      calls.push(path);
      if (path === "/api/whatsapp-template-configs/approved") return approvedStatus === 200 ? json(approved) : json({ message: "falhou" }, approvedStatus);
      if (path === "/api/whatsapp-template-configs/agent-enabled") return json(enabled);
      return json([]);
    }));
  });
  afterEach(() => {
    cleanup();
    document.documentElement.classList.remove(UI_D4_CLASS);
    vi.unstubAllGlobals();
  });

  it("aparece no modelo que a lista de aprovados confirma", async () => {
    open();
    expect(await screen.findByText("Aprovado")).toBeTruthy();
  });

  it("se a consulta falhar, a lista segue funcionando, sem o selo e sem erro", async () => {
    approvedStatus = 500;
    open();
    const row = await screen.findByRole("button", { name: /boas_vindas.*Olá/ });
    await waitFor(() => expect(calls).toContain("/api/whatsapp-template-configs/approved"));
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText("Aprovado")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(row);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ metaTemplateId: "m1" }));
  });
});
