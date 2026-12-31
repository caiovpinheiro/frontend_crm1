/** @vitest-environment jsdom */
/** Vagas na nova interface (D4): cartão, ações de status, candidatos, vazio e erro. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
const mutate = vi.fn();
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => true }));
vi.mock("@/features/products-v2/hooks", () => ({
  useJobMutations: () => ({ update: { mutate }, create: { isPending: false, mutateAsync: vi.fn() } }),
  useJobCandidates: () => ({ data: [{ id: "d1", title: "C", contact: { id: "c1", name: "Patrícia" }, stage: { id: "s", name: "Entrevista", isWon: false, isLost: false } }], isLoading: false }),
  useJobOpening: () => ({ data: { stakeholders: [] } }),
  useCompaniesSearch: () => ({ data: [] }),
  usePipelinesLite: () => ({ data: [] }),
}));

import { JobOpeningsD4, type JobOpeningsD4Props } from "./job-openings-d4";
import type { JobOpening } from "@/features/products-v2/types";

const job: JobOpening = { id: "j1", title: "Auxiliar", status: "OPEN", clientCompanyId: "c", clientCompany: { id: "c", name: "Clínica" }, product: null, candidatePipelineId: null, reserveStageId: null, consumeStageId: null, b2bDealId: null, poolId: "p", stats: { poolId: "p", balance: 3, capacity: 6, reserved: 1, consumed: 2 } };
const onStatus = vi.fn();
const onRetry = vi.fn();
const base = (o: Partial<JobOpeningsD4Props> = {}): JobOpeningsD4Props => ({ jobs: [job], loading: false, error: false, onRetry, status: "", onStatus, canManage: true, onNew: vi.fn(), dialog: null, ...o });
beforeEach(() => { mutate.mockReset(); onStatus.mockReset(); onRetry.mockReset(); });
afterEach(() => cleanup());


const phoneWidth = () =>
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("760px"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
/** Está antes na tela (ordem do documento). */
const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("JobOpeningsD4", () => {
  it("Pausar chama a mesma atualização da clássica e Candidatos abre a lista", () => {
    render(<JobOpeningsD4 {...base()} />);
    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    expect(mutate).toHaveBeenCalledWith({ jid: "j1", body: { status: "PAUSED" } });
    fireEvent.click(screen.getByRole("button", { name: /Candidatos/ }));
    expect(screen.getByText("Patrícia")).toBeTruthy();
  });
  it("filtro de status e estados vazio e erro", () => {
    const { rerender } = render(<JobOpeningsD4 {...base({ jobs: [], status: "OPEN" })} />);
    fireEvent.click(screen.getByRole("button", { name: "Ver todas" }));
    expect(onStatus).toHaveBeenCalledWith("");
    rerender(<JobOpeningsD4 {...base({ error: true })} />);
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onRetry).toHaveBeenCalled();
  });
  it("computador: status na linha do título, antes de Nova vaga; celular: embaixo dele", () => {
    const { container, unmount } = render(<JobOpeningsD4 {...base()} />);
    const head = container.querySelector("header.d4-std") as HTMLElement;
    const paused = screen.getByRole("button", { name: "Pausadas" });
    expect(head.contains(paused)).toBe(true);
    expect(before(paused, screen.getByRole("button", { name: "Nova vaga" }))).toBe(true);
    expect(head.querySelector(".d4-psum")!.textContent).toBe("1 vaga");
    fireEvent.click(paused);
    expect(onStatus).toHaveBeenCalledWith("PAUSED");
    expect(container.querySelector(".d4-k1-jb-tools")).toBeNull();
    unmount();
    phoneWidth();
    try {
      const { container: phone } = render(<JobOpeningsD4 {...base()} />);
      expect(phone.querySelector(".d4-k1-jb-tools")!.contains(screen.getByRole("button", { name: "Pausadas" }))).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
