/** @vitest-environment jsdom */
/** Painel da ligação da nova interface e a troca com a clássica. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UI_D4_CLASS } from "@/lib/ui-variant";

const phone = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn() }));
const fetchContacts = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast }));
// O aviso de conexão sai no Toaster da D4; aqui (sonner trocado) basta o X dele.
vi.mock("@/components/crm/d4/d4-notice", () => ({
  D4Notice: ({ title, closeLabel, onClose }: { title: string; closeLabel?: string; onClose?: () => void }) => (
    <button type="button" aria-label={closeLabel} onClick={onClose}>{title}</button>
  ),
}));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated" }) }));
vi.mock("@/hooks/use-idle-enabled", () => ({ useIdleEnabled: () => true }));
vi.mock("../../hooks/use-calls-widget", () => ({ useCallsWidget: () => ({ enabled: true, isLoading: false }) }));
vi.mock("../../hooks/use-softphone", () => ({ useSoftphone: () => phone.value }));
vi.mock("../../api/extensions", () => ({ getMyCredentialsOrNull: vi.fn() }));
vi.mock("@/features/directory-v2/api", () => ({ fetchContacts }));

import { CallDockD4, type CallDockD4Props } from "../call-dock-d4";
import { SoftphoneWidget } from "../softphone-widget";

function props(over: Partial<CallDockD4Props> = {}): CallDockD4Props {
  return {
    state: "live", muted: false, durationMs: 83_000, number: "+5511987654321",
    onAnswer: vi.fn(), onHangup: vi.fn(), onToggleMute: vi.fn(), onToggleHold: vi.fn(), ...over,
  };
}
const btn = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove(UI_D4_CLASS);
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("CallDockD4", () => {
  it("em ligação: número, tempo e controles", () => {
    const p = props();
    const { container } = render(<CallDockD4 {...p} />);
    expect(screen.getByRole("region", { name: "Ligação em andamento" })).toBeTruthy();
    // só o ícone na bolinha: é por ele que o CSS pinta o lilás do protótipo
    expect(container.querySelector(".d4-cl-dockhead > .d4-avatar[data-av]:has(> svg)")).toBeTruthy();
    expect(screen.getByText("01:23")).toBeTruthy();
    expect(screen.getByText("+5511987654321")).toBeTruthy();
    fireEvent.click(btn("Mudo"));
    fireEvent.click(btn("Espera"));
    fireEvent.click(btn("Encerrar"));
    expect(p.onToggleMute).toHaveBeenCalledOnce();
    expect(p.onToggleHold).toHaveBeenCalledOnce();
    expect(p.onHangup).toHaveBeenCalledOnce();
  });

  it.each(["ringing", "live", "hold"] as const)("%s: Teclado, Transferir, Nota e Salvar desligados, com um selo só; sem link de contato", (state) => {
    render(<CallDockD4 {...props({ state })} />);
    for (const name of ["Teclado", "Transferir", "Nota", "Salvar"]) expect(btn(name).disabled).toBe(true);
    expect(screen.getAllByText("Dado pendente")).toHaveLength(1);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("chamando: o botão é Cancelar, aberto ou recolhido; Mudo e Espera esperam a ligação", () => {
    const p = props({ state: "ringing" });
    render(<CallDockD4 {...p} />);
    for (const name of ["Mudo", "Espera"]) expect(btn(name).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: /Encerrar/ })).toBeNull();
    fireEvent.click(btn("Cancelar"));
    fireEvent.click(btn(/Recolher/));
    fireEvent.click(btn("Cancelar ligação"));
    expect(p.onHangup).toHaveBeenCalledTimes(2);
  });

  it("diz se a ligação é de entrada, como o painel clássico", () => {
    const { rerender } = render(<CallDockD4 {...props({ inbound: true })} />);
    expect(screen.getByRole("status").textContent).toBe("Em ligação (entrada)");
    rerender(<CallDockD4 {...props({ inbound: true, muted: true })} />);
    expect(screen.getByRole("status").textContent).toBe("Em ligação (entrada) · microfone mudo");
    rerender(<CallDockD4 {...props({ inbound: true, state: "incoming" })} />);
    expect(screen.getByRole("status").textContent).toBe("Chamada recebida");
  });

  it("recebida: Atender e Recusar", () => {
    const p = props({ state: "incoming" });
    render(<CallDockD4 {...p} />);
    fireEvent.click(btn("Atender"));
    fireEvent.click(btn("Recusar"));
    expect(p.onAnswer).toHaveBeenCalledOnce();
    expect(p.onHangup).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: /Recolher/ })).toBeNull();
  });

  it("recolhe com Encerrar à mão, e o foco fica no mesmo botão", () => {
    const p = props();
    render(<CallDockD4 {...p} />);
    btn(/Recolher/).focus();
    fireEvent.click(btn(/Recolher/));
    expect(document.activeElement).toBe(btn(/Expandir/));
    fireEvent.click(btn("Encerrar ligação"));
    expect(p.onHangup).toHaveBeenCalledOnce();
  });

  it("anda com as setas e com o arraste, sem sair da tela", () => {
    render(<CallDockD4 {...props()} />);
    const dock = screen.getByRole("region");
    vi.spyOn(dock, "getBoundingClientRect").mockReturnValue({ left: 100, top: 100 } as DOMRect);
    const grip = btn(/Mover o painel/);
    fireEvent.keyDown(grip, { key: "ArrowRight" });
    expect(dock.style.left).toBe("116px");
    fireEvent.keyDown(grip, { key: "ArrowUp", shiftKey: true });
    expect(dock.style.top).toBe("36px");
    fireEvent.pointerDown(grip, { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(grip, { clientX: -500, clientY: 99_999 });
    expect(dock.style.left).toBe("8px");
    expect(dock.style.top).toBe(`${window.innerHeight - 8}px`);
    fireEvent.pointerUp(grip);
    fireEvent.pointerMove(grip, { clientX: 300, clientY: 300 });
    expect(dock.style.left).toBe("8px");
  });
});

describe("SoftphoneWidget", () => {
  const client = () => {
    const qc = new QueryClient();
    qc.setQueryData(["softphone", "credentials"], { authUser: "204" });
    return qc;
  };
  const state = (over: Record<string, unknown> = {}) => ({
    status: "call_ringing", muted: false, held: false, error: null, remoteNumber: "+5511987654321", callDirection: "outbound", durationMs: 0,
    connect: vi.fn(), answer: vi.fn(), hangup: vi.fn(), toggleMute: vi.fn(), toggleHold: vi.fn(), sendDtmf: vi.fn(), ...over,
  });
  const tree = (qc: QueryClient) => (
    <QueryClientProvider client={qc}>
      <SoftphoneWidget />
    </QueryClientProvider>
  );

  it("clássica continua com o painel dela e não procura contato", () => {
    phone.value = state();
    render(tree(client()));
    expect(screen.getByRole("dialog", { name: "Chamada em andamento" })).toBeTruthy();
    expect(document.querySelector(".d4-cl-dock")).toBeNull();
    expect(fetchContacts).not.toHaveBeenCalled();
  });

  it.each([
    ["recebida", { callDirection: "inbound", remoteNumber: "11987654321" }, "11987654321"],
    ["feita daqui", {}, "+5511987654321"],
    ["sem número", { remoteNumber: null }, "Desconhecido"],
  ])("nova interface, ligação %s: o número como veio, sem procurar contato", (_nome, over, shown) => {
    document.documentElement.classList.add(UI_D4_CLASS);
    phone.value = state(over);
    render(tree(client()));
    expect(screen.getByRole("region", { name: "Ligação em andamento" })).toBeTruthy();
    expect(screen.getByText(shown)).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(fetchContacts).not.toHaveBeenCalled();
  });

  it("nova interface: cada botão chama a mesma função do softphone que o painel clássico", () => {
    document.documentElement.classList.add(UI_D4_CLASS);
    const qc = client();
    const s = state({ callDirection: "inbound" });
    phone.value = s;
    const { rerender } = render(tree(qc));
    fireEvent.click(btn("Atender"));
    fireEvent.click(btn("Recusar"));
    phone.value = { ...s, status: "call_active" };
    rerender(tree(qc));
    fireEvent.click(btn("Mudo"));
    fireEvent.click(btn("Espera"));
    fireEvent.click(btn("Teclado"));
    phone.value = { ...s, status: "call_held", held: true };
    rerender(tree(qc));
    fireEvent.click(btn("Retomar"));
    fireEvent.click(btn("Encerrar"));
    expect(s.answer).toHaveBeenCalledOnce();
    expect(s.toggleMute).toHaveBeenCalledOnce();
    expect(s.toggleHold).toHaveBeenCalledTimes(2);
    expect(s.hangup).toHaveBeenCalledTimes(2);
    expect(s.sendDtmf).not.toHaveBeenCalled();
  });

  it.each([
    ["encerrada por aqui", { status: "call_active" }, "Encerrar", null],
    ["encerrada pelo outro lado", { status: "call_active" }, null, null],
    ["encerrada na espera", { status: "call_held", held: true }, "Encerrar", null],
    ["desistiu enquanto chamava", {}, "Cancelar", null],
    ["recebida e recusada", { callDirection: "inbound" }, "Recusar", null],
    ["recebida e perdida", { callDirection: "inbound" }, null, null],
    ["discagem que falhou", {}, null, "HTTP 502"],
    ["queda no meio da ligação", { status: "call_active" }, null, "Conexão perdida"],
  ])("ligação %s: o painel some e nada mais abre", async (_nome, during, press, error) => {
    document.documentElement.classList.add(UI_D4_CLASS);
    const qc = client();
    const live = state(during);
    phone.value = live;
    const { rerender } = render(tree(qc));
    if (press) fireEvent.click(btn(press));
    expect(live.hangup).toHaveBeenCalledTimes(press ? 1 : 0);
    phone.value = state({ status: "registered", callDirection: null, remoteNumber: null, error });
    rerender(tree(qc));
    // uma janela só abriria um quadro depois
    await new Promise((r) => setTimeout(r, 60));
    expect(screen.queryByRole("region", { name: "Ligação em andamento" })).toBeNull();
    expect(document.querySelector("dialog")).toBeNull();
  });

  it.each([true, false])("esconder o aviso de conexão esconde também o painel, até recarregar, como na produção (D4: %s)", (d4) => {
    if (d4) document.documentElement.classList.add(UI_D4_CLASS);
    const qc = client();
    phone.value = state({ status: "error", callDirection: null, remoteNumber: null, error: "Registro SIP falhou" });
    const { container, rerender } = render(tree(qc));
    fireEvent.click(btn(d4 ? "Esconder até recarregar" : "Esconder até reload"));
    phone.value = state({ callDirection: "inbound" });
    rerender(tree(qc));
    expect(container.innerHTML).toBe("");
  });

  it.each([true, false])("discagem que falha: o painel some sem aviso, como na produção (D4: %s)", (d4) => {
    if (d4) document.documentElement.classList.add(UI_D4_CLASS);
    const qc = client();
    phone.value = state();
    const { container, rerender } = render(tree(qc));
    phone.value = state({ status: "registered", callDirection: null, remoteNumber: null, error: "HTTP 502" });
    rerender(tree(qc));
    expect(toast.error).not.toHaveBeenCalled();
    expect(container.textContent).toBe("");
  });
});
