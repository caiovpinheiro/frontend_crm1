/** @vitest-environment jsdom */
/**
 * Interface CLÁSSICA com o quadro do funil respondendo erro: a página inteira, chamadas, o que as consultas
 * entregam à tela a cada mudança, cache e HTML. O retrato foi gravado no código do main 6876bc97 (antes de
 * `loadError`); o mesmo teste roda depois, sem regravar.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const router = { push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), refresh: vi.fn() };
const params = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => params,
  usePathname: () => "/pipeline",
  useParams: () => ({}),
}));
const session = { status: "authenticated", data: { user: { id: "u1", role: "ADMIN" } } };
vi.mock("next-auth/react", () => ({ useSession: () => session, signOut: vi.fn() }));
vi.mock("@/hooks/use-sse", async (orig) => ({ ...(await orig<object>()), useSSE: () => {}, subscribeSSEEvents: () => () => {} }));

import KanbanV2ClientPage from "@/app/(app)/pipeline/_v2-client";
import { TooltipProvider } from "@/components/ui/tooltip";
import { queryRetry } from "@/lib/rate-limit";

const FUNIS = /\/api\/pipelines$/;
const QUADRO = /\/api\/pipelines\/p1\/board(\?|$)/;

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("ui-d4");
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe.each([
  ["quadro", QUADRO, 500],
  ["quadro", QUADRO, 403],
  ["lista de funis", FUNIS, 500],
  ["lista de funis", FUNIS, 403],
] as const)("funil na clássica: %s responde erro", (_nome, falha, status) => {
  it(`${status}: mesmas chamadas, mesmos dados para a tela, mesmo cache, mesma tela`, async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push(`${init?.method ?? "GET"} ${url}`);
      const json = (body: unknown, s = 200) => new Response(JSON.stringify(body), { status: s });
      if (falha.test(url)) return json({ message: "falhou" }, status);
      if (FUNIS.test(url)) return json([{ id: "p1", name: "Comercial", isDefault: true, stages: [] }]);
      if (url.includes("effective-permissions")) return json({ permissions: ["*"], channelGrants: [], stageGrants: [], roles: [], groups: [] });
      return json({});
    });
    // As novas tentativas são as do app (uma no quadro, quatro na lista de funis), só sem a espera.
    const esperar = globalThis.setTimeout;
    vi.stubGlobal("setTimeout", (fn: () => void, ms?: number) => esperar(fn, ms && ms >= 1000 ? 20 : ms));
    const qc = new QueryClient({ defaultOptions: { queries: { retry: queryRetry, retryDelay: 20 } } });
    const alvo = (key: readonly unknown[]) => /pipeline/.test(String(key[0]));
    const foto = (q: { queryKey: readonly unknown[]; state: { status: string; fetchStatus: string; fetchFailureCount: number; data?: unknown; error: unknown } }) =>
      JSON.stringify([q.queryKey, q.state.status, q.state.fetchStatus, q.state.fetchFailureCount, q.state.data ?? null, q.state.error ? String(q.state.error) : null]);
    const mudancas: string[] = [];
    qc.getQueryCache().subscribe((e) => {
      if (e.type === "updated" && alvo(e.query.queryKey)) mudancas.push(foto(e.query));
    });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <TooltipProvider>
          <KanbanV2ClientPage />
        </TooltipProvider>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(mudancas.some((m) => m.includes('"error","idle"'))).toBe(true), { timeout: 950 });
    await act(async () => void (await new Promise((r) => setTimeout(r, 300))));
    expect(calls.filter((c) => falha.test(c.split(" ")[1]!)).length).toBe(falha === FUNIS ? 5 : 2);
    const ids: string[] = [];
    expect({
      calls: calls.filter((c) => c.includes("/api/pipelines")),
      outras: [...new Set(calls)].sort(),
      mudancas,
      cache: qc.getQueryCache().getAll().filter((q) => alvo(q.queryKey)).map(foto).sort(),
      tela: container.textContent,
      // O número dos ids do React depende de quantos componentes já montaram: vale a ordem de aparição.
      html: container.innerHTML.replace(/_r_\w+_/g, (id) => `id${ids.indexOf(id) < 0 ? ids.push(id) - 1 : ids.indexOf(id)}`),
    }).toMatchSnapshot();
  });
});
