/** @vitest-environment jsdom */
/**
 * OmnisearchResultsPanel (omnisearch-results.tsx) — interface CLÁSSICA. Só posição e portal
 * (a posição vem pronta via `coords`; o cálculo vive em use-omnisearch-menu). Sem layout no jsdom.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));
vi.mock("@/components/inbox/chat-avatar", () => ({ ChatAvatar: () => <i data-avatar /> }));

import { OmnisearchResultsPanel } from "./omnisearch-results";

/** HTML serializado (uma tag por linha, atributos na ordem do DOM). */
function html(node: Node, d = 0): string {
  const pad = "  ".repeat(d);
  if (node.nodeType === 3) return node.textContent!.trim() ? pad + node.textContent!.trim() : "";
  if (node.nodeType !== 1) return "";
  const el = node as Element;
  const attrs = [...el.attributes].map((a) => ` ${a.name}="${a.value}"`).join("");
  const kids = [...el.childNodes].map((c) => html(c, d + 1)).filter(Boolean);
  const tag = el.tagName.toLowerCase();
  return kids.length ? `${pad}<${tag}${attrs}>\n${kids.join("\n")}\n${pad}</${tag}>` : `${pad}<${tag}${attrs}/>`;
}

beforeEach(() => { document.body.innerHTML = ""; });
afterEach(() => cleanup());

const panel = () => document.querySelector("[data-omnisearch-results]") as HTMLElement;
const props = (over: Partial<React.ComponentProps<typeof OmnisearchResultsPanel>> = {}) => ({
  coords: { top: 120, left: 40, width: 500 },
  loading: false,
  query: "ana",
  empty: false,
  total: 3,
  // fixture: o HTML esperado é o da main, sem aria-selected
  // eslint-disable-next-line jsx-a11y/role-has-required-aria-props
  children: <button role="option">hit</button>,
  ...over,
});

describe("OmnisearchResultsPanel (clássica) — portal e posição", () => {
  it("renderiza em portal no body (fora do container), position fixed com top/left/width das coords", () => {
    const { container } = render(<OmnisearchResultsPanel {...props()} />);
    expect(container.innerHTML).toBe("");
    expect(panel().parentElement).toBe(document.body);
    expect(panel().getAttribute("style")).toMatchInlineSnapshot(`"top: 120px; left: 40px; width: 500px;"`);
    expect(panel().className).toContain("fixed z-(--z-popover)");
  });

  it("largura mínima de 360 quando as coords trazem menos", () => {
    render(<OmnisearchResultsPanel {...props({ coords: { top: 1, left: 2, width: 200 } })} />);
    expect(panel().style.width).toBe("360px");
    expect(panel().style.top).toBe("1px");
    expect(panel().style.left).toBe("2px");
  });

  it("role=listbox, aria-label e marcador data-omnisearch-results (usados pelo clique-fora do hook)", () => {
    render(<OmnisearchResultsPanel {...props()} />);
    expect([panel().getAttribute("role"), panel().getAttribute("aria-label"), panel().hasAttribute("data-omnisearch-results")]).toEqual([
      "listbox",
      "Resultados da busca",
      true,
    ]);
  });

  it("com resultados: HTML completo (lista + rodapé 'Ver todos' sem botão)", () => {
    render(<OmnisearchResultsPanel {...props()} />);
    expect(html(panel())).toMatchInlineSnapshot(`
      "<div data-omnisearch-results="true" role="listbox" aria-label="Resultados da busca" class="fixed z-(--z-popover) flex max-h-[min(32rem,72vh)] flex-col overflow-hidden rounded-[18px] border border-black/[0.06] bg-white shadow-[0_16px_40px_rgba(15,23,42,0.14)]" style="top: 120px; left: 40px; width: 500px;">
        <div class="min-h-0 flex-1 overflow-y-auto px-1.5 py-1.5">
          <button role="option">
            hit
          </button>
        </div>
        <footer class="flex shrink-0 items-center justify-between gap-3 border-t border-black/[0.06] px-3 py-2">
          <div class="flex items-center gap-3 font-body text-[11px] text-[var(--text-muted)]">
            <span class="inline-flex items-center gap-1">
              <span class="inline-flex items-center gap-0.5 rounded-[6px] border border-black/[0.08] bg-[var(--glass-bg-overlay,#f4f6fb)] px-1 py-0.5 text-[var(--text-secondary)]">
                <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="tabler-icon tabler-icon-arrow-up ">
                  <path d="M12 5l0 14"/>
                  <path d="M18 11l-6 -6"/>
                  <path d="M6 11l6 -6"/>
                </svg>
                <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="tabler-icon tabler-icon-arrow-down ">
                  <path d="M12 5l0 14"/>
                  <path d="M18 13l-6 6"/>
                  <path d="M6 13l6 6"/>
                </svg>
              </span>
              navegar
            </span>
            <span class="inline-flex items-center gap-1">
              <span class="inline-flex items-center gap-0.5 rounded-[6px] border border-black/[0.08] bg-[var(--glass-bg-overlay,#f4f6fb)] px-1 py-0.5 text-[var(--text-secondary)]">
                <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="tabler-icon tabler-icon-corner-down-left ">
                  <path d="M18 6v6a3 3 0 0 1 -3 3h-10l4 -4m0 8l-4 -4"/>
                </svg>
              </span>
              abrir
            </span>
          </div>
          <span class="font-display text-[12px] font-semibold text-[var(--brand-primary)]">
            Ver todos os
            3
            resultado
            s
          </span>
        </footer>
      </div>"
    `);
  });

  it("onSeeAll: o rodapé vira botão que chama o callback; singular/plural", () => {
    const onSeeAll = vi.fn();
    const { rerender } = render(<OmnisearchResultsPanel {...props({ onSeeAll, total: 1 })} />);
    fireEvent.click(screen.getByRole("button", { name: "Ver todos os 1 resultado" }));
    expect(onSeeAll).toHaveBeenCalledTimes(1);
    rerender(<OmnisearchResultsPanel {...props({ onSeeAll, total: 2 })} />);
    expect(screen.getByRole("button", { name: "Ver todos os 2 resultados" })).toBeTruthy();
  });

  it("loading e vazio: mensagens próprias e sem rodapé", () => {
    const { rerender } = render(<OmnisearchResultsPanel {...props({ loading: true })} />);
    expect(panel().textContent).toBe("Buscando…");
    rerender(<OmnisearchResultsPanel {...props({ empty: true, query: "zzz" })} />);
    expect(panel().textContent).toBe("Nenhum resultado para “zzz”");
    expect(panel().querySelector("footer")).toBeNull();
  });

  it("desmontar remove o painel do body", () => {
    const { unmount } = render(<OmnisearchResultsPanel {...props()} />);
    unmount();
    expect(document.querySelector("[data-omnisearch-results]")).toBeNull();
  });
});
