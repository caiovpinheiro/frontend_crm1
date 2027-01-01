/** @vitest-environment jsdom */
/**
 * Transferir a conversa aberta (outro departamento/responsável) recarrega o
 * cartão do negócio na lateral, mesmo quando o responsável só sai depois, pela
 * distribuição em segundo plano — antes ficava o dono antigo até o F5.
 */
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sse = vi.hoisted(() => ({ handlers: null as Record<string, (data: unknown) => void> | null }));
vi.mock("@/hooks/use-sse", () => ({
  subscribeSSEEvents: (_url: string, handlers: Record<string, (data: unknown) => void>) => {
    sse.handlers = handlers;
    return () => {
      sse.handlers = null;
    };
  },
  useSSEConnected: () => true,
}));
vi.mock("@/features/inbox-v2/context/message-toast-context", () => ({
  useMessageToast: () => ({ registerActiveConversation: () => () => {} }),
}));

import {
  assignmentChangedByEvent,
  OPEN_DEAL_REFRESH_MS,
  useInboxRealtime,
} from "@/features/inbox-v2/hooks/use-realtime";

async function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const fetchDeal = vi.fn(async () => ({ id: "d1" }));
  qc.setQueryData(["inbox-conversation", "c1"], { id: "c1", assignedToId: "u1", departmentId: "dep1", status: "OPEN" });
  renderHook(
    () => {
      useInboxRealtime({ activeConversationId: "c1", currentUserId: "u_me" });
      return useQuery({ queryKey: ["deal-detail-v2", "d1"], queryFn: fetchDeal });
    },
    { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider> },
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  return fetchDeal;
}
const fire = (event: string, data: unknown) =>
  act(async () => {
    sse.handlers![event]!(data);
    await vi.advanceTimersByTimeAsync(OPEN_DEAL_REFRESH_MS + 50);
  });

describe("useInboxRealtime — negócio da conversa transferida", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("responsável novo na conversa aberta: busca o negócio de novo, uma vez", async () => {
    const fetchDeal = await setup();
    expect(fetchDeal).toHaveBeenCalledTimes(1);
    await fire("conversation_updated", { conversationId: "c1", assignedToId: "u2", departmentId: "dep2" });
    expect(fetchDeal).toHaveBeenCalledTimes(2);
  });

  it("distribuição que termina depois: só vem o aviso da linha do tempo, e o negócio é buscado", async () => {
    const fetchDeal = await setup();
    await fire("conversation_timeline_updated", { conversationId: "c1", type: "ASSIGNEE_CHANGED" });
    expect(fetchDeal).toHaveBeenCalledTimes(2);
    await fire("conversation_timeline_updated", { conversationId: "c1", type: "CONVERSATION_CLOSED" });
    await fire("conversation_timeline_updated", { conversationId: "c2", type: "ASSIGNEE_CHANGED" });
    expect(fetchDeal).toHaveBeenCalledTimes(2);
  });

  it("outra conversa, ou evento sem troca, não busca nada", async () => {
    const fetchDeal = await setup();
    await fire("conversation_updated", { conversationId: "c2", assignedToId: "u2" });
    await fire("conversation_updated", { conversationId: "c1", assignedToId: "u1", departmentId: "dep1" });
    await fire("conversation_updated", { conversationId: "c1", unreadCount: 0 });
    expect(fetchDeal).toHaveBeenCalledTimes(1);
  });

  it("linha em cache sem departamento não conta como troca", () => {
    const known = { assignedToId: "u1", departmentId: undefined };
    expect(assignmentChangedByEvent(known, { conversationId: "c1", assignedToId: "u1", departmentId: "dep1" })).toBe(false);
    expect(
      assignmentChangedByEvent(known, { conversationId: "c1", assignedToId: "u1", previousAssignedToId: "u0" }),
    ).toBe(true);
  });
});
