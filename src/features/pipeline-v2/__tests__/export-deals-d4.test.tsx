/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ urls: [] as string[] }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/features/shared/queries/pipelines", async () => {
  const { PIPELINES } = await import("./import-deals-d4-pipelines");
  return { usePipelinesQuery: () => ({ data: PIPELINES }) };
});

import { ExportDealsDialogD4 } from "../deals-import-export-d4";
import { ExportPanel, type ExportScope } from "../import-export";
import { pick } from "./import-deals-d4-harness";

const FILTERED: ExportScope = { pipelineId: "p1", filters: { search: "ana" }, status: "ALL", filteredTotal: 3, pipelineTotal: 9 };

function stub() {
  h.urls = [];
  vi.stubGlobal("fetch", async (url: string) => {
    h.urls.push(String(url).replace(/^https?:\/\/[^/]+/, ""));
    return new Response("a;b", { status: 200 });
  });
  URL.createObjectURL = () => "blob:x";
  URL.revokeObjectURL = () => {};
}
async function sent(button: string | RegExp) {
  fireEvent.click(await screen.findByRole("button", { name: button }));
  await waitFor(() => expect(h.urls).toHaveLength(1));
  return h.urls[0];
}

/** O que a clássica pede (ExportPanel, `buildDealsQuery` igual a 9d527c29) para o mesmo recorte. */
async function classicUrl(scope: ExportScope, button: string) {
  stub();
  render(<ExportPanel scope={scope} />);
  const url = await sent(button);
  cleanup();
  stub();
  return url;
}

describe("Exportar negócios no Kanban (D4), como em 9d527c29", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("com filtro ligado, começa na base filtrada e faz o mesmo pedido da clássica", async () => {
    const classic = await classicUrl(FILTERED, "Exportar negócios (CSV)");
    render(<ExportDealsDialogD4 scope={FILTERED} onClose={() => {}} />);
    const url = await sent("Exportar CSV");
    expect(url).toBe(classic);
    expect(url).toMatch(/\/api\/deals\/export\?pipelineId=p1&f=/);
  });

  it("sem filtro, exporta o funil inteiro", async () => {
    const scope: ExportScope = { pipelineId: "p1", filters: {}, status: "ALL" };
    const classic = await classicUrl(scope, "Exportar negócios (CSV)");
    render(<ExportDealsDialogD4 scope={scope} onClose={() => {}} />);
    expect(await sent("Exportar CSV")).toBe(classic);
  });

  it("dá para escolher todos os pipelines", async () => {
    stub();
    render(<ExportDealsDialogD4 scope={{ pipelineId: "p1", filters: {} }} onClose={() => {}} />);
    await screen.findByRole("button", { name: "Exportar CSV" });
    pick(/Funil/, "Todos os pipelines");
    expect(await sent("Exportar CSV")).toMatch(/\/api\/deals\/export$/);
  });

  it("exporta contatos e a janela continua aberta no fim", async () => {
    const classic = await classicUrl(FILTERED, "Exportar contatos (CSV)");
    const onClose = vi.fn();
    render(<ExportDealsDialogD4 scope={FILTERED} onClose={onClose} />);
    expect(await sent(/Exportar contatos/)).toBe(classic);
    await waitFor(() => expect((screen.getByRole("button", { name: "Exportar CSV" }) as HTMLButtonElement).disabled).toBe(false));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("dá para fechar durante a exportação, e o arquivo baixa do mesmo jeito", async () => {
    let responde!: (r: Response) => void;
    let sinal: AbortSignal | null | undefined;
    vi.stubGlobal("fetch", (_url: string, init?: RequestInit) => {
      sinal = init?.signal;
      return new Promise<Response>((r) => { responde = r; });
    });
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = () => {};
    vi.mocked(toast.success).mockClear();
    function Tela() {
      const [aberta, setAberta] = useState(true);
      return aberta ? <ExportDealsDialogD4 scope={FILTERED} onClose={() => setAberta(false)} /> : null;
    }
    render(<Tela />);
    fireEvent.click(await screen.findByRole("button", { name: "Exportar CSV" }));
    fireEvent.click((await screen.findAllByRole("button", { name: "Fechar" })).at(-1)!);
    await waitFor(() => expect(screen.queryByText("Exportar negócios")).toBeNull());
    expect(sinal?.aborted ?? false).toBe(false);
    responde(new Response("a;b", { status: 200 }));
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledTimes(1));
    expect(toast.success).toHaveBeenCalledWith("Exportação concluída. Verifique seus downloads.");
  });
});
