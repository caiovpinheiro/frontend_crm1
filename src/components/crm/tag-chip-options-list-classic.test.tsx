/** @vitest-environment jsdom */
/** Trava o HTML e o comportamento da lista de tags na interface clássica (sem a classe `ui-d4`). */
import * as React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TagChipOptionsList } from "./tag-chip-options-list";

const tags = [
  { id: "1", name: "Quente", color: "#ef4444" },
  { id: "2", name: "Retorno" },
];

beforeEach(() => document.documentElement.classList.remove("ui-d4"));
afterEach(cleanup);

describe("TagChipOptionsList na interface clássica", () => {
  it("chips, marcação e clique", () => {
    const toggle = vi.fn();
    const { container } = render(
      <TagChipOptionsList tags={tags} selectedIds={["1"]} onToggle={toggle} pendingIds={["2"]} />,
    );
    expect(container.innerHTML).toMatchInlineSnapshot(`"<div class="max-h-56 overflow-y-auto"><div class="flex flex-wrap content-start gap-1.5 px-0.5 py-0.5"><button type="button" aria-pressed="true" class="inline-flex max-w-full min-w-0 items-center justify-center gap-1 border font-display font-semibold transition-all h-5 rounded-[6px] px-2 text-[11px] text-white shadow-sm cursor-pointer" style="background: rgb(239, 68, 68); border-color: rgb(239, 68, 68); box-shadow: 0 0 0 2px color-mix(in srgb, #ef4444 25%, transparent);"><svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="tabler-icon tabler-icon-check shrink-0" aria-hidden="false"><path d="M5 12l5 5l10 -10"></path></svg><span class="min-w-0 truncate text-center">Quente</span></button><button type="button" aria-pressed="false" class="inline-flex max-w-full min-w-0 items-center justify-center gap-1 border font-display font-semibold transition-all h-5 rounded-[6px] px-2 text-[11px] cursor-pointer pointer-events-none opacity-60" style="background: color-mix(in srgb, #6366f1 18%, var(--color-bg-card)); border-color: color-mix(in srgb, #6366f1 40%, var(--color-border)); color: color-mix(in srgb, #6366f1 45%, var(--color-card-foreground));"><svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="tabler-icon tabler-icon-check shrink-0 invisible" aria-hidden="true"><path d="M5 12l5 5l10 -10"></path></svg><span class="min-w-0 truncate text-center">Retorno</span></button></div></div>"`);
    fireEvent.click(screen.getByRole("button", { name: /Quente/ }));
    fireEvent.click(screen.getByRole("button", { name: /Retorno/ }));
    expect(toggle.mock.calls).toEqual([["1"]]);
  });

  it("carregando, vazio e criar", () => {
    const create = vi.fn();
    const { container, rerender } = render(<TagChipOptionsList tags={[]} selectedIds={[]} onToggle={vi.fn()} isLoading />);
    expect(container.innerHTML).toMatchInlineSnapshot(`"<p class="px-1 py-2 text-[12px] text-[var(--text-muted)]">Carregando…</p>"`);
    rerender(<TagChipOptionsList tags={[]} selectedIds={[]} onToggle={vi.fn()} />);
    expect(container.innerHTML).toMatchInlineSnapshot(`"<div class="max-h-56 overflow-y-auto"><p class="px-1 py-2 text-[12px] text-[var(--text-muted)]">Nenhuma tag.</p></div>"`);
    rerender(<TagChipOptionsList tags={[]} selectedIds={[]} onToggle={vi.fn()} createLabel="+ Criar “X”" onCreate={create} />);
    expect(container.innerHTML).toMatchInlineSnapshot(`"<div class="max-h-56 overflow-y-auto"><div class="flex flex-wrap content-start gap-1.5 px-0.5 py-0.5"><button type="button" class="inline-flex max-w-full items-center rounded-[6px] border border-dashed border-[var(--brand-primary)]/40 bg-[var(--color-enterprise-bg)] px-2 py-0.5 text-[11px] font-display font-semibold text-[var(--brand-primary)] transition-colors hover:bg-[var(--glass-bg-strong)] disabled:pointer-events-none disabled:opacity-50"><span class="truncate">+ Criar “X”</span></button></div></div>"`);
    fireEvent.click(screen.getByRole("button", { name: /Criar/ }));
    expect(create).toHaveBeenCalledTimes(1);
  });
});
