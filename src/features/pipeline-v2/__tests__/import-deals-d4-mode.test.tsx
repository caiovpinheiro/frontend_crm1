/** @vitest-environment jsdom */
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/components/crm/tooltip-glass", () => ({ TooltipGlass: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/features/shared/queries/pipelines", async () => {
  const { PIPELINES } = await import("./import-deals-d4-pipelines");
  return { usePipelinesQuery: () => ({ data: PIPELINES }) };
});
vi.mock("@/components/pipeline/bulk-operation-progress-dialog", () => ({ BulkOperationProgressDialog: () => null }));

import { chooseFile, click, fileRead, pick, queued, renderClassic, renderD4, sentRequest, stubFetch, toLastStepD4 } from "./import-deals-d4-harness";

const CSV = "Título;Número;Telefone;Pipeline;Etapa\nAcme;12;1199;Vendas;Ganho\nBeta;13;;Vendas;Novo";

describe("Importar negócios no Kanban (D4): modo, como em 9d527c29", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  // import-export.tsx de 9d527c29: `importMode` "create" (:684), `updateExisting` true para negócios (:681), envio (:953-957).
  it("sem mexer em nada só cria", async () => {
    const mock = stubFetch(queued);
    renderD4();
    chooseFile(CSV);
    await toLastStepD4();
    click("Importar");
    const { url, method, body } = await sentRequest(mock);
    expect([url, method]).toEqual(["/api/deals/import", "POST"]);
    expect(body).toMatchObject({ delimiter: ",", updateExisting: "true", importMode: "create" });
    expect(body.tag).toMatch(/^importar_\d{8}$/);
  });

  it("'Atualizar existentes' continua existindo e só atualiza", async () => {
    const mock = stubFetch(queued);
    renderD4();
    chooseFile(CSV);
    await toLastStepD4();
    fireEvent.click(screen.getByRole("radio", { name: /Atualizar existentes/ }));
    click("Importar");
    const { body } = await sentRequest(mock);
    expect(body).toMatchObject({ updateExisting: "true", importMode: "update" });
    expect(screen.queryByRole("radio", { name: /Atualizar o negócio existente/ })).toBeNull();
  });

  // 9d527c29: arquivo e colunas; o "Importar agora" fica na tela das colunas, sem revisão no meio.
  it("são dois passos, e sem coluna escolhida não envia", async () => {
    const mock = stubFetch(queued);
    renderD4();
    chooseFile("Coluna sem nome conhecido\nAcme");
    await fileRead();
    click("Continuar");
    expect(screen.getAllByText(/^Passo 2 de 2/).length).toBeGreaterThan(0);
    click("Importar");
    expect(screen.getByText("Falta ajustar as colunas")).toBeTruthy();
    expect(mock.mock.calls.some((c) => c[1]?.method === "POST")).toBe(false);
  });

  // Uma coluna "Telefone" com campo personalizado de mesmo nome: a produção manda `phone`, não o campo.
  it("as colunas saem iguais às da clássica", async () => {
    const fields = [{ id: "f1", name: "telefone", label: "Telefone" }];
    const csv = "Título;Telefone\nAcme;1199";
    let mock = stubFetch(queued, fields);
    renderClassic();
    chooseFile(csv);
    fireEvent.click(await screen.findByRole("button", { name: /Importar agora/ }));
    const classicHeader = (await sentRequest(mock)).body.file.split("\n")[0].split(",");
    cleanup();

    mock = stubFetch(queued, fields);
    renderD4();
    chooseFile(csv);
    await toLastStepD4();
    click("Importar");
    const d4Header = (await sentRequest(mock)).body.file.split("\n")[0].split(",");
    expect(classicHeader).toEqual(["title", "phone"]);
    expect(d4Header).toEqual(classicHeader);
  });

  it("a caixa mostra o campo que vai no envio; 'Não importar' tira a coluna", async () => {
    const mock = stubFetch(queued);
    renderD4();
    chooseFile("Título;Telefone\nAcme;1199");
    await fileRead();
    click("Continuar");
    const box = screen.getByRole("combobox", { name: /coluna telefone/ });
    expect(box.textContent).toBe("Telefone");
    // Só na coluna em que foi sugerida.
    fireEvent.click(screen.getByRole("combobox", { name: /coluna titulo/ }));
    expect(screen.queryByRole("option", { name: "Telefone" })).toBeNull();
    fireEvent.click(screen.getByRole("combobox", { name: /coluna titulo/ }));

    pick(/coluna telefone/, "Não importar");
    expect(box.textContent).toBe("Não importar");
    await toLastStepD4();
    click("Importar");
    expect((await sentRequest(mock)).body.file).toBe("title\nAcme");
  });
});
