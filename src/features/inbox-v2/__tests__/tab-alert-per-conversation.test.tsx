/** @vitest-environment jsdom */
/**
 * Aviso na aba ("(1)" + balão no ícone) por conversa, não em bloco:
 * - aba com conversa aberta (Pipeline em Kanban/Flow/Lista, Inbox) só acende
 *   com mensagem DAQUELA conversa;
 * - aba sem conversa aberta acende com qualquer mensagem;
 * - focar uma aba apaga a dela e, nas outras, só o aviso das conversas que
 *   esta aba mostra.
 */
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import {
  MessageToastProvider,
  useMessageToast,
  type InboxMessageToastPayload,
} from "@/features/inbox-v2/context/message-toast-context";
import { isTabAlertActive, setTabAlert } from "@/lib/tab-badge";

const SEEN_KEY = "inbox:tab-alert-seen";

function msg(conversationId: string): InboxMessageToastPayload {
  return { conversationId, direction: "in", content: "oi" } as InboxMessageToastPayload;
}

function setup() {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MessageToastProvider>{children}</MessageToastProvider>
  );
  return renderHook(() => useMessageToast(), { wrapper });
}

/** Outra aba focou e mostra estas conversas. */
function otherTabSaw(ids: string[]) {
  act(() => {
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: SEEN_KEY,
        newValue: JSON.stringify({ at: Date.now(), conversationIds: ids }),
      }),
    );
  });
}

describe("aviso da aba por conversa", () => {
  beforeEach(() => {
    vi.spyOn(document, "hasFocus").mockReturnValue(false);
    window.localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    setTabAlert(false);
    vi.restoreAllMocks();
  });

  it("aba com conversa aberta não acende com mensagem de outro negócio", () => {
    const { result } = setup();
    act(() => {
      result.current.registerActiveConversation("conv-a");
    });
    act(() => result.current.notifyInboxMessage(msg("conv-b"), { tab: true, toast: false }));
    expect(isTabAlertActive()).toBe(false);
    act(() => result.current.notifyInboxMessage(msg("conv-a"), { tab: true, toast: false }));
    expect(isTabAlertActive()).toBe(true);
  });

  it("aba sem conversa aberta acende com qualquer mensagem", () => {
    const { result } = setup();
    act(() => result.current.notifyInboxMessage(msg("conv-x"), { tab: true, toast: false }));
    expect(isTabAlertActive()).toBe(true);
  });

  it("ver OUTRA conversa em outra aba não apaga o aviso desta", () => {
    const { result } = setup();
    act(() => {
      result.current.registerActiveConversation("conv-a");
    });
    act(() => result.current.notifyInboxMessage(msg("conv-a"), { tab: true, toast: false }));
    otherTabSaw(["conv-b"]);
    expect(isTabAlertActive()).toBe(true);
    otherTabSaw(["conv-a"]);
    expect(isTabAlertActive()).toBe(false);
  });

  it("focar uma aba sem conversa aberta não apaga as outras", () => {
    const { result } = setup();
    act(() => {
      result.current.registerActiveConversation("conv-a");
    });
    act(() => result.current.notifyInboxMessage(msg("conv-a"), { tab: true, toast: false }));
    otherTabSaw([]);
    expect(isTabAlertActive()).toBe(true);
  });

  it("aba sem conversa aberta só apaga quando todas as que acenderam foram vistas", () => {
    const { result } = setup();
    act(() => result.current.notifyInboxMessage(msg("conv-a"), { tab: true, toast: false }));
    act(() => result.current.notifyInboxMessage(msg("conv-b"), { tab: true, toast: false }));
    otherTabSaw(["conv-a"]);
    expect(isTabAlertActive()).toBe(true);
    otherTabSaw(["conv-b"]);
    expect(isTabAlertActive()).toBe(false);
  });

  it("focar a aba apaga o aviso dela e avisa as outras só das conversas que ela mostra", () => {
    const { result } = setup();
    act(() => {
      result.current.registerActiveConversation("conv-a");
    });
    act(() => result.current.notifyInboxMessage(msg("conv-a"), { tab: true, toast: false }));
    expect(isTabAlertActive()).toBe(true);
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(isTabAlertActive()).toBe(false);
    const sent = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "{}");
    expect(sent.conversationIds).toEqual(["conv-a"]);
  });
});
