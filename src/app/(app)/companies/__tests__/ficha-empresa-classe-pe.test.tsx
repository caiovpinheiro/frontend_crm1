/** @vitest-environment jsdom */
/** Ficha da empresa: a classe da folga do pé (celular) só entra na nova interface. */
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ d4: false }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/use-confirm", () => ({ useConfirm: () => vi.fn(async () => false) }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("@/components/crm/page-header", () => ({ PageHeader: () => null }));
vi.mock("@/components/companies/company-tasks", () => ({ CompanyTasks: () => null }));
vi.mock("@/features/directory-v2/hooks", () => ({
  useCompany: () => ({ data: undefined, isLoading: true, isError: false, error: null }),
  useUpdateCompany: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteCompany: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import CompanyDetailClientPage from "@/app/(app)/companies/[id]/client-page";

afterEach(cleanup);

const SCROLLER = "flex min-h-0 flex-1 flex-col gap-3.5 overflow-auto pr-2";

it("clássica: a área que rola mantém exatamente as classes de antes", () => {
  m.d4 = false;
  const { container } = render(<CompanyDetailClientPage id="1" />);
  expect(container.querySelector(".d4-scr-end")).toBeNull();
  expect(container.querySelector("main > div")?.className).toBe(SCROLLER);
});

it("nova interface: a área que rola leva a classe da folga do pé", () => {
  m.d4 = true;
  const { container } = render(<CompanyDetailClientPage id="1" />);
  expect(container.querySelector("main > div")?.className).toBe(`d4-scr-end ${SCROLLER}`);
});
