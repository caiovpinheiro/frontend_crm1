/** @vitest-environment jsdom */
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/components/crm/tooltip-glass", () => ({ TooltipGlass: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/features/shared/queries/pipelines", async () => {
  const { PIPELINES } = await import("./import-deals-d4-pipelines");
  return { usePipelinesQuery: () => ({ data: PIPELINES }) };
});
vi.mock("@/components/pipeline/bulk-operation-progress-dialog", () => ({
  BulkOperationProgressDialog: ({ onFinished, onOpenChange }: { onFinished: () => void; onOpenChange: (o: boolean) => void }) => (
    <>
      <button onClick={onFinished}>terminou</button>
      <button onClick={() => onOpenChange(false)}>fechar no meio</button>
    </>
  ),
}));

import { chooseFile, click, queued, renderD4, stubFetch, toLastStepD4 } from "./import-deals-d4-harness";

async function send(answer: () => Response) {
  const onClose = vi.fn();
  const onDone = vi.fn();
  stubFetch(answer);
  renderD4({ onClose, onDone });
  chooseFile("Título\nAcme");
  await toLastStepD4();
  click("Importar");
  return { onClose, onDone };
}
const done = (r: object) => () => new Response(JSON.stringify({ created: 0, updated: 0, failed: [], totalRows: 1, ...r }), { status: 200 });

/** 9d527c29: `onDone` do ImportPanel atualiza e fecha a janela (_v2-client.tsx:3116); o andamento chama `onDone` ao terminar. */
describe("Importar negócios no Kanban (D4): fim, como em 9d527c29", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("quando o servidor termina, atualiza e fecha sozinha", async () => {
    const { onClose, onDone } = await send(queued);
    fireEvent.click(await screen.findByText("terminou"));
    expect([onDone.mock.calls.length, onClose.mock.calls.length]).toEqual([1, 1]);
  });

  it("fechar o andamento no meio volta para a escolha do arquivo", async () => {
    const { onClose } = await send(queued);
    fireEvent.click(await screen.findByText("fechar no meio"));
    expect(await screen.findByText("Escolha a planilha de negócios")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("resposta direta com linhas gravadas: fecha", async () => {
    const { onClose, onDone } = await send(done({ created: 1 }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("nenhuma linha entrou: mostra as recusadas", async () => {
    const { onClose, onDone } = await send(done({ failed: [{ row: 2, message: "Estágio não encontrado" }] }));
    expect(await screen.findByText("Estágio não encontrado")).toBeTruthy();
    expect(screen.getByText("Linha 2")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });
});
