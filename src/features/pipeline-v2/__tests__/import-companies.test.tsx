/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: h.toastError, info: vi.fn(), warning: vi.fn() },
}));
vi.mock("@/features/shared/queries/pipelines", () => ({
  usePipelinesQuery: () => ({ data: [] }),
}));
vi.mock("@/components/crm/tooltip-glass", () => ({
  TooltipGlass: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/pipeline/bulk-operation-progress-dialog", () => ({
  BulkOperationProgressDialog: ({ operationId, title }: { operationId: string | null; title: string }) =>
    operationId ? <div>progresso:{title}:{operationId}</div> : null,
}));

import { ImportPanel, buildCompanyTemplateXlsx } from "../import-export";

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ImportPanel fixedEntity="companies" onDone={() => {}} />
    </QueryClientProvider>,
  );
}

async function upload(csv: string | ArrayBuffer, name = "empresas.csv") {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([csv], name);
  // jsdom não implementa File.text()/arrayBuffer() em todas as versões.
  if (typeof csv === "string") Object.defineProperty(file, "text", { value: async () => csv });
  else Object.defineProperty(file, "arrayBuffer", { value: async () => csv });
  fireEvent.change(input, { target: { files: [file] } });
  await screen.findByText("Configurações de Importação");
}

describe("ImportPanel — empresas", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ operationId: "op1", total: 2 }), { status: 202 }),
    );
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("auto-mapeia o CSV da exportação, sem tag e com 'atualizar' desligado por padrão", async () => {
    renderPanel();
    await upload("Número;Nome;Domínio;Porte;Cidade;Contatos\n10;Acme;a@acme.com;00.000/0001;SP;3\n;Beta;;;RJ;0");

    const selects = Array.from(document.querySelectorAll("select")) as HTMLSelectElement[];
    expect(selects.map((s) => s.value)).toEqual(["number", "name", "domain", "size", "city", ""]);
    expect(screen.queryByText("Criar tag")).toBeNull();
    const update = screen.getByRole("checkbox", { name: "Atualizar dados existentes" });
    expect(update.getAttribute("aria-checked")).toBe("false");
    // Empresas não buscam campos personalizados.
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Importar agora/ }));
    await screen.findByText("progresso:Importação de empresas:op1");

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain("/api/companies/import");
    const fd = init.body as FormData;
    expect(fd.get("updateExisting")).toBe("false");
    expect(fd.get("tag")).toBeNull();
    const sent = await (fd.get("file") as Blob).text();
    expect(sent.split("\n")[0]).toBe("number,name,domain,size,city");
    expect(sent.split("\n")[1]).toBe("10,Acme,a@acme.com,00.000/0001,SP");
  });

  it("marcar 'atualizar existentes' envia a escolha explícita", async () => {
    renderPanel();
    await upload("Número,Nome\n10,Acme");
    fireEvent.click(screen.getByRole("checkbox", { name: "Atualizar dados existentes" }));
    fireEvent.click(screen.getByRole("button", { name: /Importar agora/ }));
    await screen.findByText("progresso:Importação de empresas:op1");
    const fd = fetchMock.mock.calls[0]![1].body as FormData;
    expect(fd.get("updateExisting")).toBe("true");
  });

  it("bloqueia o envio sem a coluna Nome mapeada", async () => {
    renderPanel();
    await upload("Número,Cidade\n10,SP");
    fireEvent.click(screen.getByRole("button", { name: /Importar agora/ }));
    await waitFor(() => expect(h.toastError).toHaveBeenCalled());
    expect(h.toastError.mock.calls[0]![0]).toMatch(/Nome/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  const EXPECTED_HEADER = "number,name,domain,phone,size,industry,cep,city,state,address,notes";

  async function sentCsv(): Promise<string[]> {
    fireEvent.click(screen.getByRole("button", { name: /Importar agora/ }));
    await screen.findByText("progresso:Importação de empresas:op1");
    const fd = fetchMock.mock.calls[0]![1].body as FormData;
    return (await (fd.get("file") as Blob).text()).split("\n");
  }

  it("modelo XLSX: células em formato texto e sobe sem remapear nenhuma coluna", async () => {
    const buf = await buildCompanyTemplateXlsx();
    const XLSX = await import("xlsx");
    const ws = XLSX.read(buf, { type: "array", cellNF: true }).Sheets["Empresas"]!;
    expect(ws["D2"]?.v).toBe("(11) 3333-0001");
    expect(ws["G2"]?.v).toBe("01310-100");
    expect(ws["A2"]?.z).toBe("@"); // Número em branco já como texto
    expect(ws["D100"]?.z).toBe("@"); // linhas vazias para preencher também

    renderPanel();
    await upload(buf, "empresas-modelo.xlsx");
    const selects = Array.from(document.querySelectorAll("select")) as HTMLSelectElement[];
    expect(selects.every((s) => s.value !== "")).toBe(true);

    const lines = await sentCsv();
    expect(lines[0]).toBe(EXPECTED_HEADER);
    expect(lines).toHaveLength(4); // cabeçalho + 3 exemplos (linhas vazias descartadas)
    expect(lines[1]).toBe(
      ',Acme Tecnologia,contato@acme.com.br,(11) 3333-0001,00.000.000/0001-00,Tecnologia,01310-100,São Paulo,SP,"Av. Paulista, 1000",',
    );
  });

  it("modelo CSV (separador ;) baixado pelo botão sobe sem remapear nenhuma coluna", async () => {
    let downloaded: Blob | null = null;
    vi.stubGlobal("URL", Object.assign(Object.create(URL), {
      createObjectURL: (b: Blob) => { downloaded = b; return "blob:x"; },
      revokeObjectURL: () => {},
    }));
    renderPanel();
    expect(screen.getByRole("button", { name: /Baixar modelo XLSX/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Baixar modelo CSV/ }));
    expect(downloaded).not.toBeNull();
    const csv = await downloaded!.text();
    expect(csv.replace(/^\ufeff/, "").split("\n")[0]).toBe(
      "Número;Nome;E-mail;Telefone;CNPJ;Setor;CEP;Cidade;Estado;Endereço;Notas",
    );

    await upload(csv, "empresas-modelo.csv");
    const selects = Array.from(document.querySelectorAll("select")) as HTMLSelectElement[];
    expect(selects.every((s) => s.value !== "")).toBe(true);
    const lines = await sentCsv();
    expect(lines[0]).toBe(EXPECTED_HEADER);
    expect(lines).toHaveLength(4);
    expect(lines[3]).toContain(",Gamma Group,");
  });

  it("na clássica, 'Fechar' no resultado volta ao começo e não fecha a janela", async () => {
    fetchMock.mockImplementation(async () =>
      new Response(JSON.stringify({ created: 1, updated: 0, skipped: 0, totalRows: 1, failed: [] }), { status: 200 }),
    );
    const onClose = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ImportPanel fixedEntity="companies" onDone={() => {}} onClose={onClose} />
      </QueryClientProvider>,
    );
    await upload("Nome\nAcme");
    fireEvent.click(screen.getByRole("button", { name: /Importar agora/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Fechar" }));
    expect(screen.getByText("Arraste o arquivo aqui")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
