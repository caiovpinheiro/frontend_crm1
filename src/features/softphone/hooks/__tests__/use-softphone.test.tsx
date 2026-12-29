/** @vitest-environment jsdom */
/**
 * Motor do softphone: uma conexão de ramal só e uma tentativa de discagem só.
 * NENHUMA ligação real: a biblioteca SIP, a API e o microfone são falsos, e o teste
 * falha se algo tentar abrir rede de verdade (`fetch` ou `WebSocket`).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Handler = (...args: unknown[]) => void;

const h = vi.hoisted(() => ({
  uas: [] as { handlers: Record<string, (...args: unknown[]) => void>; start: () => void; stop: () => void }[],
  getMyCredentials: vi.fn(),
  dialApi4Com: vi.fn(),
  syncCalls: vi.fn(),
  mic: vi.fn(),
}));

const CREDS = {
  sipUri: "sip:1000@ramal.invalid", authUser: "1000", authPassword: "senha-falsa",
  wsServer: "wss://ramal.invalid", stunServers: [], turnServer: null,
};

vi.mock("jssip", () => ({
  WebSocketInterface: class {},
  UA: vi.fn(function () {
    const handlers: Record<string, Handler> = {};
    const ua = { handlers, start: vi.fn(), stop: vi.fn(), on: (event: string, cb: Handler) => void (handlers[event] = cb) };
    h.uas.push(ua);
    return ua;
  }),
}));
vi.mock("../../api/extensions", () => ({
  getMyCredentials: h.getMyCredentials,
  getMyCredentialsOrNull: h.getMyCredentials,
  dialApi4Com: h.dialApi4Com,
  syncCalls: h.syncCalls,
}));
vi.mock("@/lib/native/permissions", () => ({ ensureMicrophonePermission: h.mic }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated" }) }));
vi.mock("@/hooks/use-idle-enabled", () => ({ useIdleEnabled: () => true }));
vi.mock("../use-calls-widget", () => ({ useCallsWidget: () => ({ enabled: true, isLoading: false }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() } }));

const realFetch = vi.fn(() => Promise.reject(new Error("rede proibida no teste")));
const realSocket = vi.fn();

/** Sessão SIP falsa; `emit` dispara os eventos que a biblioteca dispararia. */
function fakeSession(user: string) {
  const handlers: Record<string, Handler[]> = {};
  return {
    remote_identity: { uri: { user } },
    answer: vi.fn(),
    terminate: vi.fn(),
    on: (event: string, cb: Handler) => void (handlers[event] ??= []).push(cb),
    emit: (event: string) => act(() => handlers[event]?.forEach((cb) => cb({}))),
  };
}
type FakeSession = ReturnType<typeof fakeSession>;

const arrive = (session: FakeSession, ua = h.uas[0]) =>
  act(() => ua.handlers.newRTCSession({ session, originator: "remote" }));

/** O estado do softphone mora no módulo: cada teste carrega um módulo novo. */
async function setup() {
  const { useSoftphone } = await import("../use-softphone");
  return () => renderHook(() => useSoftphone());
}

async function setupRegistered() {
  const mount = await setup();
  const a = mount();
  await act(() => a.result.current.connect());
  act(() => h.uas[0].handlers.registered());
  return { mount, a };
}

beforeEach(async () => {
  vi.resetModules();
  // Garante que a biblioteca de ligação é a falsa antes de qualquer teste.
  expect(vi.isMockFunction((await import("jssip")).UA)).toBe(true);
  vi.useFakeTimers();
  vi.stubGlobal("fetch", realFetch);
  vi.stubGlobal("WebSocket", class { constructor(url: string) { realSocket(url); } });
  realFetch.mockClear();
  realSocket.mockClear();
  h.uas.length = 0;
  h.getMyCredentials.mockReset().mockResolvedValue(CREDS);
  h.dialApi4Com.mockReset().mockResolvedValue({ ok: true, callId: null });
  h.syncCalls.mockReset().mockResolvedValue({ ok: true });
  h.mic.mockReset().mockResolvedValue({ ok: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  expect(realFetch).not.toHaveBeenCalled();
  expect(realSocket).not.toHaveBeenCalled();
});

describe("uma conexão de ramal só", () => {
  it("ícone do menu e painel montados juntos conectam o ramal uma vez", async () => {
    const { SoftphoneNavIcon } = await import("../../components/softphone-nav-icon");
    const { SoftphoneWidget } = await import("../../components/softphone-widget");
    // Respostas escalonadas: com dois `import("jssip")` no mesmo instante o vitest entrega a
    // biblioteca verdadeira para um deles (o bloqueio de WebSocket deste arquivo pegou).
    let calls = 0;
    h.getMyCredentials.mockImplementation(() => new Promise((r) => setTimeout(() => r(CREDS), 100 * calls++)));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SoftphoneNavIcon />
        <SoftphoneWidget />
      </QueryClientProvider>,
    );
    for (let i = 0; i < 10; i++) await act(async () => void (await vi.advanceTimersByTimeAsync(100)));
    expect(h.uas).toHaveLength(1);
  });

  it("desconectar no meio da conexão não deixa o ramal voltar sozinho", async () => {
    let release!: (c: typeof CREDS) => void;
    h.getMyCredentials.mockReturnValueOnce(new Promise((r) => (release = r)));
    const { result } = (await setup())();
    let pending!: Promise<void>;
    act(() => void (pending = result.current.connect()));
    act(() => result.current.disconnect());
    release(CREDS);
    await act(() => pending);
    expect(h.uas).toHaveLength(0);
    expect(result.current.status).toBe("disconnected");
  });

  it("depois de uma falha, dá para conectar de novo", async () => {
    h.getMyCredentials.mockRejectedValueOnce(new Error("sem ramal"));
    const { result } = (await setup())();
    await act(() => result.current.connect());
    expect(result.current).toMatchObject({ status: "error", error: "sem ramal" });
    await act(() => result.current.connect());
    expect(h.uas).toHaveLength(1);
  });

  it("outra ligação que toca e termina não derruba a ligação em andamento", async () => {
    const { a } = await setupRegistered();
    const current = fakeSession("11900000001");
    arrive(current);
    current.emit("accepted");
    const other = fakeSession("11900000002");
    arrive(other);
    expect(a.result.current).toMatchObject({ status: "call_ringing", remoteNumber: "11900000002" });
    other.emit("failed");
    expect(a.result.current).toMatchObject({ status: "call_active", remoteNumber: "11900000001", callDirection: "inbound" });
    act(() => a.result.current.hangup());
    expect(current.terminate).toHaveBeenCalledTimes(1);
    current.emit("ended");
    expect(a.result.current).toMatchObject({ status: "registered", remoteNumber: null });
  });

  it("o tempo segue contando se quem conectou sair da tela", async () => {
    const { mount, a } = await setupRegistered();
    const b = mount();
    const session = fakeSession("11900000001");
    arrive(session);
    session.emit("accepted");
    a.unmount();
    act(() => void vi.advanceTimersByTime(3000));
    expect(b.result.current.durationMs).toBe(3000);
    session.emit("ended");
    act(() => void vi.advanceTimersByTime(3000));
    expect(b.result.current.durationMs).toBe(0);
  });
});
