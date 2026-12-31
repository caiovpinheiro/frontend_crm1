/** @vitest-environment jsdom */
/** Estados que ainda saíam no desenho antigo: na D4 usam o D4State; na clássica, nada muda. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ d4: true, dupes: {} as Record<string, unknown>, deals: {} as Record<string, unknown> }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/components/ui/form-dialog", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  FormDialog: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/features/directory-v2/hooks", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  useContactDuplicates: () => ({ refetch: vi.fn(), ...m.dupes }),
  useMergeContacts: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock("@/features/pipeline-v2/hooks/use-deals-list", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  useDealsList: () => m.deals,
}));

import { EmptyAside, NoDealTab } from "@/app/(app)/inbox/_components/inbox-placeholders";
import { DuplicatesSheet } from "@/app/(app)/contacts/client-page";
import { CallsNotEnabledState } from "@/app/(app)/logs/_client";
import { DealDuplicatesSheet } from "@/app/(app)/pipeline/list/client-page";
import { AppLoading } from "@/components/crm/app-loading";
import { RestrictedScreen } from "@/components/crm/restricted-screen";

afterEach(() => {
  cleanup();
  m.d4 = true;
});

const noop = () => undefined;
const deals = (onOpenDeal = vi.fn()) => (
  <DealDuplicatesSheet open onOpenChange={noop} pipelineId="p" status={undefined} enabled onOpenDeal={onOpenDeal} />
);
const semD4 = (c: HTMLElement) => expect(c.innerHTML).not.toMatch(/class="[^"]*\bd4-/);

describe("erro de carregamento", () => {
  it("D4: um alerta só, com a ação", () => {
    const retry = vi.fn();
    const { container } = render(<AppLoading error="Falhou" onRetry={retry} />);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(container.querySelector('[data-app-loading-state="error"] .d4-state-title')?.textContent).toBe("Falhou");
    expect(container.querySelector(".brand-loader")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
  it("clássica: marca, texto e botão de antes", () => {
    m.d4 = false;
    const { container } = render(<AppLoading error="Falhou" />);
    semD4(container);
    expect(container.querySelector(".brand-loader")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Recarregar" })).toBeTruthy();
  });
});

describe("acesso restrito", () => {
  it("D4: cartão padrão, sem selo de dado pendente; dentro da moldura sai só o cartão", () => {
    const { container, rerender } = render(<RestrictedScreen />);
    expect(container.querySelector("main .d4-scard.d4-denied")).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Acesso restrito");
    expect(screen.getByRole("link", { name: "Voltar ao dashboard" }).getAttribute("href")).toBe("/dashboard");
    expect(container.innerHTML).not.toContain("Dado pendente");
    rerender(<RestrictedScreen inShell />);
    expect(container.querySelector("main")).toBeNull();
    expect(screen.getByRole("heading", { level: 2 })).toBeTruthy();
  });
  it("clássica: igual com ou sem `inShell`", () => {
    m.d4 = false;
    const { container, rerender } = render(<RestrictedScreen />);
    semD4(container);
    const before = container.innerHTML;
    rerender(<RestrictedScreen inShell />);
    expect(container.innerHTML).toBe(before);
  });
});

describe("vazios", () => {
  it.each([
    ["sem negócio", () => <NoDealTab message="Vincule um negócio." />, "Nenhum negócio vinculado", "Nenhum negocio vinculado"],
    ["sem contato", () => <EmptyAside />, "Sem contato selecionado.", "Sem contato selecionado."],
    ["telefonia", () => <CallsNotEnabledState />, "Módulo de Telefonia não habilitado", "Módulo de Telefonia não habilitado"],
  ])("%s", (_, node, d4Title, classicTitle) => {
    const first = render(node());
    expect(screen.getByRole("heading").className).toBe("d4-state-title");
    expect(screen.getByRole("heading").textContent).toBe(d4Title);
    first.unmount();
    m.d4 = false;
    const { container } = render(node());
    semD4(container);
    expect(container.textContent).toContain(classicTitle);
  });
});

describe("localizar duplicados", () => {
  it("contatos: carregando e vazio", () => {
    m.dupes = { isLoading: true };
    const view = render(<DuplicatesSheet open onOpenChange={noop} />);
    expect(screen.getByRole("status").textContent).toContain("Analisando contatos…");
    m.dupes = { isLoading: false, data: { groups: [] } };
    view.rerender(<DuplicatesSheet open onOpenChange={noop} />);
    expect(screen.getByText("Nenhuma duplicata encontrada").className).toBe("d4-state-title");
    view.unmount();
    m.d4 = false;
    semD4(render(<DuplicatesSheet open onOpenChange={noop} />).container);
  });

  it("negócios: carregando, vazio e grupos que abrem o negócio", () => {
    m.deals = { isLoading: true };
    const open = vi.fn();
    const view = render(deals(open));
    expect(screen.getByRole("status").textContent).toContain("Analisando negócios…");
    m.deals = { isLoading: false, data: { items: [] } };
    view.rerender(deals(open));
    expect(screen.getByRole("heading").className).toBe("d4-state-title");
    const deal = (id: string, number: number) => ({ id, number, title: "Proposta Acme", stage: { name: "Novo" }, contact: null });
    m.deals = { isLoading: false, data: { items: [deal("a", 1), deal("b", 2)] } };
    view.rerender(deals(open));
    expect(view.container.querySelectorAll(".d4-est-group .d4-ct-row")).toHaveLength(2);
    fireEvent.click(view.container.querySelectorAll<HTMLButtonElement>(".d4-ct-row")[1]);
    expect(open).toHaveBeenCalledWith("b", 2);
    view.unmount();
    m.d4 = false;
    semD4(render(deals()).container);
  });
});
