/** @vitest-environment jsdom */
/**
 * Nova interface (D4) no celular: com a conversa aberta vale o modo imersivo
 * do protótipo — só a conversa (cabeçalho com Voltar), sem título da página
 * nem lista. A interface atual segue com o layout de painel único.
 */
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/crm/page-header", () => ({
  PageHeader: ({ center }: { center?: ReactNode }) => <header>{center}</header>,
  usePublishStickyChromeHeight: () => {},
  PAGE_HEADER_STICKY_ATTR: "data-page-header-sticky",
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

describe("InboxShell D4 no celular", () => {
  it("conversa aberta: só o chat, sem lista nem cabeçalho da página", () => {
    const { container } = renderShell("mobile", { d4: true });
    expect(screen.getByText("chat")).toBeTruthy();
    expect(screen.queryByText("lista")).toBeNull();
    expect(container.querySelector(".d4-psum")).toBeNull();
    expect(screen.queryByRole("button", { name: "Atualizar fila" })).toBeNull();
    expect(container.querySelector(".d4-ix-mconv")).toBeTruthy();
    expect(screen.getByText("rail")).toBeTruthy();
  });

  it("sem conversa aberta: volta para a lista", () => {
    const { container } = renderShell("mobile", { d4: true, hasActiveConversation: false });
    expect(container.querySelector(".d4-ix-mconv")).toBeNull();
    expect(screen.getByText("lista")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Inbox" })).toBeTruthy();
    expect(container.querySelector(".d4-ph-sub")?.textContent).toBe("6 na Entrada · 7 aguardando resposta · 1 com erro");
    expect(screen.getByRole("button", { name: "Atualizar fila" })).toBeTruthy();
    // Sem fluxo no CRM: visível, desligado e com o selo.
    expect((screen.getByRole("button", { name: "Nova conversa" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Dado pendente")).toBeTruthy();
  });

  it("interface atual não entra no modo imersivo", () => {
    const { container } = renderShell("mobile");
    expect(container.querySelector(".d4-ix-mconv")).toBeNull();
  });
});
