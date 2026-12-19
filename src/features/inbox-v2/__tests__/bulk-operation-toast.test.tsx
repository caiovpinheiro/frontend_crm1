/** @vitest-environment jsdom */
/**
 * Aviso das ações em massa que rodam no leads-worker: andamento, cancelamento
 * e resultado no MESMO aviso, sem redesenhar a página a cada consulta.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { toast, Toaster } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  BulkOperationStatus,
  BulkOperationStatusResponse,
} from "@/hooks/use-bulk-operation";

import {
  estimateRemainingMs,
  showBulkOperationToast,
  type InboxBulkKind,
} from "../extras/bulk-operation-toast";
import { useInboxBulkActions } from "../hooks/use-inbox-bulk-actions";

const TOTAL = 13_625;

let op: Partial<BulkOperationStatusResponse>;
let cancelResponse: () => Response | Promise<Response>;
let seq = 0;
let opId = "";
let qc: QueryClient;
const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) =>
  init?.method === "POST" ? cancelResponse() : json(op),
);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const calls = (method: "GET" | "POST") =>
  fetchMock.mock.calls.filter(([, init]) => (init?.method ?? "GET") === method).length;

function setOp(status: BulkOperationStatus, processed: number, failed = 0) {
  op = {
    id: opId,
    status,
    total: TOTAL,
    processed,
    failed,
    succeeded: processed - failed,
    progressPercent: Math.round((processed / TOTAL) * 100),
    startedAt: status === "PENDING" ? null : "2026-12-18T10:00:00.000Z",
  };
}

const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const text = () =>
  [...document.querySelectorAll("[data-sonner-toast]")].map((n) => n.textContent).join(" | ");
const types = () =>
  [...document.querySelectorAll("[data-sonner-toast]")].map((n) => n.getAttribute("data-type"));

async function start(kind: InboxBulkKind = "resolve", skipped = 0) {
  render(<Toaster />);
  act(() => showBulkOperationToast(qc, { operationId: opId, kind, total: TOTAL, skipped }));
  await tick(50);
}

async function confirmCancel() {
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  await tick(50);
  fireEvent.click(screen.getByRole("button", { name: "Parar agora" }));
}

// jsdom não implementa <dialog>.showModal/close.
const { showModal, close } = HTMLDialogElement.prototype;

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockClear();
  opId = `op-${++seq}`;
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  setOp("PROCESSING", 0);
  cancelResponse = () => {
    op = { ...op, status: "CANCELLED" };
    return json({ message: "Operação cancelada.", status: "CANCELLED" });
  };
});

afterEach(async () => {
  act(() => void toast.dismiss());
  await tick(1_000);
  cleanup();
  qc.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Object.assign(HTMLDialogElement.prototype, { showModal, close });
});

describe("andamento", () => {
  it("avança no mesmo aviso, com números em pt-BR e barra", async () => {
    await start();
    expect(text()).toContain("Encerrando 0 de 13.625 (0%)");

    setOp("PROCESSING", 8_779);
    await tick(2_000);
    expect(types()).toEqual(["loading"]);
    expect(text()).toContain("Encerrando 8.779 de 13.625 (64%)");
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("64");
  });

  it.each([
    ["assign", "Reatribuindo 8.779 de 13.625 (64%)"],
    ["unassign", "Removendo responsável de8.779 de 13.625 (64%)"],
  ] as const)("vale para %s", async (kind, expected) => {
    setOp("PROCESSING", 8_779);
    await start(kind);
    expect(text()).toContain(expected);
  });

  it("mantém a consulta em uma a cada 2 s", async () => {
    await start();
    expect(calls("GET")).toBe(1);
    await tick(10_000);
    expect(calls("GET")).toBe(6);
  });

  it("só mostra tempo restante depois de medir a taxa", async () => {
    await start();
    expect(text()).not.toContain("restante");
    for (const n of [100, 200, 300]) {
      setOp("PROCESSING", n);
      await tick(2_000);
    }
    expect(text()).not.toContain("restante");
    setOp("PROCESSING", 400);
    await tick(2_000);
    // 50 conversas/s → 13.225 restantes em ~4,4 min.
    expect(text()).toContain("Cerca de 5 min restantes");
  });

  it("não estima sem amostra, sem avanço ou já no fim", () => {
    expect(estimateRemainingMs(null, { at: 9e9, processed: 50 }, 100)).toBeNull();
    const first = { at: 0, processed: 50 };
    expect(estimateRemainingMs(first, { at: 60_000, processed: 50 }, 100)).toBeNull();
    expect(estimateRemainingMs(first, { at: 60_000, processed: 100 }, 100)).toBeNull();
    expect(estimateRemainingMs(first, { at: 10_000, processed: 75 }, 100)).toBe(10_000);
  });

  it("acompanha duas operações ao mesmo tempo", async () => {
    await start();
    act(() =>
      showBulkOperationToast(qc, { operationId: `${opId}-b`, kind: "assign", total: 300 }),
    );
    setOp("PROCESSING", 8_779);
    await tick(2_000);
    expect(text()).toContain("Encerrando 8.779");
    expect(text()).toContain("Reatribuindo 8.779");
  });

  it("mostra as que exigem tabulação junto do andamento e no fim", async () => {
    setOp("PROCESSING", 8_779);
    await start("resolve", 1_200);
    const note = "1.200 exigem tabulação e não foram encerradas";
    expect(types()).toEqual(["loading"]);
    expect(text()).toContain("8.779 de 13.625");
    expect(text()).toContain(note);

    setOp("COMPLETED", TOTAL);
    await tick(2_000);
    expect(types()).toEqual(["warning"]);
    expect(text()).toContain("13.625 conversas encerradas");
    expect(text()).toContain(note);
  });
});

describe("fim", () => {
  it.each([
    ["COMPLETED", 0, "success", "13.625 conversas encerradas"],
    ["PARTIAL", 25, "warning", "13.600 conversas encerradas, 25 falharam"],
    ["FAILED", TOTAL, "error", "Falha ao encerrar as conversas em massa."],
  ] as const)("%s", async (status, failed, type, expected) => {
    const invalidate = vi.spyOn(qc, "invalidateQueries");
    await start();
    expect(invalidate).not.toHaveBeenCalled();
    setOp(status, TOTAL, failed);
    await tick(2_000);
    expect(types()).toEqual([type]);
    expect(text()).toContain(expected);
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["distribution-pending"] });

    const before = calls("GET");
    await tick(3_000);
    expect(calls("GET")).toBe(before);
  });
});

describe("cancelar", () => {
  it("pede confirmação e não cancela se a pessoa voltar", async () => {
    await start();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await tick(50);
    const dialog = screen.getByRole("dialog").textContent;
    expect(dialog).toContain("já encerradas continuam encerradas");
    expect(dialog).toContain("bloco em andamento ainda termina");
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    await tick(500);
    expect(calls("POST")).toBe(0);
  });

  it("cancela e diz quantas foram processadas", async () => {
    setOp("PROCESSING", 8_779);
    await start();
    await confirmCancel();
    await tick(100);
    expect(types()).toEqual(["info"]);
    expect(text()).toContain("Encerramento cancelado");
    expect(text()).toContain("8.779 de 13.625 foram processadas antes de parar");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("cancelada ainda na fila: nada foi alterado", async () => {
    setOp("PENDING", 0);
    await start();
    expect(text()).toContain("Aguardando início");
    await confirmCancel();
    await tick(100);
    expect(text()).toContain("Nenhuma conversa foi alterada.");
  });

  it("clique repetido envia um pedido só", async () => {
    let release!: (r: Response) => void;
    cancelResponse = () => new Promise<Response>((resolve) => (release = resolve));
    await start();
    await confirmCancel();
    const pending = screen.getByRole("button", { name: "Cancelando…" });
    expect((pending as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(pending);
    await tick(0);
    expect(calls("POST")).toBe(1);

    // Pedido aceito, mas a consulta ainda não viu o fim: segue travado.
    release(json({ status: "CANCELLED" }));
    await tick(100);
    const button = screen.getByRole("button", { name: "Cancelando…" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it.each([
    ["erro do servidor", () => json({ message: "Operação requer organização." }, 403), "Operação requer organização."],
    ["200 sem cancelar", () => json({ message: "Não foi possível cancelar.", status: "PROCESSING" }), "Não foi possível cancelar."],
  ])("%s: avisa, mantém o andamento e permite tentar de novo", async (_n, response, message) => {
    setOp("PROCESSING", 8_779);
    await start();
    const ok = cancelResponse;
    cancelResponse = response;
    await confirmCancel();
    await tick(100);
    expect(text()).toContain(message);
    expect(text()).toContain("Encerrando 8.779");
    expect(screen.queryByRole("dialog")).toBeNull();

    cancelResponse = ok;
    await confirmCancel();
    await tick(100);
    expect(calls("POST")).toBe(2);
    expect(text()).toContain("Encerramento cancelado");
  });

  it("terminou antes do cancelamento: mostra o resultado normal", async () => {
    await start();
    cancelResponse = () => {
      setOp("COMPLETED", TOTAL);
      return json({ message: "Operação já finalizada.", status: "COMPLETED" });
    };
    await confirmCancel();
    await tick(100);
    expect(types()).toEqual(["success"]);
    expect(text()).toContain("13.625 conversas encerradas");
  });
});

it("a página não redesenha enquanto o aviso avança", async () => {
  render(<Toaster />);
  let renders = 0;
  const mutate = vi.fn((_vars: unknown, opts: { onSuccess: (r: unknown) => void }) =>
    opts.onSuccess({ operationId: opId, total: TOTAL, skipped: [] }),
  );
  const noop = () => {};
  const { result } = renderHook(
    () => {
      renders++;
      return useInboxBulkActions({
        bulkAction: { mutate },
        selectedIds: new Set(["c1"]),
        selectAllFilter: true,
        exitSelectionMode: noop,
        filterTotal: TOTAL,
        tab: ["todos"],
        setTab: noop,
        serverFilters: {},
        displayRows: [],
        sessionUserId: null,
        canSkipAutomations: false,
        refreshInboxQueue: async () => {},
      } as unknown as Parameters<typeof useInboxBulkActions>[0]);
    },
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={qc}>{children}</QueryClientProvider>
      ),
    },
  );
  act(() => result.current.handleBulkAction("resolve"));
  await tick(50);
  const before = renders;

  for (const n of [50, 100, 150]) {
    setOp("PROCESSING", n);
    await tick(2_000);
  }
  expect(text()).toContain("Encerrando 150 de 13.625");
  setOp("COMPLETED", TOTAL);
  await tick(2_000);
  expect(types()).toEqual(["success"]);
  expect(renders).toBe(before);
});
