/** @vitest-environment jsdom */
/** Importar e exportar da Lista e do Sales Hub: janelas do Kanban na D4, painéis de antes na clássica. */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true, importProps: vi.fn(), exportProps: vi.fn() }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("@/components/crm/tooltip-glass", () => ({ TooltipGlass: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/features/pipeline-v2/deals-import-export-d4", () => ({
  ImportDealsDialogD4: (p: unknown) => {
    h.importProps(p);
    return <div>janela importar D4</div>;
  },
  ExportDealsDialogD4: (p: unknown) => {
    h.exportProps(p);
    return <div>janela exportar D4</div>;
  },
}));
vi.mock("@/features/pipeline-v2/import-export", async (original) => ({
  ...(await original<typeof import("@/features/pipeline-v2/import-export")>()),
  ImportPanel: () => <div>painel importar clássico</div>,
  ExportPanel: () => <div>painel exportar clássico</div>,
}));

import { ImportExportModal } from "@/app/(app)/pipeline/list/client-page";
import { FlowImportExportModal } from "@/components/pipeline/sales-hub-host";

const scope = { pipelineId: "p1", status: "OPEN" as const, filteredTotal: 3 };
const noop = () => {};

const PLACES = [
  ["Lista", (tab: "import" | "export") => <ImportExportModal activeTab={tab} onClose={noop} bump={noop} exportScope={scope} />],
  ["Sales Hub", (tab: "import" | "export") => <FlowImportExportModal activeTab={tab} onClose={noop} onDone={noop} onRefresh={noop} exportScope={scope} />],
] as const;

describe.each(PLACES)("%s", (_name, ui) => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    h.d4 = true;
  });

  it("na D4 abre as janelas de negócios, com o funil e o recorte", () => {
    render(ui("import"));
    expect(screen.getByText("janela importar D4")).toBeTruthy();
    expect(h.importProps).toHaveBeenCalledWith(expect.objectContaining({ pipelineId: "p1" }));
    cleanup();
    render(ui("export"));
    expect(screen.getByText("janela exportar D4")).toBeTruthy();
    expect(h.exportProps).toHaveBeenCalledWith(expect.objectContaining({ scope }));
  });

  it("na clássica segue com os painéis de antes", () => {
    h.d4 = false;
    render(ui("import"));
    expect(screen.getByText("painel importar clássico")).toBeTruthy();
    cleanup();
    render(ui("export"));
    expect(screen.getByText("painel exportar clássico")).toBeTruthy();
    expect(h.importProps).not.toHaveBeenCalled();
    expect(h.exportProps).not.toHaveBeenCalled();
  });
});
