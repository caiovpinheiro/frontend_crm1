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

describe("uma tentativa de discagem só", () => {
  type Hook = Awaited<ReturnType<typeof setupRegistered>>["a"];
  const dial = (hook: Hook, number: string) =>
    act(async () => {
      hook.result.current.dial(number);
      await vi.advanceTimersByTimeAsync(0);
    });

  it("clique duplo com o microfone ainda sendo conferido gera um pedido", async () => {
    let allow!: (r: { ok: true }) => void;
    h.mic.mockReturnValue(new Promise((r) => (allow = r)));
    const { a } = await setupRegistered();
    await dial(a, "11900000001");
    await dial(a, "11900000001");
    allow({ ok: true });
    await act(async () => void (await vi.advanceTimersByTimeAsync(0)));
    expect(h.dialApi4Com).toHaveBeenCalledTimes(1);
    expect(h.mic).toHaveBeenCalledTimes(1);
    expect(a.result.current).toMatchObject({ status: "call_ringing", callDirection: "outbound" });
  });

  it("dois botões diferentes ao mesmo tempo: só o primeiro liga", async () => {
    const { mount, a } = await setupRegistered();
    const b = mount();
    await act(async () => {
      a.result.current.dial("11900000001");
      b.result.current.dial("11900000002");
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(h.dialApi4Com.mock.calls.map(([n]) => n)).toEqual(["11900000001"]);
  });

  it("microfone negado libera nova tentativa", async () => {
    h.mic.mockResolvedValueOnce({ ok: false, error: "Microfone bloqueado." });
    const { a } = await setupRegistered();
    await dial(a, "11900000001");
    expect(h.dialApi4Com).not.toHaveBeenCalled();
    expect(a.result.current.error).toContain("Microfone bloqueado.");
    await dial(a, "11900000001");
    expect(h.dialApi4Com).toHaveBeenCalledTimes(1);
  });

  it("erro do servidor libera nova tentativa", async () => {
    h.dialApi4Com.mockRejectedValueOnce(new Error("Número inválido."));
    const { a } = await setupRegistered();
    await dial(a, "11900000001");
    expect(a.result.current).toMatchObject({ status: "registered", error: "Número inválido." });
    await dial(a, "11900000001");
    expect(h.dialApi4Com).toHaveBeenCalledTimes(2);
  });

  it("sem retorno da central, libera depois de 40 s; erro atrasado não derruba a nova tentativa", async () => {
    let failFirst!: (e: Error) => void;
    h.dialApi4Com.mockReturnValueOnce(new Promise((_, reject) => (failFirst = reject)));
    const { a } = await setupRegistered();
    await dial(a, "11900000001");
    await act(async () => void (await vi.advanceTimersByTimeAsync(39_000)));
    await dial(a, "11900000002");
    expect(h.dialApi4Com).toHaveBeenCalledTimes(1);
    await act(async () => void (await vi.advanceTimersByTimeAsync(1_000)));
    expect(a.result.current.status).toBe("registered");
    await dial(a, "11900000002");
    expect(h.dialApi4Com).toHaveBeenCalledTimes(2);
    failFirst(new Error("atrasado"));
    await act(async () => void (await vi.advanceTimersByTimeAsync(0)));
    expect(a.result.current).toMatchObject({ status: "call_ringing", remoteNumber: "11900000002", error: null });
  });

  it("atende sozinho a volta da central, não disca durante a ligação e libera no fim", async () => {
    const { a } = await setupRegistered();
    await dial(a, "11900000001");
    const session = fakeSession("1000");
    arrive(session);
    expect(session.answer).toHaveBeenCalledTimes(1);
    session.emit("accepted");
    expect(a.result.current).toMatchObject({ status: "call_active", remoteNumber: "11900000001" });
    await dial(a, "11900000002");
    expect(h.dialApi4Com).toHaveBeenCalledTimes(1);
    session.emit("ended");
    await dial(a, "11900000002");
    expect(h.dialApi4Com).toHaveBeenCalledTimes(2);
  });

  it("desconectar com o microfone sendo conferido não disca", async () => {
    let allow!: (r: { ok: true }) => void;
    h.mic.mockReturnValueOnce(new Promise((r) => (allow = r)));
    const { a } = await setupRegistered();
    await dial(a, "11900000001");
    act(() => a.result.current.disconnect());
    allow({ ok: true });
    await act(async () => void (await vi.advanceTimersByTimeAsync(0)));
    expect(h.dialApi4Com).not.toHaveBeenCalled();
    expect(a.result.current.status).toBe("disconnected");
  });
});
