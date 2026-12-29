/** @vitest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const errors = Array.from({ length: 6 }, (_, i) => ({ itemId: `row-${46 + i}`, message: `Erro ${i + 1}`, attempt: 0, at: "" }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), message: vi.fn() } }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/hooks/use-bulk-operation", async (original) => ({
  ...(await original<object>()),
  useBulkOperation: () => ({
    data: { id: "op1", type: "DEAL_IMPORT", status: "PARTIAL", total: 10, processed: 10, succeeded: 4, failed: 6, progressPercent: 100, errors, errorsTruncated: false },
    error: null, isLoading: false, refetch: vi.fn(),
  }),
}));

import { BulkOperationProgressDialog } from "../bulk-operation-progress-dialog";

HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };

/** 9d527c29, bulk-operation-progress-dialog.tsx (lista de `data.errors`): identificador da linha e todos os erros. */
describe("Andamento em massa (D4): erros, como em 9d527c29", () => {
  afterEach(cleanup);

  it("mostra a linha da planilha e todos os erros, sem 'Ver todos'", () => {
    render(<BulkOperationProgressDialog operationId="op1" onOpenChange={() => {}} />);
    for (const e of errors) {
      expect(screen.getByText(e.itemId)).toBeTruthy();
      expect(screen.getByText(e.message)).toBeTruthy();
    }
    expect(screen.queryByText(/Ver todos/)).toBeNull();
    expect(screen.queryByText("Item 1")).toBeNull();
  });
});
