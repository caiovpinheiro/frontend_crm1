/** @vitest-environment jsdom */
/** Trava o HTML e o comportamento do DropdownGlass na interface clássica (sem a classe `ui-d4`). */
import * as React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DropdownGlass, type DropdownOption } from "./dropdown-glass";

const options: DropdownOption[] = [
  { value: "a", label: "Ana", icon: <i />, trailing: <b>3</b> },
  { value: "b", label: "Bruno", description: "Vendas" },
  { value: "c", label: "Excluir", danger: true },
  { value: "d", label: "Desligada", disabled: true },
];

/** Ids do React e do Radix mudam a cada execução. */
const html = (el: Element | null) =>
  (el?.outerHTML ?? "").replace(/="radix-[^"]*"/g, '="radix-ID"').replace(/style="[^"]*"/g, 'style=""');

function open(el: HTMLElement) {
  el.focus();
  fireEvent.keyDown(el, { key: "Enter" });
}

beforeEach(() => {
  document.documentElement.classList.remove("ui-d4");
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("DropdownGlass na interface clássica", () => {
  it("gatilho padrão: vazio e escolhido", () => {
    const { container, rerender } = render(<DropdownGlass options={options} placeholder="Escolha" triggerClassName="h-7" />);
    expect(html(container.firstElementChild)).toMatchInlineSnapshot(`"<button type="button" data-dropdown-trigger="" class="group inline-flex w-full items-center gap-2 rounded-lg px-3 border border-[var(--glass-border)] bg-[var(--glass-bg-modal,#fff)] shadow-none font-display text-[12.5px] font-semibold transition-colors text-[var(--text-muted)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]/40 data-[state=open]:bg-[var(--color-primary-soft)] data-[state=open]:text-[var(--brand-primary)] data-[state=open]:ring-2 data-[state=open]:ring-[var(--brand-primary)]/40 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 h-7" id="radix-ID" aria-haspopup="menu" aria-expanded="false" data-state="closed"><span class="min-w-0 flex-1 text-left truncate"><span>Escolha</span></span><svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="tabler-icon tabler-icon-chevron-down ml-auto shrink-0 text-current opacity-60 transition-transform duration-200 group-data-[state=open]:rotate-180"><path d="M6 9l6 6l6 -6"></path></svg></button>"`);
    rerender(<DropdownGlass options={options} value="a" wrapLabels disabled />);
    expect(html(container.firstElementChild)).toMatchInlineSnapshot(`"<button type="button" data-dropdown-trigger="" class="group inline-flex h-9 w-full items-center gap-2 rounded-lg px-3 border border-[var(--glass-border)] bg-[var(--glass-bg-modal,#fff)] shadow-none font-display text-[12.5px] font-semibold transition-colors hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]/40 data-[state=open]:bg-[var(--color-primary-soft)] data-[state=open]:text-[var(--brand-primary)] data-[state=open]:ring-2 data-[state=open]:ring-[var(--brand-primary)]/40 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 text-[var(--text-primary)]" id="radix-ID" aria-haspopup="menu" aria-expanded="false" data-state="closed" data-disabled="" disabled=""><span class="shrink-0"><i></i></span><span class="min-w-0 flex-1 text-left whitespace-normal"><span class="block leading-tight">Ana</span></span><svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="tabler-icon tabler-icon-chevron-down ml-auto shrink-0 text-current opacity-60 transition-transform duration-200 group-data-[state=open]:rotate-180"><path d="M6 9l6 6l6 -6"></path></svg></button>"`);
  });

  it("lista aberta: rótulo, busca e itens", () => {
    render(<DropdownGlass options={options} value="b" menuLabel="Pessoas" searchable className="min-w-[220px]" itemClassName="py-1" />);
    open(screen.getByRole("button"));
    expect(html(screen.getByRole("menu"))).toMatchInlineSnapshot(`"<div data-side="bottom" data-align="start" role="menu" aria-orientation="vertical" data-state="open" data-radix-menu-content="" dir="ltr" id="radix-ID" aria-labelledby="radix-ID" class="z-50 overflow-hidden rounded-xl border border-[var(--glass-border)] p-1.5 bg-[var(--dropdown-solid-bg,var(--glass-bg-modal,#fff))] shadow-[0_8px_28px_rgba(15,23,42,0.13)] max-h-[min(320px,var(--radix-dropdown-menu-content-available-height))] overflow-y-auto w-[var(--radix-dropdown-menu-trigger-width)] max-w-[min(100vw-1.5rem,var(--radix-dropdown-menu-trigger-width))] origin-(--radix-dropdown-menu-content-transform-origin) animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-1 data-[side=top]:slide-in-from-bottom-1 min-w-[220px]" style="" tabindex="-1" data-orientation="vertical"><div class="px-2.5 py-1.5 font-display text-[11px] font-bold text-[var(--text-muted)]">Pessoas</div><div class="sticky top-0 z-10 bg-[var(--dropdown-solid-bg,var(--glass-bg-modal,#fff))] p-1 pb-1.5"><input placeholder="Buscar…" class="h-9 w-full rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg-modal,#fff)] px-3 font-body text-[13px] text-[var(--text-primary)] shadow-none outline-none transition-colors placeholder:text-[var(--text-muted)] hover:bg-[var(--color-primary-soft)] focus:border-[var(--brand-primary)]/40 focus:ring-2 focus:ring-[var(--brand-primary)]/20 nodrag nopan" value=""></div><div role="menuitem" class="flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 font-display text-[13px] font-semibold outline-none transition-colors text-[var(--text-secondary)] data-[highlighted]:bg-[var(--color-primary-soft)] data-[highlighted]:text-[var(--brand-primary)] data-[disabled]:pointer-events-none data-[disabled]:opacity-40 py-1" tabindex="-1" data-orientation="vertical" data-radix-collection-item=""><span class="flex h-4 w-4 shrink-0 items-center justify-center"><i></i></span><span class="flex min-w-0 flex-1 flex-col"><span class="max-w-full block min-w-0"><span data-legend-measure="true" class="block truncate">Ana</span></span></span><b>3</b></div><div role="menuitem" class="flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 font-display text-[13px] font-semibold outline-none transition-colors data-[highlighted]:bg-[var(--color-primary-soft)] data-[highlighted]:text-[var(--brand-primary)] data-[disabled]:pointer-events-none data-[disabled]:opacity-40 bg-[var(--color-primary-soft)] text-[var(--brand-primary)] py-1" tabindex="-1" data-orientation="vertical" data-radix-collection-item=""><span class="flex min-w-0 flex-1 flex-col"><span class="max-w-full block min-w-0"><span data-legend-measure="true" class="block truncate">Bruno</span></span><span class="max-w-full mt-0.5 block min-w-0"><span data-legend-measure="true" class="block font-body text-[11px] font-normal text-[var(--text-muted)] truncate">Vendas</span></span></span><svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="tabler-icon tabler-icon-check shrink-0 text-[var(--brand-primary)]"><path d="M5 12l5 5l10 -10"></path></svg></div><div role="menuitem" class="flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 font-display text-[13px] font-semibold outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-40 text-[var(--color-danger)] data-[highlighted]:bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)] data-[highlighted]:text-[var(--color-danger)] py-1" tabindex="-1" data-orientation="vertical" data-radix-collection-item=""><span class="flex min-w-0 flex-1 flex-col"><span class="max-w-full block min-w-0"><span data-legend-measure="true" class="block truncate">Excluir</span></span></span></div><div role="menuitem" aria-disabled="true" data-disabled="" class="flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 font-display text-[13px] font-semibold outline-none transition-colors text-[var(--text-secondary)] data-[highlighted]:bg-[var(--color-primary-soft)] data-[highlighted]:text-[var(--brand-primary)] data-[disabled]:pointer-events-none data-[disabled]:opacity-40 py-1" tabindex="-1" data-orientation="vertical" data-radix-collection-item=""><span class="flex min-w-0 flex-1 flex-col"><span class="max-w-full block min-w-0"><span data-legend-measure="true" class="block truncate">Desligada</span></span></span></div></div>"`);
  });

  it("busca filtra por texto, descrição e valor; sem nada mostra o aviso", () => {
    render(<DropdownGlass options={options} searchable />);
    open(screen.getByRole("button"));
    fireEvent.change(screen.getByPlaceholderText("Buscar…"), { target: { value: "vend" } });
    expect(screen.getAllByRole("menuitem")).toHaveLength(1);
    fireEvent.change(screen.getByPlaceholderText("Buscar…"), { target: { value: "zzz" } });
    expect(screen.getByText("Nenhum resultado")).toBeTruthy();
  });

  it("escolher o mesmo valor dispara de novo e fecha", async () => {
    const onValueChange = vi.fn();
    render(<DropdownGlass options={options} value="b" onValueChange={onValueChange} />);
    open(screen.getByRole("button"));
    await act(async () => void fireEvent.click(screen.getByRole("menuitem", { name: /Bruno/ })));
    expect(onValueChange.mock.calls).toEqual([["b"]]);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("gatilho próprio continua sendo o mesmo botão", () => {
    const ref = React.createRef<HTMLButtonElement>();
    render(<DropdownGlass options={options} trigger={<button ref={ref} type="button" className="meu">Abrir</button>} />);
    expect(html(screen.getByRole("button"))).toMatchInlineSnapshot(`"<button type="button" class="meu" id="radix-ID" aria-haspopup="menu" aria-expanded="false" data-state="closed">Abrir</button>"`);
    expect(ref.current).toBe(screen.getByRole("button"));
  });
});
