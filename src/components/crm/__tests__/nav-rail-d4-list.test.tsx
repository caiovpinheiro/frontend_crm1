/** @vitest-environment jsdom */
/**
 * Lista da barra lateral na nova interface (D4): modos híbrido, compacto e
 * expandido; grupo com submenu (teclado, Esc, contador, item ativo).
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

const groupButton = (name: RegExp | string) => screen.getByRole("button", { name });
const only = (ids: string[]) => ({
  primary: FULL.primary,
  groups: FULL.groups.filter((g) => ids.includes(g.id)),
});

describe("modo híbrido", () => {
  it("primários com rótulo à vista e grupos como botão com aria-expanded", () => {
    const { container } = setup("hybrid");
    const primarios = container.querySelectorAll('a[data-layout="label"]');
    expect([...primarios].map((a) => a.querySelector(".d4-rail-label")?.textContent)).toEqual([
      "Dashboard",
      "Pipeline",
      "Inbox",
      "Contatos",
      "Tarefas",
    ]);
    for (const nome of ["Automação", "Organização", "Aplicativos"]) {
      const b = groupButton(new RegExp(`^${nome}`));
      expect(b.getAttribute("aria-expanded")).toBe("false");
      expect(b.getAttribute("aria-haspopup")).toBe("menu");
    }
    // IA tem um só destino (Agentes de IA): vira link direto, sem botão.
    expect(screen.queryByRole("button", { name: /^Inteligência Artificial/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Agentes de IA" })).toBeTruthy();
    // Itens dos grupos ficam fechados, não há link deles à vista.
    expect(screen.queryByRole("link", { name: /Bwipo Keeps/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Logs/ })).toBeNull();
  });

  it("grupo com um só destino vira link direto, só ícone", () => {
    setup("hybrid", { structure: only(["ai"]) });
    const link = screen.getByRole("link", { name: "Agentes de IA" });
    expect(link.getAttribute("href")).toBe("/ai-agents-v2");
    expect(link.getAttribute("data-layout")).toBe("icon");
    expect(screen.queryByRole("button", { name: /Inteligência Artificial/ })).toBeNull();
  });

  it("sem grupos não desenha a segunda zona", () => {
    const { container } = setup("hybrid", { structure: { primary: FULL.primary, groups: [] } });
    expect(container.querySelectorAll(".d4-rail-zone")).toHaveLength(1);
  });
});

describe("modo compacto", () => {
  it("tudo só ícone; nome acessível continua sendo o rótulo", () => {
    const { container } = setup("compact");
    const links = container.querySelectorAll("a.d4-rail-item");
    expect(links).toHaveLength(6); // 5 primários + Agentes de IA (grupo de um destino)
    for (const a of links) expect(a.getAttribute("data-layout")).toBe("icon");
    expect(screen.getByRole("link", { name: "Tarefas" })).toBeTruthy();
    expect(groupButton(/^Aplicativos/).getAttribute("data-layout")).toBe("icon");
  });
});

describe("modo expandido", () => {
  it("todos os links visíveis, em linha, sem botões de grupo", () => {
    const { container } = setup("expanded");
    expect(screen.queryAllByRole("button")).toHaveLength(1); // só o botão "fora" do teste
    const todos = [...FULL.primary, ...FULL.groups.flatMap((g) => g.links)];
    const links = container.querySelectorAll("a.d4-rail-item");
    expect(links).toHaveLength(todos.length);
    for (const a of links) expect(a.getAttribute("data-layout")).toBe("row");
    for (const l of todos) expect(screen.getByRole("link", { name: l.title }).getAttribute("href")).toBe(l.href);
  });

  it("cada grupo vira uma região com o título", () => {
    setup("expanded");
    for (const nome of ["Automação", "Inteligência Artificial", "Organização", "Aplicativos"]) {
      expect(screen.getByRole("group", { name: nome })).toBeTruthy();
    }
    const apps = screen.getByRole("group", { name: "Aplicativos" });
    expect(within(apps).getAllByRole("link").map((a) => a.textContent)).toEqual([
      "Bwipo Chat",
      "E-mail",
      "Bwipo Keeps",
      "Ligações",
      "Grupos WhatsApp",
      "Integrações",
    ]);
  });

  it("grupo com um destino também aparece como link na linha", () => {
    setup("expanded", { structure: only(["ai"]) });
    expect(screen.getByRole("link", { name: "Agentes de IA" }).getAttribute("data-layout")).toBe("row");
  });
});

describe("página atual", () => {
  it("primário ativo recebe aria-current e só ele", () => {
    const { container } = setup("hybrid", { pathname: "/pipeline/flow" });
    expect(screen.getByRole("link", { name: "Pipeline" }).getAttribute("aria-current")).toBe("page");
    expect(container.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  it("item ativo dentro do grupo marca o grupo com data-active e o diz no nome", () => {
    setup("hybrid", { pathname: "/bwipo-keeps" });
    const apps = groupButton(/^Aplicativos/);
    expect(apps.hasAttribute("data-active")).toBe(true);
    expect(apps.textContent).toContain("contém a página atual");
    expect(groupButton(/^Automação/).hasAttribute("data-active")).toBe(false);
  });

  it("/campaigns acende o grupo Automação e, aberto, o link Campanhas", () => {
    setup("hybrid", { pathname: "/campaigns" });
    const g = groupButton(/^Automação/);
    expect(g.hasAttribute("data-active")).toBe(true);
    fireEvent.keyDown(g, { key: "Enter" });
    expect(screen.getByRole("menuitem", { name: /Campanhas/ }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("menuitem", { name: /Automações/ }).getAttribute("aria-current")).toBeNull();
  });

  it("Relatórios e Ligações acendem o grupo em que ficaram", () => {
    const { unmount } = setup("hybrid", { pathname: "/reports" });
    expect(groupButton(/^Organização/).hasAttribute("data-active")).toBe(true);
    unmount();
    setup("hybrid", { pathname: "/widgets/calls" });
    fireEvent.keyDown(groupButton(/^Aplicativos/), { key: "Enter" });
    expect(screen.getByRole("menuitem", { name: /Ligações/ }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("menuitem", { name: /Integrações/ }).getAttribute("aria-current")).toBeNull();
  });

  it("não há mais o painel \"Mais\" no computador", () => {
    for (const mode of ["hybrid", "compact", "expanded"] as const) {
      const { unmount } = setup(mode);
      expect(screen.queryByRole("button", { name: /^Mais/ })).toBeNull();
      unmount();
    }
  });

  it("nenhuma página ativa: nenhum grupo marcado", () => {
    setup("hybrid", { pathname: "/settings/profile" });
    for (const b of screen.getAllByRole("button", { name: /^(Automação|Aplicativos|Organização)/ })) {
      expect(b.hasAttribute("data-active")).toBe(false);
    }
  });
});

describe("contador do grupo", () => {
  const alertOf = (l: RailLink): RailAlert => {
    if (l.key === "email") return { count: 2, pulse: true, noun: NAO_LIDAS };
    if (l.key === "team-chat") return { count: 3, pulse: false, noun: NAO_LIDAS };
    if (l.key === "whatsapp-groups") return { count: 0, pulse: true, noun: NAO_LIDAS };
    return SEM_AVISO;
  };

  it("soma os filhos e o nome acessível diz quantas", () => {
    setup("hybrid", { alertOf });
    const apps = groupButton(/^Aplicativos/);
    expect(apps.querySelector(".d4-rail-ic > .d4-count")?.textContent).toBe("5");
    expect(apps.getAttribute("aria-label")).toBeNull();
    expect(apps.textContent).toContain("5 não lidas");
    // Grupo sem aviso não mostra contador.
    expect(groupButton(/^Organização/).querySelector(".d4-count")).toBeNull();
  });

  it("uma só não lida usa o singular", () => {
    setup("hybrid", { alertOf: (l) => (l.key === "email" ? { count: 1, pulse: false, noun: NAO_LIDAS } : SEM_AVISO) });
    expect(groupButton(/^Aplicativos/).textContent).toContain("1 não lida");
    expect(groupButton(/^Aplicativos/).textContent).not.toContain("1 não lidas");
  });

  it("acima de 99 mostra 99+", () => {
    setup("hybrid", { alertOf: (l) => (l.key === "email" ? { count: 120, pulse: false, noun: NAO_LIDAS } : SEM_AVISO) });
    expect(groupButton(/^Aplicativos/).querySelector(".d4-count")?.textContent).toBe("99+");
  });

  it("só o ponto quando há aviso sem contagem", () => {
    setup("hybrid", { alertOf: (l) => (l.key === "logs" ? { count: 0, pulse: true, noun: NAO_LIDAS } : SEM_AVISO) });
    const org = groupButton(/^Organização/);
    expect(org.querySelector(".d4-rail-dot")).toBeTruthy();
    expect(org.querySelector(".d4-count")).toBeNull();
  });

  it("usa o substantivo do filho que tem contagem (tarefas atrasadas)", () => {
    setup("hybrid", {
      alertOf: (l) => (l.key === "demands" ? { count: 2, pulse: false, noun: ["atrasada", "atrasadas"] } : SEM_AVISO),
    });
    expect(groupButton(/^Organização/).textContent).toContain("2 atrasadas");
  });

  it("no submenu cada filho mostra o seu contador", () => {
    setup("hybrid", { alertOf });
    fireEvent.keyDown(groupButton(/^Aplicativos/), { key: "Enter" });
    const email = screen.getByRole("menuitem", { name: /E-mail/ });
    expect(email.querySelector(".d4-count")?.textContent).toBe("2");
    expect(email.textContent).toContain("2 não lidas");
    expect(screen.getByRole("menuitem", { name: /Bwipo Keeps/ }).querySelector(".d4-count")).toBeNull();
  });
});

describe("abrir e fechar pelo teclado", () => {
  it("Enter abre o submenu com os links do grupo", () => {
    setup("hybrid");
    const g = groupButton(/^Aplicativos/);
    g.focus();
    fireEvent.keyDown(g, { key: "Enter" });
    expect(g.getAttribute("aria-expanded")).toBe("true");
    const itens = screen.getAllByRole("menuitem");
    expect(itens.map((i) => i.getAttribute("href"))).toEqual([
      "/bwipo-chat",
      "/email",
      "/bwipo-keeps",
      "/widgets/calls",
      "/grupos-whatsapp",
      "/widgets",
    ]);
    expect(screen.getByRole("menu")).toBeTruthy();
  });

  it("ArrowRight abre", () => {
    setup("hybrid");
    const g = groupButton(/^Organização/);
    g.focus();
    fireEvent.keyDown(g, { key: "ArrowRight" });
    expect(g.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getAllByRole("menuitem").map((i) => i.getAttribute("href"))).toEqual(["/companies", "/demands", "/reports", "/logs"]);
  });

  it("Espaço e ArrowDown também abrem", () => {
    setup("hybrid");
    const g = groupButton(/^Automação/);
    fireEvent.keyDown(g, { key: " " });
    expect(g.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(g.getAttribute("aria-expanded")).toBe("false");
    fireEvent.keyDown(g, { key: "ArrowDown" });
    expect(g.getAttribute("aria-expanded")).toBe("true");
  });

  it("Esc fecha e devolve o foco ao botão do grupo", async () => {
    setup("hybrid");
    const g = groupButton(/^Aplicativos/);
    g.focus();
    fireEvent.keyDown(g, { key: "Enter" });
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(g.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("menu")).toBeNull();
    // O Radix devolve o foco num timer, não na mesma volta.
    await waitFor(() => expect(document.activeElement).toBe(g));
  });

  it("ArrowLeft fecha o submenu e devolve o foco", async () => {
    setup("hybrid");
    const g = groupButton(/^Aplicativos/);
    g.focus();
    fireEvent.keyDown(g, { key: "Enter" });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowLeft" });
    expect(g.getAttribute("aria-expanded")).toBe("false");
    await waitFor(() => expect(document.activeElement).toBe(g));
  });

  it("abrir um grupo não navega: nenhum link é ativado", () => {
    setup("hybrid");
    fireEvent.keyDown(groupButton(/^Aplicativos/), { key: "Enter" });
    expect(screen.getAllByRole("menuitem").every((i) => i.getAttribute("aria-current") === null)).toBe(true);
  });
});

describe("dica do grupo", () => {
  it("aparece no foco e não volta depois que o submenu fecha sem devolver o foco", async () => {
    setup("hybrid");
    const g = groupButton(/^Aplicativos/);
    fireEvent.focus(g);
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeNull());
    fireEvent.keyDown(g, { key: "ArrowRight" });
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.blur(g);
    const item = screen.getByRole("menuitem", { name: /^Bwipo Keeps/ });
    fireEvent.pointerDown(item);
    fireEvent.click(item);
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
