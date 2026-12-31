/** @vitest-environment jsdom */
/**
 * Mensagem nova, tarefa e ligação do WhatsApp: na D4 saem na peça da D4 com as MESMAS ações da
 * clássica (abrir, adiar, fechar, atender); na clássica o cartão de sempre.
 */
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  d4: true,
  push: vi.fn(),
  dismiss: vi.fn(async () => {}),
  snooze: vi.fn(async () => {}),
  inbound: {} as Record<string, unknown>,
}));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: m.push }) }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated" }) }));
vi.mock("@/hooks/use-idle-enabled", () => ({ useIdleEnabled: () => true }));
vi.mock("@tanstack/react-query", async (orig) => ({ ...(await orig<object>()), useQueryClient: () => ({}) }));
vi.mock("@/features/directory-v2/hooks", () => ({
  ACTIVITY_ALERT_KEY: ["x"],
  useActivityAlert: () => ({
    data: { alert: { id: "t1", kind: "DUE", title: "Ligar para Ana", type: "CALL", scheduledAt: "2020-01-02T12:00:00Z", deal: { title: "Matrícula" } } },
  }),
  useDismissActivityAlert: () => ({ isPending: false, mutateAsync: m.dismiss }),
  useSnoozeActivityAlert: () => ({ isPending: false, mutateAsync: m.snooze }),
}));
vi.mock("@/hooks/use-whatsapp-inbound-webrtc", () => ({ useWhatsappInboundWebRtc: () => m.inbound }));

import { WhatsappIncomingCallWidget } from "@/components/inbox/whatsapp-incoming-call-widget";
import { TaskAlertCenter } from "@/components/layout/task-alert-center";
import { MessageToastProvider, useMessageToast, type InboxMessageToastPayload } from "@/features/inbox-v2/context/message-toast-context";

import { D4Toaster } from ".";

vi.setConfig({ testTimeout: 30_000 });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const wait = (ms = 30) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
const toasts = () => [...document.querySelectorAll<HTMLElement>("[data-sonner-toast]")];
const button = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === name)!;
const show = async (el: React.ReactNode) => {
  await act(async () => root.render(<>{m.d4 ? <D4Toaster /> : null}{el}</>));
};
/** Espera a condição, não um tempo fixo: o aviso é publicado num setTimeout e a máquina pode estar carregada. */
const until = (check: () => void) => waitFor(check, { timeout: 15_000, interval: 10 });
const untilCount = (n: number) => until(() => expect(toasts()).toHaveLength(n));

beforeEach(() => {
  m.d4 = true;
  vi.clearAllMocks();
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
  });
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => void toast.dismiss());
  act(() => root.unmount());
  document.body.innerHTML = "";
});

describe("mensagem nova", () => {
  let api: ReturnType<typeof useMessageToast>;
  function Grab() {
    api = useMessageToast();
    return null;
  }
  const msg = (id: string, name: string) =>
    ({ conversationId: id, direction: "in", content: "Oi, tudo bem?", card: { contact: { name } } }) as InboxMessageToastPayload;

  it("D4: um aviso por conversa no Toaster; clicar abre a conversa", async () => {
    await show(<MessageToastProvider><Grab /></MessageToastProvider>);
    act(() => {
      api.notifyInboxMessage(msg("c1", "Ana"));
      api.notifyInboxMessage(msg("c2", "Bruno"));
    });
    await untilCount(2);
    expect(document.body.textContent).toContain("Oi, tudo bem?");
    expect(document.querySelector('[class*="bottom-4"][class*="right-4"], [class*="fixed"]')).toBeNull();
    act(() => button("Ana: abrir a conversa").click());
    expect(m.push).toHaveBeenCalledTimes(1);
    expect(m.push.mock.calls[0][0]).toContain("c1");
  });

  it("clássica: nada no Toaster", async () => {
    m.d4 = false;
    await show(<MessageToastProvider><Grab /></MessageToastProvider>);
    act(() => api.notifyInboxMessage(msg("c1", "Ana")));
    await until(() => expect(document.querySelector('[class*="fixed"]')?.textContent).toContain("Ana"));
    await wait(); // prova de ausência: dá tempo de publicar, se fosse publicar
    expect(toasts()).toHaveLength(0);
  });
});

describe("alerta de tarefa", () => {
  it("D4: adiar, fechar e abrir fazem as mesmas chamadas", async () => {
    await show(<TaskAlertCenter />);
    await untilCount(1);
    expect(toasts()[0].textContent).toContain("Tarefa vencida");
    await act(async () => button("Adiar 10 min").click());
    expect(m.snooze).toHaveBeenCalledWith({ activityId: "t1", kind: "DUE" });
    await act(async () => button("Fechar alerta").click());
    expect(m.dismiss).toHaveBeenCalledWith({ activityId: "t1" });
    expect(m.push).not.toHaveBeenCalled();
    await act(async () => button("Tarefa vencida: Ligar para Ana. Abrir atividades.").click());
    expect(m.push).toHaveBeenCalledWith("/activities");
    expect(m.dismiss).toHaveBeenCalledTimes(2);
  });
});

describe("ligação do WhatsApp", () => {
  const base = { errorMsg: null, durationMs: 65000, muted: false, reject: vi.fn(), hangup: vi.fn(), toggleMute: vi.fn(), answer: vi.fn(async () => ({ ok: true })) };
  it("D4: painel de ligação da D4 com Atender e Recusar, e depois Mudo e Encerrar", async () => {
    m.inbound = { ...base, phase: "ringing" };
    await show(<WhatsappIncomingCallWidget />);
    await until(() => expect(document.querySelector(".d4-cl-dock")).not.toBeNull());
    const dock = document.querySelector(".d4-cl-dock")!;
    expect(dock.textContent).toContain("WhatsApp · chamada recebida");
    expect([...dock.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Atender", "Recusar"]);
    act(() => button("Recusar").click());
    expect(base.reject).toHaveBeenCalledTimes(1);
    m.inbound = { ...base, phase: "live" };
    await show(<WhatsappIncomingCallWidget />);
    await until(() => expect([...document.querySelectorAll(".d4-cl-dock button")].map((b) => b.textContent)).toEqual(["Mudo", "Encerrar"]));
    act(() => button("Encerrar").click());
    expect(base.hangup).toHaveBeenCalledTimes(1);
  });
});
