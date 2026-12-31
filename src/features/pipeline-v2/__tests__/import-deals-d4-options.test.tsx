/** @vitest-environment jsdom */
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/components/crm/tooltip-glass", async (original) => ({
  ...(await original<object>()),
  TooltipGlass: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/features/shared/queries/pipelines", async () => {
  const { PIPELINES } = await import("./import-deals-d4-pipelines");
  return { usePipelinesQuery: () => ({ data: PIPELINES }) };
});
vi.mock("@/components/pipeline/bulk-operation-progress-dialog", () => ({ BulkOperationProgressDialog: () => null }));

import { getImportModels, saveImportModel } from "@/lib/import-models";

import { chooseFile, click, fileRead, pick, queued, renderD4, sentRequest, stubFetch, toLastStepD4 } from "./import-deals-d4-harness";

const type = (name: RegExp, value: string) => fireEvent.change(screen.getByRole("textbox", { name }), { target: { value } });
const titles = () => [...document.querySelectorAll(".d4-ie-maprow .d4-ie-rowtitle")].map((e) => e.textContent);

/** Opções da importação de 9d527c29 (import-export.tsx): tag, separador (`reparseWithDelimiter`), modelos (`applyModel`/`persistModel`) e .xls. */
describe("Importar negócios no Kanban (D4): opções, como em 9d527c29", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  async function open(csv: string) {
    const mock = stubFetch(queued);
    renderD4();
    chooseFile(csv);
    await fileRead();
    click("Continuar");
    return mock;
  }

  it("a tag pode ser trocada", async () => {
    const mock = await open("Título\nAcme");
    await toLastStepD4();
    type(/Criar tag/, " feira ");
    click("Importar");
    expect((await sentRequest(mock)).body.tag).toBe("feira");
  });

  it("sem tag, o pedido vai sem o campo", async () => {
    const mock = await open("Título\nAcme");
    await toLastStepD4();
    type(/Criar tag/, "");
    click("Importar");
    expect("tag" in (await sentRequest(mock)).body).toBe(false);
  });

  it("trocar o separador lê o arquivo de novo", async () => {
    const mock = await open("Título,Valor\nAcme;x,10");
    expect(titles()).toEqual(["titulo", "valor"]);
    pick(/Delimitador/, "Ponto e vírgula ( ; )");
    await vi.waitFor(() => expect(titles()).toHaveLength(1));
    pick(/Delimitador/, "Vírgula ( , )");
    await vi.waitFor(() => expect(titles()).toHaveLength(2));
    await toLastStepD4();
    click("Importar");
    expect((await sentRequest(mock)).body.file).toBe("title,value\nAcme;x,10");
  });

  it("aplica um modelo salvo pela clássica: colunas e modo", async () => {
    saveImportModel({
      name: "Feira", entity: "deals", columnMapping: { nome: "title", cod: "external_id" },
      delimiter: ",", skipHeader: true, updateExisting: true, importMode: "update",
    });
    const mock = await open("Nome,Cod,Título\nAcme,7,Outro");
    pick(/Modelo salvo/, "Feira");
    await toLastStepD4();
    click("Importar");
    const { body } = await sentRequest(mock);
    expect(body.file).toBe("title,external_id\nAcme,7");
    expect(body.importMode).toBe("update");
  });

  it("salva o modelo com os mesmos campos da clássica", async () => {
    await open("Título;Valor\nAcme;1");
    await toLastStepD4();
    type(/Salvar modelo/, "Meu");
    click("Salvar modelo");
    expect(getImportModels("deals")).toMatchObject([
      {
        name: "Meu", entity: "deals", columnMapping: { titulo: "title", valor: "value" },
        delimiter: ";", skipHeader: true, updateExisting: true, importMode: "create",
      },
    ]);
  });

  it("aceita .xls", () => {
    stubFetch(queued);
    renderD4();
    expect(document.querySelector('input[type="file"]')!.getAttribute("accept")).toBe(".csv,.xlsx,.xls,.ods,text/csv");
  });
});
