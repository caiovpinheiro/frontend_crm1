/** @vitest-environment jsdom */
/**
 * Bloqueio por biometria e atualização obrigatória do app Android: o desenho muda na nova interface, o bloqueio não.
 * Vale o mesmo roteiro nas duas interfaces. O teste no navegador de verdade está em e2e/bloqueio-app.spec.ts.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  d4: true,
  verify: vi.fn(async () => false),
  signOut: vi.fn(),
  install: vi.fn(async () => {}),
  info: null as unknown,
  onState: null as null | ((s: { isActive: boolean }) => void),
}));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated" }) }));
vi.mock("@/lib/sign-out-to-login", () => ({ signOutToLogin: m.signOut }));
vi.mock("@/lib/native/capacitor", () => ({
  isNativePlatform: () => true,
  getNativeAppPlugin: () => ({ addListener: (_e: string, cb: (s: { isActive: boolean }) => void) => ((m.onState = cb), { remove() {} }) }),
}));
vi.mock("@/lib/native/biometric", () => ({ isBiometricLockEnabled: () => true, verifyBiometric: m.verify }));
vi.mock("@/lib/native/app-update", () => ({ checkNativeAppUpdate: async () => m.info, installNativeUpdate: m.install }));

import { BiometricLockGate } from "../biometric-lock-gate";
import { NativeApkUpdateDialog } from "../native-apk-update-dialog";

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  m.verify.mockReset().mockResolvedValue(false);
  m.install.mockReset().mockResolvedValue(undefined);
  m.signOut.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** A camada cobre a tela toda, por cima de tudo, e nenhum gesto a tira. */
function esperaBloqueado(titulo: string) {
  const capa = screen.getByRole("heading", { name: titulo }).closest<HTMLElement>(".fixed")!;
  for (const c of ["inset-0", "z-[9999]"]) expect(capa.classList.contains(c)).toBe(true);
  fireEvent.pointerDown(capa);
  fireEvent.click(capa);
  fireEvent.keyDown(capa, { key: "Escape" });
  fireEvent.keyDown(document, { key: "Escape" });
  expect(capa.isConnected).toBe(true);
  expect(screen.queryByRole("button", { name: /Fechar|Depois|Cancelar/ })).toBeNull();
}

const liberacao = async (codigo = 41, force = true) => {
  m.info = { release: { versionCode: codigo, versionName: "4.1", apkUrl: "/x.apk", force, notes: "Notas da versão" }, localVersionCode: 1, localVersionName: "1" };
  vi.useFakeTimers({ shouldAdvanceTime: true });
  render(<NativeApkUpdateDialog />);
  await act(async () => { await vi.advanceTimersByTimeAsync(1600); });
  await act(async () => { await vi.advanceTimersByTimeAsync(50); }); // a janela abre no quadro seguinte
};

describe.each([["nova interface", true], ["clássica", false]])("%s", (_n, d4) => {
  beforeEach(() => { m.d4 = d4; });

  it("biometria: bloqueia ao abrir, segue bloqueado quando falha e só abre quando a identidade confere", async () => {
    render(<BiometricLockGate />);
    esperaBloqueado("Bwipo bloqueado");
    fireEvent.click(screen.getByRole("button", { name: "Desbloquear" }));
    await screen.findByText("Não foi possível verificar sua identidade. Tente novamente.");
    esperaBloqueado("Bwipo bloqueado");
    m.verify.mockResolvedValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Desbloquear" }));
    await waitFor(() => expect(screen.queryByText("Bwipo bloqueado")).toBeNull());
  });

  it("biometria: volta a bloquear depois de o app ficar fora; saída rápida não bloqueia", async () => {
    m.verify.mockResolvedValue(true);
    render(<BiometricLockGate />);
    fireEvent.click(screen.getByRole("button", { name: "Desbloquear" }));
    await waitFor(() => expect(screen.queryByText("Bwipo bloqueado")).toBeNull());
    const agora = vi.spyOn(Date, "now");
    agora.mockReturnValue(10_000);
    act(() => m.onState!({ isActive: false }));
    agora.mockReturnValue(11_000);
    act(() => m.onState!({ isActive: true }));
    expect(screen.queryByText("Bwipo bloqueado")).toBeNull();
    act(() => m.onState!({ isActive: false }));
    agora.mockReturnValue(14_000);
    act(() => m.onState!({ isActive: true }));
    esperaBloqueado("Bwipo bloqueado");
    agora.mockRestore();
  });

  it("biometria: Sair da conta continua disponível", () => {
    render(<BiometricLockGate />);
    fireEvent.click(screen.getByRole("button", { name: "Sair da conta" }));
    expect(m.signOut).toHaveBeenCalledTimes(1);
  });

  it("atualização obrigatória: sem saída, só Atualizar; o erro aparece e a tela continua", async () => {
    await liberacao();
    esperaBloqueado("Atualizar sem APK");
    expect(screen.getByText("Notas da versão")).toBeTruthy();
    m.install.mockRejectedValue(new Error("Falha de rede"));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Atualizar" })); });
    expect(m.install).toHaveBeenCalledWith("/x.apk");
    await screen.findByText("Falha de rede");
    esperaBloqueado("Atualizar sem APK");
  });

  it("atualização opcional: Atualizar mantém a janela aberta; Depois dispensa", async () => {
    await liberacao(42, false);
    let termina!: () => void;
    m.install.mockImplementation(() => new Promise<void>((r) => { termina = r; }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Atualizar" })); });
    expect(screen.getByRole("button", { name: "Baixando..." })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Depois" }));
    expect(screen.getByText("Atualizar sem APK")).toBeTruthy();
    await act(async () => { termina(); });
    fireEvent.pointerDown(window);
    fireEvent.click(screen.getByRole("button", { name: "Depois" }));
    await waitFor(() => expect(screen.queryByText("Atualizar sem APK")).toBeNull());
  });

  it("atualização opcional: o voltar (Esc) dispensa mesmo baixando, como antes", async () => {
    await liberacao(43, false);
    m.install.mockImplementation(() => new Promise<void>(() => {}));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Atualizar" })); });
    const dlg = document.querySelector("dialog")!;
    fireEvent.pointerDown(window);
    fireEvent(dlg, new Event("cancel", { cancelable: true }));
    await waitFor(() => expect(document.querySelector("dialog")).toBeNull());
  });
});

/** Ordem da camada de topo do navegador, que o jsdom não tem: o último `showModal()` fica na frente. */
function camadaDeTopo() {
  const ordem: HTMLDialogElement[] = [];
  HTMLDialogElement.prototype.showModal = function () { ordem.push(this); this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () {
    if (ordem.includes(this)) ordem.splice(ordem.indexOf(this), 1);
    this.removeAttribute("open");
    queueMicrotask(() => this.dispatchEvent(new Event("close")));
  };
  return () => ordem.filter((d) => d.isConnected).at(-1);
}

describe.each([
  ["biometria", "Bwipo bloqueado", async () => void render(<BiometricLockGate />)],
  ["atualização obrigatória", "Atualizar sem APK", () => liberacao(45)],
])("nova interface, %s na frente das outras janelas", (_n, titulo, bloqueia) => {
  beforeEach(() => { m.d4 = true; });
  const capa = () => screen.getByRole("heading", { name: titulo }).closest("dialog")!;

  it("fica na frente da janela aberta antes e da aberta depois", async () => {
    const naFrente = camadaDeTopo();
    const { container } = render(<><dialog data-testid="antes" /><dialog data-testid="depois" /></>);
    const [antes, depois] = container.querySelectorAll("dialog");
    antes.showModal();
    await bloqueia();
    expect(naFrente()).toBe(capa());
    await act(async () => { depois.showModal(); });
    expect(naFrente()).toBe(capa());
    expect(capa().open).toBe(true);
  });

  it("Esc é recusado e, se o navegador fechar mesmo assim, reabre", async () => {
    camadaDeTopo();
    await bloqueia();
    const cancela = new Event("cancel", { cancelable: true });
    fireEvent(capa(), cancela);
    expect(cancela.defaultPrevented).toBe(true);
    await act(async () => { capa().close(); });
    expect(capa().open).toBe(true);
  });
});

it("nova interface: os dois bloqueios juntos não disputam a frente", async () => {
  m.d4 = true;
  camadaDeTopo();
  render(<BiometricLockGate />);
  await liberacao(46);
  const abre = vi.spyOn(HTMLDialogElement.prototype, "showModal");
  await act(async () => { await vi.advanceTimersByTimeAsync(100); });
  expect(abre).not.toHaveBeenCalled();
  expect(document.querySelectorAll("dialog[open]")).toHaveLength(2);
});

it("nova interface: clicar no fundo do aviso de atualização não fecha, como antes", async () => {
  m.d4 = true;
  await liberacao(44, false);
  const dlg = document.querySelector("dialog")!;
  fireEvent.pointerDown(dlg);
  fireEvent.click(dlg);
  expect(document.querySelector("dialog")).toBe(dlg);
});
