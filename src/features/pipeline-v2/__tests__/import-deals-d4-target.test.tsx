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

const COM_ETAPA = "Título;Pipeline;Etapa\nAcme;Pós-venda;Entrada\nBeta;Vendas;Ganho";
const AVISO_ETAPA = "Todos os negócios importados entram nesta etapa.";
const SEM_ETAPA = "Título;CPF\nAcme;1";

async function sendD4(csv: string, before: () => void = () => {}) {
  const mock = stubFetch(queued);
  renderD4();
  chooseFile(csv);
  await fileRead();
  before();
  await toLastStepD4();
  click("Importar");
  return sentRequest(mock);
}

async function sendClassic(csv: string) {
  const mock = stubFetch(queued);
  renderClassic();
  chooseFile(csv);
  fireEvent.click(await screen.findByRole("button", { name: /Importar agora/ }));
  return sentRequest(mock);
}

describe("Importar negócios no Kanban (D4): funil e etapa, como em 9d527c29", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("sem escolher funil nem etapa, o pedido é idêntico ao da clássica e a coluna Etapa vale", async () => {
    const classic = await sendClassic(COM_ETAPA);
    cleanup();
    const d4 = await sendD4(COM_ETAPA);
    expect(d4).toEqual(classic);
    // import-export.tsx:943-947 de 9d527c29: sem alvo escolhido, nada é acrescentado à planilha.
    expect(d4.body.file).toBe("title,pipeline_name,stage_name\nAcme,Pós-venda,Entrada\nBeta,Vendas,Ganho");
  });

  it("só o funil escolhido: preenche o nome do funil, sem etapa", async () => {
    const { body } = await sendD4("Título;Status do lead\nAcme;Novo", () => pick(/Funil de destino/, "Vendas"));
    expect(body.file).toBe("title,stage_name,pipeline_name\nAcme,Novo,Vendas");
  });

  it("funil e etapa escolhidos: vão nas linhas, inclusive etapa de ganho", async () => {
    const { body } = await sendD4(SEM_ETAPA, () => {
      pick(/Funil de destino/, "Vendas");
      expect(screen.queryByText(AVISO_ETAPA)).toBeNull();
      pick(/Etapa alvo/, "Ganho");
      expect(screen.getByText(AVISO_ETAPA)).toBeTruthy();
    });
    expect(body.file).toBe("title,pipeline_name,stage_id\nAcme,Vendas,s2");
  });

  it("trocar o funil limpa a etapa", async () => {
    const { body } = await sendD4(SEM_ETAPA, () => {
      pick(/Funil de destino/, "Vendas");
      pick(/Etapa alvo/, "Ganho");
      pick(/Funil de destino/, "Pós-venda");
    });
    expect(body.file).toBe("title,pipeline_name\nAcme,Pós-venda");
  });
});
