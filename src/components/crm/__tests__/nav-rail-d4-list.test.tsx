/** @vitest-environment jsdom */
/**
 * Lista da barra lateral na nova interface (D4, protótipo variação A): sete
 * destinos com rótulo e "Mais", que abre os demais em blocos.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ children, href, prefetch: _p, ...rest }: { children?: ReactNode; href: string; prefetch?: boolean }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { TooltipProvider } from "@/components/ui/tooltip";
import type { NavRailMode } from "@/hooks/use-nav-rail-mode";
import { buildRailStructure, RAIL_EXTRAS, type RailLink } from "@/lib/nav-rail-structure";
import { resolveSidebarItems } from "@/lib/sidebar-catalog";
import type { RailAlert } from "../nav-rail-d4-item";
import { NavRailD4List } from "../nav-rail-d4-list";

// jsdom não tem o que o Radix usa para posicionar e medir.
beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  g.DOMRect ??= class {};
  const proto = Element.prototype as unknown as Record<string, unknown>;
  proto.scrollIntoView ??= () => {};
  proto.hasPointerCapture ??= () => false;
  proto.setPointerCapture ??= () => {};
  proto.releasePointerCapture ??= () => {};
});

afterEach(cleanup);

const NAO_LIDAS = ["não lida", "não lidas"] as const;
const SEM_AVISO: RailAlert = { count: 0, pulse: false, noun: NAO_LIDAS };

const FULL = buildRailStructure(resolveSidebarItems(null), RAIL_EXTRAS as readonly RailLink[]);

function setup(
  mode: NavRailMode,
  { pathname = "/pipeline", structure = FULL, alertOf = () => SEM_AVISO }: {
    pathname?: string;
    structure?: typeof FULL;
    alertOf?: (l: RailLink) => RailAlert;
  } = {},
) {
  return render(
    <TooltipProvider>
      <button type="button">fora</button>
      <NavRailD4List structure={structure} mode={mode} pathname={pathname} alertOf={alertOf} />
    </TooltipProvider>,
  );
}

const railLinks = () => screen.getAllByRole("link").map((a) => a.getAttribute("href"));
const mais = () => screen.getByRole("button", { name: /^Mais/ });

describe("NavRailD4List", () => {
  it("sete destinos na ordem do protótipo e o botão Mais", () => {
    setup("hybrid");
    expect(railLinks()).toEqual(["/dashboard", "/pipeline", "/inbox", "/contacts", "/activities", "/bwipo-chat", "/automations"]);
    expect(mais().getAttribute("aria-haspopup")).toBe("dialog");
    expect(mais().getAttribute("aria-expanded")).toBe("false");
  });

  it("o modo escolhe o desenho do item", () => {
    const { unmount } = setup("compact");
    expect(screen.getAllByRole("link")[0].getAttribute("data-layout")).toBe("icon");
    unmount();
    setup("expanded");
    expect(mais().getAttribute("data-layout")).toBe("row");
  });

  it("Mais abre os demais em blocos, com Configurações no fim; Esc fecha e devolve o foco", async () => {
    setup("hybrid");
    mais().focus();
    fireEvent.click(mais());
    const dlg = await screen.findByRole("dialog", { name: "Mais" });
    const tiles = within(dlg).getAllByRole("link").map((a) => a.textContent);
    expect(tiles[0]).toBe("Empresas");
    expect(tiles).toContain("Campanhas");
    expect(tiles.at(-1)).toBe("Configurações");
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(mais());
  });

  it("clique fora fecha; escolher um bloco também", async () => {
    setup("hybrid");
    fireEvent.click(mais());
    await screen.findByRole("dialog");
    fireEvent.pointerDown(screen.getByText("fora"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(mais());
    fireEvent.click(within(await screen.findByRole("dialog")).getByText("Logs"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("rota fora dos sete acende o Mais e o bloco certo", async () => {
    setup("hybrid", { pathname: "/companies/123" });
    expect(mais().hasAttribute("data-active")).toBe(true);
    expect(screen.getAllByRole("link").some((a) => a.hasAttribute("data-active"))).toBe(false);
    fireEvent.click(mais());
    const dlg = await screen.findByRole("dialog");
    expect(within(dlg).getByText("Empresas").closest("a")?.getAttribute("aria-current")).toBe("page");
  });

  it("contador do item: número na pílula e texto para leitor de tela", () => {
    setup("hybrid", { alertOf: (l) => (l.key === "inbox" ? { count: 120, pulse: false, noun: NAO_LIDAS } : SEM_AVISO) });
    const inbox = screen.getByRole("link", { name: /Inbox/ });
    expect(inbox.textContent).toContain("99+");
    expect(inbox.textContent).toContain("120 não lidas");
  });

  it("pendência num bloco do Mais aparece só no bloco (sem ponto no botão)", async () => {
    setup("hybrid", { alertOf: (l) => (l.key === "email" ? { count: 1, pulse: false, noun: NAO_LIDAS } : SEM_AVISO) });
    expect(mais().textContent).toBe("Mais");
    expect(mais().querySelector(".d4-rail-dot")).toBeNull();
    fireEvent.click(mais());
    const dlg = await screen.findByRole("dialog");
    expect(within(dlg).getByLabelText("1 pendentes")).toBeTruthy();
  });
});
