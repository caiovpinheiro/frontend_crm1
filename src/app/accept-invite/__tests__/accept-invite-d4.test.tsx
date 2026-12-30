// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signIn = vi.fn(async () => ({ ok: true }));
const push = vi.fn();
const apiServerFetch = vi.fn();
vi.mock("next-auth/react", () => ({ signIn }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock("@/lib/api-server", () => ({ apiServerFetch }));

const { default: AcceptInviteForm } = await import("../accept-invite-form");
const { default: AcceptInvitePage } = await import("../page");

const fetchMock = vi.fn();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("ui-d4");
});

const useInterface = (d4: boolean) => document.documentElement.classList.toggle("ui-d4", d4);
const TEST_VALUE = "valor-de-teste";

function renderForm() {
  render(
    <AcceptInviteForm
      token="convite-de-teste"
      invite={{ email: "pessoa@example.com", role: "MEMBER", inviteeName: "Pessoa Teste" }}
      organization={{ name: "Empresa Teste", slug: "empresa-teste", primaryColor: null, logoUrl: null }}
    />,
  );
}
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.submit(screen.getByRole("button", { name: "Entrar no Empresa Teste" }).closest("form")!);

const rules = () =>
  [...document.querySelectorAll("input")].map((i) => [i.id, i.type, i.required, i.minLength, i.readOnly, i.value]);

describe("Aceitar convite: nova interface × clássica", () => {
  it("mesmos campos, na mesma ordem e com as mesmas regras", () => {
    useInterface(false);
    renderForm();
    const classic = rules();
    cleanup();
    useInterface(true);
    renderForm();
    expect(rules()).toEqual(classic);
    expect(classic.map((r) => r[0])).toEqual(["name", "email", "pass", "pass2"]);
  });

  it.each([true, false])("mesmo envio e mesma entrada (nova interface: %s)", async (d4) => {
    useInterface(d4);
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
    renderForm();
    type("Senha", TEST_VALUE);
    type("Confirmar senha", TEST_VALUE);
    submit();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/invites\/accept$/);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ token: "convite-de-teste", name: "Pessoa Teste", password: TEST_VALUE });
    expect(signIn).toHaveBeenCalledWith("credentials", {
      email: "pessoa@example.com",
      password: TEST_VALUE,
      organizationSlug: "empresa-teste",
      redirect: false,
    });
  });

  it.each([true, false])("as validações não mudam e não chamam a API (nova interface: %s)", (d4) => {
    useInterface(d4);
    renderForm();
    type("Nome completo", "A");
    submit();
    expect(screen.getByText("Informe seu nome.")).toBeTruthy();
    type("Nome completo", "Pessoa Teste");
    type("Senha", "curta");
    submit();
    expect(screen.getByText("Senha precisa ter no mínimo 8 caracteres.")).toBeTruthy();
    type("Senha", TEST_VALUE);
    type("Confirmar senha", "outro-valor");
    submit();
    expect(screen.getByText("As senhas não coincidem.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sem conexão ao enviar: texto comum na nova; a regra do servidor passa como veio", async () => {
    useInterface(true);
    renderForm();
    type("Senha", TEST_VALUE);
    type("Confirmar senha", TEST_VALUE);
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    submit();
    expect((await screen.findByRole("alert")).textContent).toBe("Não foi possível conectar. Tente de novo.");
    fetchMock.mockResolvedValueOnce({ ok: false, json: async () => ({ message: "Este convite já venceu." }), status: 410 });
    submit();
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Este convite já venceu."));
    const generic = "Não foi possível aceitar o convite. Tente de novo.";
    fetchMock.mockResolvedValueOnce({ ok: false, status: 502, json: async () => JSON.parse("<html>") });
    submit();
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe(generic));
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({ message: "Invalid prisma call" }) });
    submit();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe(generic));
  });
});

const openPage = async () => render(await AcceptInvitePage({ searchParams: Promise.resolve({ token: "convite-de-teste" }) }));

describe("Aceitar convite: página que não abre", () => {
  it("sem conexão com o servidor: nova interface sem o texto técnico, clássica como sempre", async () => {
    apiServerFetch.mockRejectedValue(new TypeError("fetch failed"));
    useInterface(true);
    await openPage();
    expect(screen.getByText("Não foi possível conectar. Tente de novo.")).toBeTruthy();
    expect(screen.queryByText("fetch failed")).toBeNull();
    cleanup();
    useInterface(false);
    await openPage();
    expect(screen.getByRole("heading", { name: "Convite inválido" })).toBeTruthy();
    expect(screen.getByText("fetch failed")).toBeTruthy();
  });

  it.each([
    ["resposta que não é JSON", { ok: true, status: 200, json: async () => JSON.parse("<html>") }],
    ["falha do servidor", { ok: false, status: 500, json: async () => ({ message: "Invalid prisma call" }) }],
  ])("%s: nova interface com frase comum, clássica como sempre", async (_caso, res) => {
    apiServerFetch.mockResolvedValue(res);
    useInterface(true);
    await openPage();
    expect(screen.getByRole("heading", { name: "Não foi possível abrir o convite" })).toBeTruthy();
    expect(screen.getByText("Tente de novo.")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/prisma|JSON|token|expirou/i);
    cleanup();
    useInterface(false);
    await openPage();
    expect(screen.getByRole("heading", { name: "Convite inválido" })).toBeTruthy();
    expect(document.body.textContent).toMatch(/prisma|JSON/i);
  });

  it.each([true, false])("convite recusado: a mensagem do servidor aparece como veio (nova interface: %s)", async (d4) => {
    apiServerFetch.mockResolvedValue({ ok: false, status: 410, json: async () => ({ message: "Este convite já venceu." }) });
    useInterface(d4);
    await openPage();
    expect(screen.getByRole("heading", { name: "Convite inválido" })).toBeTruthy();
    expect(screen.getByText("Este convite já venceu.")).toBeTruthy();
  });
});
