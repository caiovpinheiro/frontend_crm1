/** @vitest-environment jsdom */
/**
 * Item da barra lateral na nova interface (D4): rótulo, contador na pílula
 * (99+), nome acessível com o que é contado e o layout (rótulo, ícone, linha).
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

import { TooltipProvider } from "@/components/ui/tooltip";
import { NavRailD4Item, type RailAlert } from "../nav-rail-d4-item";

const Icon = () => <svg data-testid="ic" />;
const NAO_LIDAS = ["não lida", "não lidas"] as const;
const SEM_AVISO: RailAlert = { count: 0, pulse: false, noun: NAO_LIDAS };
const aviso = (count: number, pulse = false, noun: RailAlert["noun"] = NAO_LIDAS): RailAlert => ({ count, pulse, noun });

afterEach(cleanup);

describe("NavRailD4Item", () => {
  it("mostra o rótulo e marca a página atual", () => {
    render(<NavRailD4Item href="/activities" title="Tarefas" icon={Icon} active alert={SEM_AVISO} />);
    const link = screen.getByRole("link", { name: "Tarefas" });
    expect(link.getAttribute("href")).toBe("/activities");
    expect(link.getAttribute("aria-current")).toBe("page");
    expect(link.getAttribute("data-layout")).toBe("label");
    expect(link.querySelector(".d4-rail-label")?.textContent).toBe("Tarefas");
    expect(link.querySelector(".d4-rail-ic > .d4-count")).toBeNull();
  });

  it("contador no ícone e não lidas no nome acessível", () => {
    render(<NavRailD4Item href="/bwipo-chat" title="Bwipo Chat" icon={Icon} active={false} alert={aviso(3)} />);
    const link = screen.getByRole("link", { name: "Bwipo Chat, 3 não lidas" });
    expect(link.getAttribute("aria-current")).toBeNull();
    expect(link.querySelector(".d4-rail-ic > .d4-count")?.textContent).toBe("3");
    cleanup();
    render(<NavRailD4Item href="/email" title="E-mail" icon={Icon} active={false} alert={aviso(1)} />);
    expect(screen.getByRole("link", { name: "E-mail, 1 não lida" })).toBeTruthy();
  });

  it("tarefas: o nome acessível diz atrasadas, não \"não lidas\"", () => {
    const noun = ["atrasada", "atrasadas"] as const;
    render(<NavRailD4Item href="/activities" title="Tarefas" icon={Icon} active={false} alert={aviso(2, false, noun)} />);
    expect(screen.getByRole("link", { name: "Tarefas, 2 atrasadas" })).toBeTruthy();
    cleanup();
    render(<NavRailD4Item href="/activities" title="Tarefas" icon={Icon} active={false} alert={aviso(1, false, noun)} />);
    expect(screen.getByRole("link", { name: "Tarefas, 1 atrasada" })).toBeTruthy();
  });

  it("acima de 99 mostra 99+; sem contagem, só o ponto do aviso", () => {
    render(<NavRailD4Item href="/email" title="E-mail" icon={Icon} active={false} alert={aviso(150, true)} />);
    expect(screen.getByRole("link").querySelector(".d4-count")?.textContent).toBe("99+");
    cleanup();
    render(<NavRailD4Item href="/email" title="E-mail" icon={Icon} active={false} alert={aviso(0, true)} />);
    const link = screen.getByRole("link", { name: "E-mail" });
    expect(link.querySelector(".d4-rail-dot")).toBeTruthy();
    expect(link.querySelector(".d4-count")).toBeNull();
  });

  it("sem contagem nem aviso não desenha contador nem ponto", () => {
    render(<NavRailD4Item href="/email" title="E-mail" icon={Icon} active={false} alert={SEM_AVISO} />);
    const link = screen.getByRole("link", { name: "E-mail" });
    expect(link.querySelector(".d4-rail-dot")).toBeNull();
    expect(link.querySelector(".d4-count")).toBeNull();
  });

  it.each(["label", "icon", "row"] as const)("layout %s vai em data-layout e o nome acessível não muda", (layout) => {
    render(
      <TooltipProvider>
        <NavRailD4Item href="/activities" title="Tarefas" icon={Icon} active={false} alert={aviso(2, false, ["atrasada", "atrasadas"])} layout={layout} />
      </TooltipProvider>,
    );
    const link = screen.getByRole("link", { name: "Tarefas, 2 atrasadas" });
    expect(link.getAttribute("data-layout")).toBe(layout);
    expect(link.classList.contains("d4-rail-item")).toBe(true);
    expect(link.querySelector(".d4-rail-label")?.textContent).toContain("Tarefas");
  });
});
