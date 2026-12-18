/** @vitest-environment jsdom */
/**
 * Item da barra lateral recolhida na nova interface (D4): rótulo sob o
 * ícone, contador na pílula (99+) e nome acessível com as não lidas.
 */
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ children, href, prefetch: _p, ...rest }: { children?: ReactNode; href: string; prefetch?: boolean }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { NavRailD4Item } from "../nav-rail-d4-item";

const Icon = () => <svg data-testid="ic" />;

afterEach(cleanup);

describe("NavRailD4Item", () => {
  it("mostra o rótulo e marca a página atual", () => {
    render(<NavRailD4Item href="/activities" title="Tarefas" icon={Icon} active count={0} pulse={false} />);
    const link = screen.getByRole("link", { name: "Tarefas" });
    expect(link.getAttribute("href")).toBe("/activities");
    expect(link.getAttribute("aria-current")).toBe("page");
    expect(link.querySelector(".d4-rail-label")?.textContent).toBe("Tarefas");
    expect(link.querySelector(".d4-count")).toBeNull();
  });

  it("contador na pílula e não lidas no nome acessível", () => {
    render(<NavRailD4Item href="/bwipo-chat" title="Bwipo Chat" icon={Icon} active={false} count={3} pulse={false} />);
    const link = screen.getByRole("link", { name: "Bwipo Chat, 3 não lidas" });
    expect(link.getAttribute("aria-current")).toBeNull();
    expect(link.querySelector(".d4-rail-pill > .d4-count")?.textContent).toBe("3");
    cleanup();
    render(<NavRailD4Item href="/email" title="E-mail" icon={Icon} active={false} count={1} pulse={false} />);
    expect(screen.getByRole("link", { name: "E-mail, 1 não lida" })).toBeTruthy();
  });

  it("tarefas: o nome acessível diz atrasadas, não \"não lidas\"", () => {
    const noun = ["atrasada", "atrasadas"] as const;
    render(<NavRailD4Item href="/activities" title="Tarefas" icon={Icon} active={false} count={2} countNoun={noun} pulse={false} />);
    expect(screen.getByRole("link", { name: "Tarefas, 2 atrasadas" })).toBeTruthy();
    cleanup();
    render(<NavRailD4Item href="/activities" title="Tarefas" icon={Icon} active={false} count={1} countNoun={noun} pulse={false} />);
    expect(screen.getByRole("link", { name: "Tarefas, 1 atrasada" })).toBeTruthy();
  });

  it("acima de 99 mostra 99+; sem contagem, só o ponto do aviso", () => {
    render(<NavRailD4Item href="/email" title="E-mail" icon={Icon} active={false} count={150} pulse />);
    expect(screen.getByRole("link").querySelector(".d4-count")?.textContent).toBe("99+");
    cleanup();
    render(<NavRailD4Item href="/email" title="E-mail" icon={Icon} active={false} count={0} pulse />);
    const link = screen.getByRole("link", { name: "E-mail" });
    expect(link.querySelector(".d4-rail-dot")).toBeTruthy();
    expect(link.querySelector(".d4-count")).toBeNull();
  });
});
