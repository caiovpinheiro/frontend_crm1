/** @vitest-environment jsdom */
/**
 * L5 — faixas do Inbox: a 768–1023 px mantém lista + conversa lado a lado
 * (contato em gaveta); só abaixo de 768 px vira painel único.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/crm/page-header", () => ({
  PageHeader: ({ center }: { center?: ReactNode }) => <header>{center}</header>,
  PAGE_HEADER_STICKY_ATTR: "data-sticky-page-header",
  usePublishStickyChromeHeight: () => {},
}));
vi.mock("../inbox-header-controls", () => ({
  InboxCollapseHeaderButton: () => null,
  InboxCollapsiblePageHeader: ({ children }: { children: ReactNode }) => <>{children}</>,
  InboxExpandHeaderButton: () => null,
  InboxMobileCompactBar: ({ search }: { search: ReactNode }) => <div>{search}</div>,
  InboxMobilePaneToggle: () => null,
}));

import { InboxShell } from "../inbox-shell";

function renderShell(
  layout: "mobile" | "tablet" | "desktop",
  over: {
    hasActiveConversation?: boolean;
    drawerOpen?: boolean;
    onDrawer?: (open: boolean) => void;
    d4?: boolean;
    asideCollapsed?: boolean;
  } = {},
) {
  return render(
    <InboxShell
      pageHeader={{ icon: null, title: "Inbox" }}
      layout={layout}
      navRail={<nav>rail</nav>}
      hasActiveConversation={over.hasActiveConversation ?? true}
      onCloseConversation={() => {}}
      headerCollapsed={false}
      headerHydrated
      setHeaderCollapsed={() => {}}
      mobilePaneTab="chat"
      setMobilePaneTab={() => {}}
      conversationColumn={<section>lista</section>}
      chat={<section>chat</section>}
      aside={<aside>contato</aside>}
      asideCollapsed={over.asideCollapsed ?? false}
      convWidth={300}
      asideWidth={320}
      setAsideWidth={() => {}}
      tabletDrawerOpen={over.drawerOpen ?? false}
      onTabletDrawerChange={over.onDrawer ?? (() => {})}
      period={null}
      searchFilter={null}
      searchFilterWithPeriod={null}
      compactSearchFilter={null}
      mobileCallButton={null}
      templateModal={null}
      extraDialogs={null}
      d4Header={over.d4 ? { title: "Inbox", summary: { entrada: 6, esperando: 7, erro: 1 }, onRefresh: () => {}, refreshing: false } : undefined}
    />,
  );
}

afterEach(() => cleanup());

describe("InboxShell por faixa de largura", () => {
  it("tablet: lista e conversa juntas; contato fora até abrir a gaveta", () => {
    renderShell("tablet");
    expect(screen.getByText("lista")).toBeTruthy();
    expect(screen.getByText("chat")).toBeTruthy();
    expect(screen.queryByText("contato")).toBeNull();
    expect(screen.getByLabelText("Abrir painel do contato")).toBeTruthy();
    const grid = screen.getByTestId("inbox-tablet-body");
    expect(grid.style.gridTemplateColumns).toBe("300px minmax(0, 1fr)");
  });

  it("tablet: o botão pede para abrir; com a gaveta aberta o contato aparece sobre a conversa", () => {
    const onDrawer = vi.fn();
    renderShell("tablet", { onDrawer });
    fireEvent.click(screen.getByLabelText("Abrir painel do contato"));
    expect(onDrawer).toHaveBeenCalledWith(true);
    cleanup();

    renderShell("tablet", { drawerOpen: true, onDrawer });
    expect(screen.getByTestId("inbox-tablet-drawer")).toBeTruthy();
    expect(screen.getByText("contato")).toBeTruthy();
    expect(screen.getByText("chat")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onDrawer).toHaveBeenCalledWith(false);
  });

  it("tablet sem conversa aberta: sem botão de contato", () => {
    renderShell("tablet", { hasActiveConversation: false });
    expect(screen.queryByLabelText("Abrir painel do contato")).toBeNull();
  });

  it("celular: painel único (conversa aberta mostra só o chat)", () => {
    renderShell("mobile");
    expect(screen.getByText("chat")).toBeTruthy();
    expect(screen.queryByText("lista")).toBeNull();
    expect(screen.queryByTestId("inbox-tablet-body")).toBeNull();
  });

  it("desktop: três colunas, sem gaveta", () => {
    const { container } = renderShell("desktop");
    expect(screen.getByText("lista")).toBeTruthy();
    expect(screen.getByText("chat")).toBeTruthy();
    expect(screen.getByText("contato")).toBeTruthy();
    expect(screen.queryByTestId("inbox-tablet-body")).toBeNull();
    const grid = Array.from(container.querySelectorAll<HTMLElement>("div")).find(
      (el) => el.style.gridTemplateColumns.startsWith("var(--rs-list, 300px)"),
    );
    expect(grid?.style.gridTemplateColumns).toBe("var(--rs-list, 300px) minmax(0, 1fr) var(--rs-aside, 320px)");
  });
});

describe("InboxShell na nova interface (D4)", () => {
  it("desktop: faixa de título do protótipo (.page-head) e a grade .d4-ix logo abaixo", () => {
    const { container } = renderShell("desktop", { d4: true });
    expect(container.querySelector("header")).toBeNull();
    const page = container.querySelector(".d4-ix-page");
    expect(page).toBeTruthy();
    const grid = container.querySelector<HTMLElement>(".d4-ix");
    expect(page?.firstElementChild?.classList.contains("d4-ix-ph")).toBe(true);
    expect(page?.firstElementChild?.querySelector("h1")?.textContent).toBe("Inbox");
    expect(page?.children[1]).toBe(grid);
    expect(grid?.getAttribute("data-aside")).toBe("true");
  });

  it("desktop com contato recolhido: duas colunas", () => {
    const { container } = renderShell("desktop", { d4: true, asideCollapsed: true });
    const grid = container.querySelector<HTMLElement>(".d4-ix");
    expect(grid?.getAttribute("data-aside")).toBe("false");
    expect(grid?.style.gridTemplateColumns).toBe("var(--rs-list, 300px) minmax(0, 1fr)");
  });

  it("tablet: faixa de título do protótipo e o corpo .d4-ix logo abaixo", () => {
    const { container } = renderShell("tablet", { d4: true });
    expect(container.querySelector("header")).toBeNull();
    const body = container.querySelector("[data-testid='inbox-tablet-body'].d4-ix");
    expect(body).toBeTruthy();
    const page = container.querySelector(".d4-ix-page");
    expect(page?.firstElementChild?.classList.contains("d4-ix-ph")).toBe(true);
    expect(page?.children[1]).toBe(body);
  });

  it("tablet D4 (e D4 abaixo de 1280 px): sem abinha lateral nem segundo Fechar na gaveta", () => {
    renderShell("tablet", { d4: true });
    expect(screen.queryByLabelText("Abrir painel do contato")).toBeNull();
    cleanup();
    renderShell("tablet", { d4: true, drawerOpen: true });
    const drawer = screen.getByTestId("inbox-tablet-drawer");
    expect(drawer.querySelector('button[aria-label="Fechar painel do contato"]')).toBeNull();
    expect(drawer.className).toContain("rounded-[28px]");
  });

  it("celular: só a lista, sem faixa; conversa aberta volta à barra compacta", () => {
    const { container } = renderShell("mobile", { d4: true, hasActiveConversation: false });
    expect(container.querySelector("header")).toBeNull();
    expect(screen.getByText("lista")).toBeTruthy();
    expect(container.querySelector(".d4-ix-page")).toBeTruthy();
    cleanup();
    const r = renderShell("mobile", { d4: true, hasActiveConversation: true });
    // Sem faixa de título na tela; o h1 fica só para leitor de tela (protótipo: .page-title com 1 px).
    expect(r.container.querySelector("header")).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Inbox" }).className).toBe("d4-sr");
    expect(r.container.querySelector(".d4-ix-page")).toBeNull();
  });
});
