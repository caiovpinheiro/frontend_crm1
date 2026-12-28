/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: h.toastError, info: vi.fn(), warning: vi.fn() },
}));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/components/crm/tooltip-glass", () => ({ TooltipGlass: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/features/shared/queries/pipelines", () => ({
  usePipelinesQuery: () => ({ data: [] }),
}));
vi.mock("@/components/pipeline/bulk-operation-progress-dialog", () => ({
  BulkOperationProgressDialog: ({ operationId }: { operationId: string | null }) =>
    operationId ? <div>progresso:{operationId}</div> : null,
}));

import { DialogContext } from "@/components/ui/dialog-context";

import { ImportPanel } from "../import-export";

/** Como em Contatos e Empresas: o painel fica dentro de uma janela, que é quem fecha. */
function renderPanel(onClose: () => void = () => {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <DialogContext.Provider value={{ requestClose: onClose } as unknown as React.ContextType<typeof DialogContext>}>
        <ImportPanel fixedEntity="companies" onDone={() => {}} />
      </DialogContext.Provider>
    </QueryClientProvider>,
  );
}

function choose(csv: string) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([csv], "empresas.csv");
  Object.defineProperty(file, "text", { value: async () => csv });
  fireEvent.change(input, { target: { files: [file] } });
}

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("ImportPanel na nova interface", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn(async () => new Response(JSON.stringify({ operationId: "op1", total: 2 }), { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("Arquivo, Colunas e Revisar antes de enviar o mesmo pedido da clássica", async () => {
    renderPanel();
    choose("Nome;Cidade\nAcme;SP\nBeta;RJ");
    await screen.findByText("Planilha lida");
    click("Continuar");
    click("Continuar");
    expect(fetchMock.mock.calls.filter((c) => c[1]?.method === "POST")).toHaveLength(0);
    click("Importar 2 empresas");
    await screen.findByText("progresso:op1");
    const [url, init] = fetchMock.mock.calls.find((c) => c[1]?.method === "POST")!;
    expect(String(url)).toContain("/api/companies/import");
    const body = init.body as FormData;
    expect(body.get("delimiter")).toBe(",");
    expect(body.get("updateExisting")).toBe("false");
    expect(body.has("tag")).toBe(false);
  });

  it("sem a coluna Nome, o aviso fica na janela e não avança", async () => {
    renderPanel();
    choose("Cidade\nSP");
    await screen.findByText("Planilha lida");
    click("Continuar");
    click("Continuar");
    expect(screen.getByText('Mapeie a coluna "Nome" — é obrigatória para importar empresas.')).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Importar 1 empresa/ })).toBeNull();
    expect(h.toastError).not.toHaveBeenCalled();
  });

  it("arquivo vazio mostra o erro na janela e Cancelar fecha", async () => {
    const onClose = vi.fn();
    renderPanel(onClose);
    choose("");
    await waitFor(() => expect(screen.getByText("Não deu para ler “empresas.csv”")).toBeTruthy());
    click("Cancelar");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("'Fechar' no resultado fecha a janela", async () => {
    fetchMock.mockImplementation(async () =>
      new Response(JSON.stringify({ created: 1, updated: 0, skipped: 0, totalRows: 1, failed: [] }), { status: 200 }),
    );
    const onClose = vi.fn();
    renderPanel(onClose);
    choose("Nome\nAcme");
    await screen.findByText("Planilha lida");
    click("Continuar");
    click("Continuar");
    click("Importar 1 empresa");
    fireEvent.click(await screen.findByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("negócios (Lista e Sales Hub) segue no painel clássico, mesmo com a nova interface", async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ImportPanel fixedEntity="deals" onDone={() => {}} />
      </QueryClientProvider>,
    );
    expect(document.querySelector(".d4-imp")).toBeNull();
    expect(screen.getByText("Arraste o arquivo aqui")).toBeTruthy();
    choose("");
    await waitFor(() => expect(h.toastError).toHaveBeenCalledWith("Arquivo vazio ou sem cabeçalho."));
    choose("Título\nAcme");
    await screen.findByText("Configurações de Importação");
    expect(document.querySelector(".d4-imp")).toBeNull();
  });
});
