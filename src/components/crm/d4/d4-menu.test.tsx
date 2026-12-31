/** @vitest-environment jsdom */
/** D4Menu e D4ContextMenu: papéis ARIA, teclado, foco de volta e fechar fora. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { IconPencil, IconTrash } from "@tabler/icons-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ModalPortalContext } from "@/components/ui/modal-portal-context";

import { D4ContextMenu, D4Menu, type D4MenuItem } from "./d4-menu";

const a = vi.fn();
const b = vi.fn();
const c = vi.fn();

function items(): D4MenuItem[] {
  return [
    { label: "Renomear", icon: IconPencil, onSelect: a },
    { label: "Continuar se responder", icon: IconPencil, onSelect: b, checked: true },
    { label: "Excluir", icon: IconTrash, onSelect: c, separated: true },
  ];
}

function MenuHarness() {
  return <D4Menu label="Mais ações" menuLabel="Ações" items={items()} />;
}

function ContextHarness({ onClose }: { onClose: (refocus: boolean) => void }) {
  return <D4ContextMenu x={120} y={80} label="Ações do ponto" items={items()} onClose={onClose} />;
}

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 5)); });
const press = (el: Element, key: string) => fireEvent.keyDown(el, { key });

beforeEach(() => {
  // jsdom não tem layout: a largura visível vem daqui.
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1024 });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  a.mockReset();
  b.mockReset();
  c.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function open() {
  render(<MenuHarness />);
  const trigger = screen.getByRole("button", { name: "Mais ações" });
  fireEvent.click(trigger);
  return trigger;
}

describe("D4Menu", () => {
  it("item com checked vira menuitemcheckbox com aria-checked e ✓; os outros seguem menuitem", () => {
    open();
    const menu = screen.getByRole("menu", { name: "Ações" });
    const box = screen.getByRole("menuitemcheckbox", { name: "Continuar se responder" });
    expect(box.getAttribute("aria-checked")).toBe("true");
    expect(box.querySelector(".d4-menu-ck")).not.toBeNull();
    expect(screen.getAllByRole("menuitem").map((el) => el.textContent)).toEqual(["Renomear", "Excluir"]);
    expect(screen.getByRole("menuitem", { name: "Renomear" }).hasAttribute("aria-checked")).toBe(false);
    expect(menu.querySelector("[role=separator]")).not.toBeNull();
  });

  it("checked falso anuncia aria-checked=false e não mostra ✓", () => {
    render(<D4Menu label="Opções" menuLabel="Op" items={[{ label: "Ligar", icon: IconPencil, onSelect: a, checked: false }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Opções" }));
    const box = screen.getByRole("menuitemcheckbox", { name: "Ligar" });
    expect(box.getAttribute("aria-checked")).toBe("false");
    expect(box.querySelector(".d4-menu-ck")).toBeNull();
  });

  it("abre com o foco no primeiro item; setas, Home e End circulam", () => {
    open();
    const menu = screen.getByRole("menu");
    const [first, second, third] = Array.from(menu.querySelectorAll("button"));
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(second);
    fireEvent.keyDown(menu, { key: "End" });
    expect(document.activeElement).toBe(third);
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    expect(document.activeElement).toBe(third);
    fireEvent.keyDown(menu, { key: "Home" });
    expect(document.activeElement).toBe(first);
  });

  it("Esc fecha e devolve o foco ao botão", () => {
    const trigger = open();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("clicar num item seleciona e fecha", () => {
    const trigger = open();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Continuar se responder" }));
    expect(b).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("clique fora fecha sem tirar o foco de onde o usuário clicou", async () => {
    open();
    fireEvent.pointerDown(document.body);
    await settle();
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("D4ContextMenu", () => {
  it("abre no ponto dado", () => {
    render(<ContextHarness onClose={vi.fn()} />);
    const menu = screen.getByRole("menu", { name: "Ações do ponto" });
    expect(menu.style.top).toBe("80px");
    expect(menu.style.left).toBe("120px");
    expect(menu.style.position).toBe("fixed");
  });

  it("na escala do celular, a posição volta em px de layout (o zoom é do próprio menu)", () => {
    document.documentElement.style.setProperty("--d-scale", "0.8");
    render(<ContextHarness onClose={vi.fn()} />);
    const menu = screen.getByRole("menu", { name: "Ações do ponto" });
    document.documentElement.style.removeProperty("--d-scale");
    expect(menu.style.top).toBe("100px");
    expect(menu.style.left).toBe("150px");
  });

  it("Esc chama onClose(true)", () => {
    const onClose = vi.fn();
    render(<ContextHarness onClose={onClose} />);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledWith(true);
  });

  it("clique fora chama onClose(false)", async () => {
    const onClose = vi.fn();
    render(<ContextHarness onClose={onClose} />);
    fireEvent.pointerDown(document.body);
    await settle();
    expect(onClose).toHaveBeenCalledWith(false);
  });

  it("clique dentro do menu não fecha", async () => {
    const onClose = vi.fn();
    render(<ContextHarness onClose={onClose} />);
    fireEvent.pointerDown(screen.getByRole("menuitem", { name: "Renomear" }));
    await settle();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("D4Menu: itens novos", () => {
  const rich = (): D4MenuItem[] => [
    { label: "Ordenar por nome", icon: IconPencil, onSelect: a, checked: true, radio: true, group: "Ordem" },
    { label: "Ordenar por data", icon: IconPencil, onSelect: b, checked: false, radio: true, group: "Ordem" },
    { label: "Copiar", icon: IconPencil, onSelect: a, description: "Cola em outro funil", shortcut: "⌘C" },
    { label: "Excluir", icon: IconTrash, onSelect: c, tone: "danger" },
    { label: "Renomear", icon: IconPencil, onSelect: b },
  ];
  const openRich = (list = rich()) => {
    render(<D4Menu label="Mais" menuLabel="Ações" items={list} />);
    const trigger = screen.getByRole("button", { name: "Mais" });
    fireEvent.click(trigger);
    return trigger;
  };

  it("menuitemradio, rótulo de grupo, descrição e atalho", () => {
    openRich();
    const group = screen.getByRole("group", { name: "Ordem" });
    expect(within(group).getAllByRole("menuitemradio").map((el) => el.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    const copy = screen.getByRole("menuitem", { name: "Copiar" });
    expect(copy.getAttribute("aria-describedby")).toBeTruthy();
    expect(document.getElementById(copy.getAttribute("aria-describedby")!)?.textContent).toBe("Cola em outro funil");
    expect(copy.getAttribute("aria-keyshortcuts")).toBe("⌘C");
    expect(copy.querySelector("kbd")?.textContent).toBe("⌘C");
  });

  it("item sem dado: selo ao lado do nome, desligado, com o motivo na dica", () => {
    openRich([{ label: "Copiar link", icon: IconPencil, pending: "Dado pendente: ainda sem endereço", disabled: true }]);
    const item = screen.getByRole("menuitem", { name: "Copiar link" });
    expect(item.hasAttribute("disabled")).toBe(true);
    expect(item.title).toBe("Dado pendente: ainda sem endereço");
    expect(within(item).getByText("Dado pendente").className).toContain("d4-badge");
  });

  it("item de perigo vai para o fim, depois de um separador", () => {
    openRich();
    const menu = screen.getByRole("menu");
    const labels = Array.from(menu.querySelectorAll("[role^=menuitem]")).map((el) => el.textContent?.replace(/⌘C|Cola em outro funil/g, ""));
    expect(labels[labels.length - 1]).toBe("Excluir");
    const last = screen.getByRole("menuitem", { name: "Excluir" });
    expect(last.previousElementSibling?.getAttribute("role")).toBe("separator");
    expect(last.getAttribute("data-tone")).toBe("danger");
  });

  it("carregando: avisa o leitor, ignora o clique e mantém o menu aberto", () => {
    openRich([{ label: "Exportar", icon: IconPencil, onSelect: a, loading: true }, { label: "Outro", icon: IconPencil, onSelect: b }]);
    const item = screen.getByRole("menuitem", { name: "Exportar" });
    expect(item.getAttribute("aria-busy")).toBe("true");
    expect(item.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(item);
    expect(a).not.toHaveBeenCalled();
    expect(screen.getByRole("menu")).toBeTruthy();
  });

  it("digitar a letra vai ao item; Tab fecha e deixa o foco no gatilho", () => {
    const trigger = openRich();
    const menu = screen.getByRole("menu");
    press(menu, "r");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Renomear" }));
    press(menu, "e");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Renomear" }));
    press(menu, "Tab");
    expect(document.activeElement).toBe(trigger);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("o menu mora numa região nomeada (axe `region`)", () => {
    openRich();
    const region = screen.getByRole("region", { name: "Ações" });
    expect(region.contains(screen.getByRole("menu"))).toBe(true);
  });

  it("sem checked não vira caixa: menuitem comum", () => {
    openRich([{ label: "Um", icon: IconPencil, onSelect: a }]);
    expect(screen.getByRole("menuitem", { name: "Um" }).hasAttribute("aria-checked")).toBe(false);
  });
});

describe("D4Menu: submenu", () => {
  const withSub = (): D4MenuItem[] => [
    { label: "Mover para", icon: IconPencil, children: [
      { label: "Funil A", icon: IconPencil, onSelect: a },
      { label: "Funil B", icon: IconPencil, onSelect: b },
    ] },
    { label: "Excluir", icon: IconTrash, onSelect: c, tone: "danger" },
  ];

  it("seta direita abre, esquerda volta ao item; Esc fecha só o submenu", () => {
    render(<D4Menu label="Mais" menuLabel="Ações" items={withSub()} />);
    fireEvent.click(screen.getByRole("button", { name: "Mais" }));
    const parent = screen.getByRole("menuitem", { name: "Mover para" });
    expect(parent.getAttribute("aria-haspopup")).toBe("menu");
    expect(parent.getAttribute("aria-expanded")).toBe("false");
    press(parent, "ArrowRight");
    expect(screen.getAllByRole("menu")).toHaveLength(2);
    expect(parent.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Funil A" }));
    press(document.activeElement!, "ArrowLeft");
    expect(screen.getAllByRole("menu")).toHaveLength(1);
    press(parent, "ArrowRight");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.getAllByRole("menu")).toHaveLength(1);
  });

  it("escolher no submenu fecha tudo, devolve o foco e executa", () => {
    render(<D4Menu label="Mais" menuLabel="Ações" items={withSub()} />);
    const trigger = screen.getByRole("button", { name: "Mais" });
    fireEvent.click(trigger);
    press(screen.getByRole("menuitem", { name: "Mover para" }), "ArrowRight");
    fireEvent.click(screen.getByRole("menuitem", { name: "Funil B" }));
    expect(b).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("clicar dentro do submenu não fecha o menu principal", async () => {
    render(<D4Menu label="Mais" menuLabel="Ações" items={withSub()} />);
    fireEvent.click(screen.getByRole("button", { name: "Mais" }));
    press(screen.getByRole("menuitem", { name: "Mover para" }), "ArrowRight");
    fireEvent.pointerDown(screen.getByRole("menuitem", { name: "Funil A" }));
    await settle();
    expect(screen.getAllByRole("menu")).toHaveLength(2);
  });

  it("no celular o submenu é uma 2ª página da folha, com Voltar", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("760"), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    render(<D4Menu label="Mais" menuLabel="Ações" items={withSub()} />);
    fireEvent.click(screen.getByRole("button", { name: "Mais" }));
    expect(document.querySelector(".d4-menu-layer")?.hasAttribute("data-sheet")).toBe(true);
    fireEvent.click(screen.getByRole("menuitem", { name: "Mover para" }));
    expect(screen.getAllByRole("menu")).toHaveLength(1);
    expect(screen.getByRole("menuitem", { name: "Funil A" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Excluir" })).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Mover para" })); // o botão Voltar leva o nome do item
    expect(screen.getByRole("menuitem", { name: "Excluir" })).toBeTruthy();
  });
});

describe("D4Menu: dentro de janela e abrindo janela", () => {
  it("portal dentro do container da janela aberta", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    render(
      <ModalPortalContext.Provider value={host}>
        <D4Menu label="Mais" menuLabel="Ações" items={items()} />
      </ModalPortalContext.Provider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mais" }));
    expect(host.contains(screen.getByRole("menu"))).toBe(true);
    host.remove();
  });

  it("escolher um item que abre janela: o foco já está no gatilho quando a janela abre", () => {
    let focusedAtSelect: Element | null = null;
    const list: D4MenuItem[] = [{ label: "Abrir janela", icon: IconPencil, onSelect: () => { focusedAtSelect = document.activeElement; } }];
    render(<D4Menu label="Mais" menuLabel="Ações" items={list} />);
    const trigger = screen.getByRole("button", { name: "Mais" });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: "Abrir janela" }));
    expect(focusedAtSelect).toBe(trigger);
  });
});

describe("dica do ⋯", () => {
  afterEach(() => document.documentElement.classList.remove("ui-d4"));

  it("com `tip` mostra o nome do botão; sem ele (linha de lista) não há dica", async () => {
    document.documentElement.classList.add("ui-d4");
    render(
      <>
        <D4Menu tip label="Mais ações de tags" menuLabel="Ações" items={items()} />
        <D4Menu label="Mais ações de VIP" menuLabel="Ações" items={items()} />
      </>,
    );
    fireEvent.pointerMove(screen.getByRole("button", { name: "Mais ações de VIP" }), { pointerType: "mouse" });
    await settle();
    expect(screen.queryByRole("tooltip")).toBeNull();
    const button = screen.getByRole("button", { name: "Mais ações de tags" });
    fireEvent.pointerMove(button, { pointerType: "mouse" });
    await settle();
    expect(screen.getByRole("tooltip").textContent).toContain("Mais ações de tags");
    // Abrir e fechar no toque: o foco volta ao botão e a dica não fica presa.
    fireEvent.pointerDown(button, { pointerType: "touch" });
    fireEvent.click(button);
    await settle();
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.pointerDown(document.body, { pointerType: "touch" });
    act(() => button.focus());
    await settle();
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
