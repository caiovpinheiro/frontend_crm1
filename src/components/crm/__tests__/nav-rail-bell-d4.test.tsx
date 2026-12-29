/** @vitest-environment jsdom */
/** Sino no rodapé da barra (D4): mesmo desenho dos outros botões, contador lido e painel por clique. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const updates = vi.hoisted(() => ({ newsUnread: true }));
vi.mock("@/components/layout/update-banner", () => ({
  openChangelog: vi.fn(),
  useAppUpdates: () => ({
    sessionStatus: "authenticated",
    needsHardReload: false,
    appVersion: "1.0.0",
    newReleases: [],
    currentReleases: [{ sections: { Novo: ["a", "b"] } }],
    newsUnread: updates.newsUnread,
    markSeen: vi.fn(),
  }),
}));

import { TooltipProvider } from "@/components/ui/tooltip";
import { NavRailBellD4 } from "../nav-rail-bell-d4";

beforeAll(() => {
  (globalThis as Record<string, unknown>).ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(() => {
  cleanup();
  updates.newsUnread = true;
});

const setup = (expanded: boolean) =>
  render(
    <TooltipProvider>
      <NavRailBellD4 expanded={expanded} />
    </TooltipProvider>,
  );

describe("NavRailBellD4", () => {
  it("abre o painel, diz quantas não lidas e volta a fechar com Esc", () => {
    setup(false);
    const sino = screen.getByRole("button", { name: "Notificações, 1 não lida" });
    expect(sino.getAttribute("data-layout")).toBe("icon");
    expect(sino.getAttribute("aria-haspopup")).toBe("dialog");
    expect(sino.getAttribute("aria-expanded")).toBe("false");
    sino.focus();
    fireEvent.click(sino);
    expect(sino.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("dialog", { name: "Notificações" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(sino);
  });

  it("expandida vira linha; sem não lidas, sem contador", () => {
    updates.newsUnread = false;
    setup(true);
    const sino = screen.getByRole("button", { name: "Notificações" });
    expect(sino.getAttribute("data-layout")).toBe("row");
    expect(sino.querySelector(".d4-count")).toBeNull();
  });
});
