/** @vitest-environment jsdom */
/** Painel da ligação da nova interface, a troca com a clássica e a tabulação desligada. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UI_D4_CLASS } from "@/lib/ui-variant";

const phone = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn() }));
const fetchContacts = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated" }) }));
vi.mock("@/hooks/use-idle-enabled", () => ({ useIdleEnabled: () => true }));
vi.mock("../../hooks/use-calls-widget", () => ({ useCallsWidget: () => ({ enabled: true, isLoading: false }) }));
vi.mock("../../hooks/use-softphone", () => ({ useSoftphone: () => phone.value }));
vi.mock("../../api/extensions", () => ({ getMyCredentialsOrNull: vi.fn() }));
vi.mock("@/features/directory-v2/api", () => ({ fetchContacts }));

import { rememberCallTarget } from "../../lib/call-target";
import { CallDockD4, type CallDockD4Props } from "../call-dock-d4";
import { CallTabulationD4 } from "../call-tabulation-d4";
import { SoftphoneWidget } from "../softphone-widget";

const ana = { id: "c1", name: "Ana Costa", avatarUrl: null, company: "Acme" };
function props(over: Partial<CallDockD4Props> = {}): CallDockD4Props {
  return {
    state: "live", muted: false, durationMs: 83_000, number: "+55 (11) 98765-4321", person: ana,
    onAnswer: vi.fn(), onHangup: vi.fn(), onToggleMute: vi.fn(), onToggleHold: vi.fn(), onTone: vi.fn(), onSaveContact: vi.fn(), ...over,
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
  rememberCallTarget("", null);
});

describe("CallDockD4", () => {
  it("em ligação: nome, número, tempo e controles", () => {
    const p = props();
    render(<CallDockD4 {...p} />);
    expect(screen.getByRole("region", { name: "Ligação em andamento" })).toBeTruthy();
    expect(screen.getByText("01:23")).toBeTruthy();
    expect(screen.getByText("+55 (11) 98765-4321 · Acme")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Contato" }).getAttribute("href")).toBe("/contacts/c1");
    fireEvent.click(btn("Mudo"));
    fireEvent.click(btn("Espera"));
    fireEvent.click(btn("Encerrar"));
    expect(p.onToggleMute).toHaveBeenCalledOnce();
    expect(p.onToggleHold).toHaveBeenCalledOnce();
    expect(p.onHangup).toHaveBeenCalledOnce();
  });

  it("Transferir parece desligado e o toque mostra o motivo na tela", () => {
    render(<CallDockD4 {...props({ state: "ringing" })} />);
    const transfer = btn("Transferir");
    expect(transfer.getAttribute("aria-disabled")).toBe("true");
    const why = /não é possível transferir/;
    expect(screen.queryByText(why)).toBeNull();
    fireEvent.click(transfer);
    expect(screen.getByText(why).getAttribute("role")).toBe("status");
    fireEvent.click(transfer);
    expect(screen.queryByText(why)).toBeNull();
  });

  it("Salvar desligado diz por quê: procurando ou busca que falhou", () => {
    const { rerender } = render(<CallDockD4 {...props({ person: undefined })} />);
    expect(btn("Salvar").disabled).toBe(true);
    expect(screen.getByText("Procurando o contato…")).toBeTruthy();
    rerender(<CallDockD4 {...props({ person: undefined, personFailed: true })} />);
    expect(screen.getByText(/Não foi possível conferir/)).toBeTruthy();
  });

  it("teclado envia o tom e mostra o que foi enviado", () => {
    const p = props();
    render(<CallDockD4 {...p} />);
    fireEvent.click(btn("Teclado"));
    expect(screen.getByText("Tons enviados aparecem aqui")).toBeTruthy();
    fireEvent.click(btn("5"));
    fireEvent.click(btn("Cerquilha"));
    expect(p.onTone).toHaveBeenNthCalledWith(1, "5");
    expect(p.onTone).toHaveBeenNthCalledWith(2, "#");
    expect(screen.getByText("5#")).toBeTruthy();
  });

  it("nota desligada, com o selo junto do rótulo", () => {
    render(<CallDockD4 {...props()} />);
    fireEvent.click(btn("Nota"));
    const note = screen.getByRole<HTMLTextAreaElement>("textbox", { name: /Nota da ligação/ });
    expect(note.disabled).toBe(true);
    expect(screen.getByText("Dado pendente").closest("label")).toBeTruthy();
    expect(screen.getByText(/Ainda não é possível guardar a nota/)).toBeTruthy();
  });

  it("chamando: só Nota e Encerrar ficam ligados", () => {
    render(<CallDockD4 {...props({ state: "ringing", person: null })} />);
    for (const name of ["Mudo", "Espera", "Teclado"]) expect(btn(name).disabled).toBe(true);
    expect(btn("Nota").disabled).toBe(false);
    expect(screen.getByText("Número fora da base de contatos")).toBeTruthy();
  });

  it("sem contato, aberto ou recolhido: avatar só com o ícone (o CSS pinta de lilás); contato fica com as iniciais", () => {
    const nobody = ".d4-cl-dockhead > .d4-avatar[data-av]:has(> svg)";
    const { container, rerender } = render(<CallDockD4 {...props({ person: null })} />);
    expect(container.querySelector(nobody)).toBeTruthy();
    fireEvent.click(btn(/Recolher/));
    expect(container.querySelector(nobody)).toBeTruthy();
    rerender(<CallDockD4 {...props()} />);
    expect(container.querySelector(nobody)).toBeNull();
    expect(container.querySelector(".d4-avatar")?.textContent).toBe("AC");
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

  it("nova interface: o painel usa o contato escolhido no discador", () => {
    document.documentElement.classList.add(UI_D4_CLASS);
    rememberCallTarget("+5511987654321", ana);
    phone.value = state();
    render(tree(client()));
    expect(screen.getByRole("region", { name: "Ligação em andamento" })).toBeTruthy();
    expect(screen.getByText("Ana Costa")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(fetchContacts).not.toHaveBeenCalled();
  });

  it("nova interface: ligação de fora do discador acha o contato pelo número", async () => {
    document.documentElement.classList.add(UI_D4_CLASS);
    fetchContacts.mockResolvedValue({ items: [{ id: "x", name: "Outro", phone: "+5521987654321" }, { ...ana, company: { name: "Acme" }, phone: "5511987654321" }] });
    phone.value = state({ callDirection: "inbound", remoteNumber: "11987654321" });
    render(tree(client()));
    expect(await screen.findByText("Ana Costa")).toBeTruthy();
    expect(fetchContacts).toHaveBeenCalledWith({ search: "11987654321", perPage: 5 });
    expect(btn("Atender")).toBeTruthy();
  });

  // Enquanto o servidor não tem onde guardar o resultado, a tabulação não se abre sozinha.
  it.each([
    ["encerrada por aqui", { status: "call_active" }, "Encerrar", null],
    ["encerrada pelo outro lado", { status: "call_active" }, null, null],
    ["encerrada na espera", { status: "call_held", held: true }, "Encerrar", null],
    ["desistiu enquanto chamava", {}, "Encerrar", null],
    ["recebida e recusada", { callDirection: "inbound" }, "Recusar", null],
    ["recebida e perdida", { callDirection: "inbound" }, null, null],
    ["discagem que falhou", {}, null, "HTTP 502"],
    ["queda no meio da ligação", { status: "call_active" }, null, "Conexão perdida"],
  ])("ligação %s: o painel some e a tabulação não abre", async (_nome, during, press, error) => {
    document.documentElement.classList.add(UI_D4_CLASS);
    rememberCallTarget("+5511987654321", ana);
    const qc = client();
    const live = state(during);
    phone.value = live;
    const { rerender } = render(tree(qc));
    if (press) fireEvent.click(btn(press));
    expect(live.hangup).toHaveBeenCalledTimes(press ? 1 : 0);
    phone.value = state({ status: "registered", callDirection: null, remoteNumber: null, error });
    rerender(tree(qc));
    // a janela só abriria um quadro depois
    await new Promise((r) => setTimeout(r, 60));
    expect(screen.queryByRole("region", { name: "Ligação em andamento" })).toBeNull();
    expect(document.querySelector("dialog")).toBeNull();
    expect(screen.queryByText("Como foi a ligação?")).toBeNull();
  });

  it("número que a regra não lê não é dado como fora da base", () => {
    document.documentElement.classList.add(UI_D4_CLASS);
    phone.value = state({ callDirection: "inbound", remoteNumber: "55987654321" });
    render(tree(client()));
    expect(screen.getByText("55987654321")).toBeTruthy();
    expect(screen.getByText(/Não foi possível conferir/)).toBeTruthy();
    expect(fetchContacts).not.toHaveBeenCalled();
  });

  it.each([true, false])("esconder o aviso de conexão esconde também o painel, até recarregar, como na produção (D4: %s)", (d4) => {
    if (d4) document.documentElement.classList.add(UI_D4_CLASS);
    const qc = client();
    phone.value = state({ status: "error", callDirection: null, remoteNumber: null, error: "Registro SIP falhou" });
    const { container, rerender } = render(tree(qc));
    fireEvent.click(btn("Esconder até reload"));
    phone.value = state({ callDirection: "inbound" });
    rerender(tree(qc));
    expect(container.innerHTML).toBe("");
  });

  it.each([true, false])("discagem que falha: o painel some sem aviso, como na produção (D4: %s)", (d4) => {
    if (d4) document.documentElement.classList.add(UI_D4_CLASS);
    rememberCallTarget("+5511987654321", ana);
    const qc = client();
    phone.value = state();
    const { container, rerender } = render(tree(qc));
    phone.value = state({ status: "registered", callDirection: null, remoteNumber: null, error: "HTTP 502" });
    rerender(tree(qc));
    expect(toast.error).not.toHaveBeenCalled();
    expect(container.textContent).toBe("");
  });
});

describe("CallTabulationD4", () => {
  it("tudo desligado, com o selo nos rótulos; Tabular depois fecha", async () => {
    document.documentElement.classList.add(UI_D4_CLASS);
    const onOpenChange = vi.fn();
    render(<CallTabulationD4 open onOpenChange={onOpenChange} who="Ana Costa" seconds={83} />);
    expect(await screen.findByText(/Ana Costa · duração 01:23/)).toBeTruthy();
    expect(screen.getByText(/Ainda não é possível guardar o resultado/)).toBeTruthy();
    const radios = await screen.findAllByRole("radio");
    expect(radios).toHaveLength(8);
    for (const el of [...radios, screen.getByRole("textbox"), screen.getByRole("checkbox"), btn("Salvar tabulação")]) expect(el.matches(":disabled")).toBe(true);
    expect(screen.getAllByText("Dado pendente")).toHaveLength(2);
    fireEvent.click(btn("Tabular depois"));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
