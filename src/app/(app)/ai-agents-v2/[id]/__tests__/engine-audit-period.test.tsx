/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ urls: [] as string[] }));
vi.mock("@/lib/api", () => ({
  apiFetch: async (url: string) => {
    h.urls.push(url);
    return new Response("{}");
  },
  parseApiResponse: async () => ({ conversations: 0, engineIndex: null, byFlag: {}, items: [] }),
}));
vi.mock("../form-context", async (orig) => ({ ...(await orig<object>()), useAgentFormD4: () => false }));

import { EngineAudit, initialAuditPeriod } from "../engine-audit";

function iso(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function view() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <EngineAudit agentId="ag1" />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  h.urls = [];
  window.history.replaceState(null, "", "/");
});

describe("Auditoria do motor: período inicial pela URL", () => {
  it("com ?periodo=7d começa em 7 dias", async () => {
    window.history.replaceState(null, "", "/ai-agents-v2/ag1?section=relatorio&periodo=7d");
    view();
    const from = new Date();
    from.setDate(from.getDate() - 6);
    await waitFor(() => expect(h.urls[0]).toBe(`/api/ai-agents-v2/ag1/audit?from=${iso(from)}&to=${iso(new Date())}`));
  });

  it("sem o parâmetro começa em hoje, como antes", async () => {
    window.history.replaceState(null, "", "/ai-agents-v2/ag1?section=relatorio");
    view();
    const today = iso(new Date());
    await waitFor(() => expect(h.urls[0]).toBe(`/api/ai-agents-v2/ag1/audit?from=${today}&to=${today}`));
  });

  it("valor desconhecido cai em hoje", () => {
    expect(initialAuditPeriod("?periodo=abc")).toBe("today");
    expect(initialAuditPeriod("?periodo=30d")).toBe("30");
  });
});
