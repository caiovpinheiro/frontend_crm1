"use client";

/**
 * Alça de redimensionar uma coluna de grade na nova interface (D4). Protótipo: `d4-rs.js` / `d4-rs.css`.
 *
 * - A largura vira a variável `--rs-<chave>` na grade (`[data-rs-grid]`); o CSS da tela limita pelo
 *   espaço e mantém a conversa com 400 px ou mais. Lembrada neste navegador (`d4:rs:<chave>`).
 * - A alça fica no meio do vão, fora do fluxo da grade (posição calculada a partir da coluna).
 * - Separador acessível: setas ±16 (Shift ±32), Home/End nos limites, Enter ou duplo clique restauram.
 * - Só desenho e preferência local: nada vai para a API.
 */
import * as React from "react";

import { d4Scale } from "@/lib/ui-variant";

const PFX = "d4:rs:";
const STEP = 16;
const BIG = 32;
const CHAT_MIN = 400;

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function load(k: string): number | null {
  try {
    const n = parseInt(window.localStorage.getItem(PFX + k) ?? "", 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function save(k: string, n: number | null) {
  try {
    if (n == null) window.localStorage.removeItem(PFX + k);
    else window.localStorage.setItem(PFX + k, String(Math.round(n)));
  } catch {
    /* armazenamento indisponível */
  }
}

export interface D4GridResizerProps {
  /** Chave da largura: `flq` (fila do Flow), `flp` (detalhes no Flow)… */
  k: string;
  min: number;
  max: number;
  /** `end`: a coluna fica à esquerda e a alça na borda direita dela; `start`: coluna à direita. */
  side: "end" | "start";
  /** Seletor da coluna que a alça ajusta, entre os filhos diretos da grade. */
  col: string;
  /** Seletor da conversa (filho direto da grade), que nunca fica abaixo de 400 px. */
  chat: string;
  label: string;
  controls?: string;
  /** Ex.: o painel do Flow que fecha sozinho ao perder o mouse trata a alça como parte dele. */
  onMouseEnter?: React.MouseEventHandler<HTMLDivElement>;
  onMouseLeave?: React.MouseEventHandler<HTMLDivElement>;
}

/** Filho direto da grade que casa com o seletor. */
function kid(grid: HTMLElement, sel: string): HTMLElement | null {
  for (const el of Array.from(grid.children)) if (el instanceof HTMLElement && el.matches(sel)) return el;
  return null;
}

export function D4GridResizer({ k, min, max, side, col, chat, label, controls, onMouseEnter, onMouseLeave }: D4GridResizerProps) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const drag = React.useRef<{ x0: number; w0: number; hi: number; w: number } | null>(null);

  const parts = React.useCallback(() => {
    const h = ref.current;
    const grid = h?.parentElement ?? null;
    const c = grid ? kid(grid, col) : null;
    return { h, grid, c, chatEl: grid ? kid(grid, chat) : null };
  }, [col, chat]);

  /** Põe a alça no meio do vão e atualiza o valor anunciado (escrita direta no DOM, sem redesenhar). */
  const place = React.useCallback(() => {
    const { h, grid, c } = parts();
    if (!h || !grid || !c) return;
    const s = d4Scale();
    const r = c.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 20;
    // Posição de layout (a grade é a referência): o painel do Flow entra deslizando com `transform`, que o
    // getBoundingClientRect conta e o ResizeObserver não avisa; medida no meio do caminho, a alça ficava sobre ele.
    const x = c.offsetLeft + (side === "end" ? c.offsetWidth + gap / 2 : -gap / 2) - 8;
    h.style.left = `${Math.round(x)}px`;
    h.style.top = `${c.offsetTop}px`;
    h.style.height = `${Math.round(r.height / s)}px`;
    const w = String(Math.round(r.width / s));
    if (h.getAttribute("aria-valuenow") !== w) {
      h.setAttribute("aria-valuenow", w);
      h.setAttribute("aria-valuetext", `${w} px`);
    }
  }, [parts, side]);

  const setVar = React.useCallback(
    (n: number | null) => {
      const { grid } = parts();
      if (!grid) return;
      if (n == null) grid.style.removeProperty(`--rs-${k}`);
      else grid.style.setProperty(`--rs-${k}`, `${Math.round(n)}px`);
    },
    [parts, k],
  );

  // Largura lembrada: entra antes de pintar. A alça acompanha a coluna e a grade.
  React.useLayoutEffect(() => {
    const n = load(k);
    if (n != null) setVar(clamp(n, min, max));
    place();
    const { grid, c } = parts();
    if (!grid || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => place());
    ro.observe(grid);
    if (c) ro.observe(c);
    window.addEventListener("resize", place);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [k, min, max, parts, place, setVar]);

  /** Quanto a coluna ainda pode crescer sem a conversa passar de 400 px. */
  const room = () => {
    const { c, chatEl } = parts();
    const s = d4Scale();
    const w = c ? c.getBoundingClientRect().width / s : min;
    const extra = chatEl ? chatEl.getBoundingClientRect().width / s - CHAT_MIN : 0;
    return { w, hi: Math.max(min, Math.min(max, w + Math.max(0, extra))) };
  };

  const commit = (n: number | null) => {
    setVar(n);
    save(k, n);
    requestAnimationFrame(place);
  };

  const sign = side === "end" ? 1 : -1;

  return (
    <div
      ref={ref}
      role="separator"
      aria-orientation="vertical"
      tabIndex={0}
      aria-label={label}
      aria-controls={controls}
      aria-valuemin={min}
      aria-valuemax={max}
      title="Arraste para ajustar a largura. Duplo clique restaura o padrão."
      className="d4-grid-rs"
      data-rs={k}
      data-drag={dragging ? "" : undefined}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.focus({ preventScroll: true });
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* ponteiro já solto */
        }
        const r = room();
        drag.current = { x0: e.clientX, w0: r.w, hi: r.hi, w: r.w };
        setDragging(true);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.w = clamp(d.w0 + (sign * (e.clientX - d.x0)) / d4Scale(), min, d.hi);
        setVar(d.w);
        place();
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        setDragging(false);
        if (d && Math.round(d.w) !== Math.round(d.w0)) commit(d.w);
      }}
      onPointerCancel={() => {
        drag.current = null;
        setDragging(false);
      }}
      onDoubleClick={(e) => {
        e.preventDefault();
        commit(null);
      }}
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === "Enter") {
          e.preventDefault();
          commit(null);
          return;
        }
        const r = room();
        const d = e.shiftKey ? BIG : STEP;
        let w: number | null = null;
        // A seta move a alça para o lado dela: na coluna da direita, "←" alarga.
        if (e.key === "ArrowRight") w = r.w + (side === "end" ? d : -d);
        else if (e.key === "ArrowLeft") w = r.w + (side === "end" ? -d : d);
        else if (e.key === "Home") w = min;
        else if (e.key === "End") w = r.hi;
        if (w == null) return;
        e.preventDefault();
        commit(clamp(w, min, r.hi));
      }}
    />
  );
}
