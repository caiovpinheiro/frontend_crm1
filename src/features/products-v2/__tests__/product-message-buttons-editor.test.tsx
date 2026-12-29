/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ProductMessageButtonsEditor, type ProductMessageButton } from "../product-message-buttons-editor";
import { ProductMessagesPage, fillSample, initialDialogButtons } from "../product-messages-page";

const fetchMock = vi.fn();
const nativeShowModal = HTMLDialogElement.prototype.showModal;

function json(body: unknown, ok = true) {
  return new Response(JSON.stringify(body), { status: ok ? 200 : 400 });
}

beforeEach(() => {
  // jsdom não implementa <dialog>.showModal: sem `open` o conteúdo do modal
  // fica inacessível para as queries por role.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    fn(0);
    return 0;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("/api/settings/departments")) return json([{ id: "d1", name: "Financeiro" }]);
    if (url.includes("/api/tags")) return json([{ id: "t1", name: "Quente" }]);
    if (url.includes("/api/automations")) {
      return json({
        total: 4,
        page: 1,
        perPage: 100,
        items: [
          { id: "a1", name: "Manual ativa", active: true, triggerType: "manual" },
          { id: "a2", name: "Inativa", active: false, triggerType: "manual" },
          { id: "a3", name: "Gatilho auto", active: true, triggerType: "tag_added", allowManualRun: false },
          { id: "a4", name: "Permite manual", active: true, triggerType: "tag_added", allowManualRun: true },
        ],
      });
    }
    if (url.includes("/api/product-messages/variables")) return json({ variables: [] });
    if (url.includes("/api/product-messages") && (init?.method === "POST" || init?.method === "PATCH")) return json({});
    if (url.includes("/api/product-messages")) {
      return json({
        templates: [{ id: "m1", name: "Curso", kind: "COURSE", courseLevel: null, content: "Oi", active: true, buttons: [] }],
      });
    }
    return json({});
  });
});
afterEach(() => {
  cleanup();
  HTMLDialogElement.prototype.showModal = nativeShowModal;
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function Harness({ initial = [], kind = "COURSE" }: { initial?: ProductMessageButton[]; kind?: string }) {
  const [value, setValue] = React.useState<ProductMessageButton[]>(initial);
  return <ProductMessageButtonsEditor value={value} onChange={setValue} kind={kind} />;
}

function wrap(node: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{node}</QueryClientProvider>);
}

const custom = (label: string): ProductMessageButton => ({
  id: "",
  label,
  kind: "custom",
  actions: [{ type: "add_tag", tagId: "t1" }],
});

describe("ProductMessageButtonsEditor", () => {
  it("esconde '+ Adicionar botão' com 3 botões", () => {
    wrap(<Harness initial={[custom("A"), custom("B"), custom("C")]} />);
    expect(screen.queryByText("+ Adicionar botão")).toBeNull();
  });

  it("limita o nome a 20 caracteres e mostra contador", () => {
    wrap(<Harness initial={[custom("A")]} />);
    const input = screen.getByLabelText("Nome do botão 1") as HTMLInputElement;
    expect(input.maxLength).toBe(20);
    fireEvent.change(input, { target: { value: "x".repeat(21) } });
    expect(input.value.length).toBe(20);
    expect(screen.getByText("20/20")).toBeTruthy();
  });

  it("botão de grade mostra só nome e Remover; '+ Botão de grade' some após criar", () => {
    wrap(<Harness />);
    fireEvent.click(screen.getByText("+ Botão de grade"));
    expect((screen.getByLabelText("Nome do botão 1") as HTMLInputElement).value).toBe("Ver grade curricular");
    expect(screen.queryAllByTestId("button-action")).toHaveLength(0);
    expect(screen.queryByText("+ Mover fila")).toBeNull();
    expect(screen.queryByText("+ Botão de grade")).toBeNull();
    fireEvent.click(screen.getByLabelText("Remover"));
    expect(screen.getByText("+ Botão de grade")).toBeTruthy();
  });

  it("'+ Botão de grade' só aparece para COURSE", () => {
    wrap(<Harness kind="SERVICE" />);
    expect(screen.queryByText("+ Botão de grade")).toBeNull();
  });

  it("ação 'Adicionar nota' exige texto", () => {
    wrap(<Harness />);
    fireEvent.click(screen.getByText("+ Adicionar botão"));
    fireEvent.change(screen.getByLabelText("Nome do botão 1"), { target: { value: "Falar" } });
    fireEvent.click(screen.getByText("+ Adicionar nota"));
    expect(screen.getByText("Informe o texto da nota.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Texto da nota"), { target: { value: "Interessado" } });
    expect(screen.queryByText("Informe o texto da nota.")).toBeNull();
  });

  it("nome duplicado (sem caixa/espaços) é erro no botão repetido", () => {
    wrap(<Harness initial={[custom("Ver"), custom(" ver ")]} />);
    expect(screen.getAllByText("Já existe um botão com esse nome.")).toHaveLength(1);
  });

  it("seletor de automação lista só ativas manuais", async () => {
    wrap(<Harness />);
    fireEvent.click(screen.getByText("+ Adicionar botão"));
    fireEvent.click(screen.getByText("+ Iniciar automação"));
    await waitFor(() => expect(screen.getByRole("option", { name: "Manual ativa" })).toBeTruthy());
    expect(screen.getByRole("option", { name: "Permite manual" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Inativa" })).toBeNull();
    expect(screen.queryByRole("option", { name: "Gatilho auto" })).toBeNull();
  });
});

describe("MessageDialog save", () => {
  async function fillNew() {
    wrap(<ProductMessagesPage />);
    fireEvent.click(await screen.findByText("Nova mensagem"));
    const dialog = await screen.findByRole("dialog");
    const inputs = within(dialog).getAllByRole("textbox");
    fireEvent.change(inputs[0], { target: { value: "Minha msg" } });
    fireEvent.change(inputs.find((e) => e.tagName === "TEXTAREA")!, {
      target: { value: "Olá" },
    });
  }

  function sentBody(method: string) {
    const call = fetchMock.mock.calls.find(([, init]) => init?.method === method);
    expect(call).toBeTruthy();
    return JSON.parse(call![1].body as string);
  }

  it("nova mensagem de curso já nasce com o botão de grade no payload", async () => {
    await fillNew();
    expect(screen.queryByText("+ Botão de grade")).toBeNull();
    fireEvent.click(screen.getByText("Salvar"));
    await waitFor(() => {
      expect(sentBody("POST").buttons).toEqual([{ id: "", label: "Ver grade curricular", kind: "grade", actions: [] }]);
    });
  });

  it("nova mensagem que sai de curso perde a grade e, ao voltar para curso, ganha de novo", async () => {
    await fillNew();
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Físico" }));
    expect(screen.queryByLabelText("Nome do botão 1")).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Curso" }));
    expect((screen.getByLabelText("Nome do botão 1") as HTMLInputElement).value).toBe("Ver grade curricular");
  });

  it("editar mensagem existente não adiciona o botão de grade", async () => {
    wrap(<ProductMessagesPage />);
    fireEvent.click(await screen.findByLabelText("Editar mensagem"));
    await screen.findByText("Salvar");
    expect(screen.queryByLabelText("Nome do botão 1")).toBeNull();
    fireEvent.click(screen.getByText("Salvar"));
    await waitFor(() => expect(sentBody("PATCH").buttons).toEqual([]));
  });
});

describe("initialDialogButtons", () => {
  it("novo curso → grade; novo não-curso → vazio; existente → os seus", () => {
    expect(initialDialogButtons(null, "COURSE")).toEqual([
      { id: "", label: "Ver grade curricular", kind: "grade", actions: [] },
    ]);
    expect(initialDialogButtons(null, "PHYSICAL")).toEqual([]);
    expect(
      initialDialogButtons(
        { id: "m1", name: "x", kind: "COURSE", courseLevel: null, content: "Oi", active: true, buttons: [] },
        "COURSE",
      ),
    ).toEqual([]);
  });
});

describe("prévia com conta na variável", () => {
  it("{{-1(parcelas)}} e {{+1(parcelas)}} calculam com o exemplo", () => {
    const vars = [{ key: "parcelas", label: "Parcelas", sample: "12" }];
    expect(fillSample("{{-1(parcelas)}}x {{+1(parcelas)}}x {{parcelas}}x", vars)).toBe("11x 13x 12x");
  });
});
