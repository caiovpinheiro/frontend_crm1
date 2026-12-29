/** @vitest-environment jsdom */
/** Discador da nova interface: regra do número, contato, motivos de "Ligar" desligado e trava. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UI_D4_CLASS } from "@/lib/ui-variant";

// Softphone falso: nenhum teste daqui abre conexão nem disca de verdade.
const phone = vi.hoisted(() => ({
  state: { status: "registered", error: null as string | null, callDirection: null as string | null },
  dial: vi.fn(),
}));
const api = vi.hoisted(() => ({ getMyCredentialsOrNull: vi.fn(), listCalls: vi.fn(), fetchContacts: vi.fn() }));
vi.mock("../../hooks/use-softphone", () => ({ useSoftphone: () => ({ ...phone.state, dial: phone.dial }) }));
vi.mock("../../api/extensions", () => ({ getMyCredentialsOrNull: api.getMyCredentialsOrNull, listCalls: api.listCalls }));
vi.mock("@/features/directory-v2/api", () => ({ fetchContacts: api.fetchContacts }));

import { recallCallTarget } from "../../lib/call-target";
import { DialButtonD4, recentPeople } from "../dialer-d4";

const contact = (id: string, name: string, phoneNumber: string | null) => ({ id, name, phone: phoneNumber, avatarUrl: null, company: { id: "co", name: "Acme", domain: null } });
const callOf = (id: string, name: string, number: string) => ({ id: `k${id}`, phone: number, contact: { id, name, phone: number, avatarUrl: null } });

let client: QueryClient;
const ui = () => (
  <QueryClientProvider client={client}>
    <DialButtonD4 enabled />
  </QueryClientProvider>
);
async function openDialer() {
  const view = render(ui());
  fireEvent.click(screen.getByRole("button", { name: "Discar" }));
  // por papel: só aparece depois que o <dialog> abre de verdade (um quadro depois)
  const input = await screen.findByRole<HTMLInputElement>("textbox", { name: "Nome ou número" });
  return { ...view, input };
}
const callButton = () => screen.getByRole<HTMLButtonElement>("button", { name: /^Ligar|^Ligando/ });
const ready = () => waitFor(() => expect(callButton().disabled).toBe(false));

beforeEach(() => {
  document.documentElement.classList.add(UI_D4_CLASS);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  // Qualquer chamada que escape dos dublês (discar inclusive) quebra o teste.
  vi.stubGlobal("fetch", vi.fn(() => { throw new Error("rede bloqueada no teste"); }));
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  client = new QueryClient();
  phone.state = { status: "registered", error: null, callDirection: null };
  phone.dial.mockReset();
  api.getMyCredentialsOrNull.mockReset().mockResolvedValue({ authUser: "204" });
  api.listCalls.mockReset().mockResolvedValue({ calls: [] });
  api.fetchContacts.mockReset().mockResolvedValue({ items: [] });
});
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled();
  cleanup();
  document.documentElement.classList.remove(UI_D4_CLASS);
  vi.unstubAllGlobals();
});

describe("DialButtonD4", () => {
  it("mostra o número formatado antes do clique e disca em E.164, uma vez só", async () => {
    const { input } = await openDialer();
    await ready();
    expect(screen.getByText(/Saída pelo ramal 204/)).toBeTruthy();
    fireEvent.change(input, { target: { value: "55987654321" } });
    expect(screen.getByText("+55 (55) 98765-4321")).toBeTruthy();
    fireEvent.click(callButton());
    expect(phone.dial).toHaveBeenCalledWith("+5555987654321", undefined);
    // travado enquanto o softphone confere o microfone
    expect(callButton().disabled).toBe(true);
    fireEvent.submit(input.closest("form")!);
    expect(phone.dial).toHaveBeenCalledTimes(1);
  });

  it("destrava quando o softphone devolve erro (microfone negado)", async () => {
    const { input, rerender } = await openDialer();
    await ready();
    fireEvent.change(input, { target: { value: "11987654321" } });
    fireEvent.click(callButton());
    expect(callButton().disabled).toBe(true);
    phone.state = { ...phone.state, error: "Microfone bloqueado." };
    rerender(ui());
    fireEvent.change(input, { target: { value: "11987654322" } });
    expect(callButton().disabled).toBe(false);
  });

  it("recusa número sem DDD e não disca", async () => {
    const { input } = await openDialer();
    await ready();
    fireEvent.change(input, { target: { value: "98765432" } });
    fireEvent.click(callButton());
    const why = screen.getByText("Faltam números: confira se o DDD está no começo.");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(input.getAttribute("aria-describedby")!)?.contains(why)).toBe(true);
    expect(phone.dial).not.toHaveBeenCalled();
  });

  it("o formato fica só para o leitor de tela; a recusa diz só o motivo, na hora, mesmo sem ramal", async () => {
    api.getMyCredentialsOrNull.mockResolvedValue(null);
    const { input } = await openDialer();
    const describedBy = () => document.getElementById(input.getAttribute("aria-describedby")!)!.textContent;
    expect(describedBy()).toMatch(/^Use DDD e número/);
    expect(screen.getByText(/^Use DDD e número/).className).toBe("d4-sr");
    expect(input.getAttribute("aria-invalid")).toBeNull();
    fireEvent.change(input, { target: { value: "5511987654321" } });
    expect(describedBy()).toBe("Para usar o código do país, comece com +. Ou tire o 55 e deixe só o DDD e o número.");
    expect(screen.queryByText(/Use DDD e número/)).toBeNull();
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it("o teclado escreve no campo e a seta apaga", async () => {
    const { input } = await openDialer();
    for (const k of ["1", "Asterisco", "0"]) fireEvent.click(screen.getByRole("button", { name: k }));
    expect(input.value).toBe("1*0");
    fireEvent.click(screen.getByRole("button", { name: "Apagar último dígito" }));
    expect(input.value).toBe("1*");
  });

  it("escolher um contato liga para ele e guarda o nome para o painel", async () => {
    api.fetchContacts.mockResolvedValue({ items: [contact("c1", "Ana Costa", "5511987654321"), contact("c2", "Ana Sem Fone", null)] });
    const { input } = await openDialer();
    await ready();
    fireEvent.change(input, { target: { value: "ana" } });
    const row = await screen.findByRole("button", { name: /Ana Costa/ });
    expect(screen.getByRole<HTMLButtonElement>("button", { name: /Ana Sem Fone/ }).disabled).toBe(true);
    fireEvent.click(row);
    expect(screen.getByText("Selecionado")).toBeTruthy();
    expect(input.value).toBe("+55 (11) 98765-4321");
    expect(document.activeElement).toBe(callButton());
    fireEvent.click(callButton());
    expect(phone.dial).toHaveBeenCalledWith("+5511987654321", { contactId: "c1" });
    expect(recallCallTarget("+5511987654321")?.name).toBe("Ana Costa");
  });

  it("número digitado que já é de um contato sai ligado a ele", async () => {
    api.fetchContacts.mockResolvedValue({ items: [contact("c1", "Ana Costa", "+5511987654321")] });
    const { input } = await openDialer();
    await ready();
    fireEvent.change(input, { target: { value: "(11) 98765-4321" } });
    await screen.findByRole("button", { name: /Ana Costa/ });
    expect(api.fetchContacts).toHaveBeenCalledWith({ search: "11987654321", perPage: 4 });
    fireEvent.click(callButton());
    expect(phone.dial).toHaveBeenCalledWith("+5511987654321", { contactId: "c1" });
  });

  it("fecha quando a ligação começa", async () => {
    const { input, rerender } = await openDialer();
    await ready();
    fireEvent.change(input, { target: { value: "11987654321" } });
    fireEvent.click(callButton());
    phone.state = { status: "call_ringing", error: null, callDirection: "outbound" };
    act(() => rerender(ui()));
    // a tela só relê o softphone falso quando algo muda nela
    fireEvent.change(input, { target: { value: "11987654322" } });
    await waitFor(() => expect(screen.queryByLabelText("Nome ou número")).toBeNull());
  });

  it.each([
    ["sem ramal", { status: "disconnected" }, null, /ainda não tem um ramal/],
    ["ramal com erro", { status: "error" }, { authUser: "204" }, /ramal não conectou/],
    ["conectando", { status: "connecting" }, { authUser: "204" }, /Conectando o seu ramal/],
    ["já em ligação", { status: "call_active" }, { authUser: "204" }, /já está em uma ligação/],
    ["tocando", { status: "call_ringing", callDirection: "inbound" }, { authUser: "204" }, /Feche esta janela para atender/],
  ])("%s: Ligar desligado, com o motivo", async (_nome, state, credentials, reason) => {
    phone.state = { ...phone.state, ...state };
    api.getMyCredentialsOrNull.mockResolvedValue(credentials);
    const { input } = await openDialer();
    expect(await screen.findByText(reason)).toBeTruthy();
    expect(callButton().disabled).toBe(true);
    fireEvent.change(input, { target: { value: "11987654321" } });
    fireEvent.submit(input.closest("form")!);
    expect(phone.dial).not.toHaveBeenCalled();
  });

  it("telefonia desligada: o botão da página não abre a janela", () => {
    render(
      <QueryClientProvider client={client}>
        <DialButtonD4 enabled={false} />
      </QueryClientProvider>,
    );
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Discar" }).disabled).toBe(true);
  });
});

describe("recentPeople", () => {
  it("três pessoas diferentes, na ordem do histórico, só com número que dê para discar", () => {
    const calls = [callOf("1", "Ana", "+5511987654321"), callOf("1", "Ana", "+5511987654321"), callOf("9", "Ruim", "123"), callOf("2", "Bia", "+5511987654322"), callOf("3", "Caio", "+5511987654323"), callOf("4", "Davi", "+5511987654324")];
    expect(recentPeople(calls as never).map((p) => p.name)).toEqual(["Ana", "Bia", "Caio"]);
  });
});
