"use client";

/**
 * Painel "Ligação em andamento" da nova interface (protótipo CallDock, d4-m3.js `dockRender`):
 * flutua no canto, muda de lugar pelo punho (mouse, toque ou setas) e recolhe. Só apresentação;
 * `call-dock-live-d4.tsx` liga ao softphone e a vitrine de peças usa com dados fixos.
 *
 * Funciona só o que o painel clássico faz: atender, recusar, mudo, espera, cancelar e encerrar.
 * Teclado, Transferir, Nota e Salvar são do protótipo e ficam desligados, com o selo.
 */
import * as React from "react";
import {
  IconArrowForwardUp,
  IconGripVertical,
  IconKeyboard,
  IconMaximize,
  IconMicrophone,
  IconMicrophoneOff,
  IconMinimize,
  IconNote,
  IconPhone,
  IconPhoneOff,
  IconPlayerPause,
  IconPlayerPlay,
  IconUserPlus,
  type Icon,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4Avatar } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { useToastClearanceMark } from "@/components/crm/d4/d4-toast-clearance";
import { d4Scale } from "@/lib/ui-variant";

const EDGE = 8;
const PENDING = "Ainda não funciona no painel da ligação.";

export type CallDockState = "incoming" | "ringing" | "live" | "hold";

export type CallDockD4Props = {
  state: CallDockState;
  muted: boolean;
  durationMs: number;
  /** Ligação recebida, também depois de atendida. */
  inbound?: boolean;
  /** O número como veio, igual ao painel clássico. */
  number: string;
  onAnswer: () => void;
  onHangup: () => void;
  onToggleMute: () => void;
  onToggleHold: () => void;
  /** Só a vitrine: no lugar, sem flutuar nem arrastar. */
  inline?: boolean;
};

function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function statusText(state: CallDockState, muted: boolean, inbound: boolean): string {
  if (state === "incoming") return "Chamada recebida";
  if (state === "ringing") return "Chamando…";
  const base = `${state === "hold" ? "Em espera" : "Em ligação"}${inbound ? " (entrada)" : ""}`;
  return muted && state === "live" ? `${base} · microfone mudo` : base;
}

export function CallDockD4({ state, muted, inbound = false, durationMs, number, onAnswer, onHangup, onToggleMute, onToggleHold, inline }: CallDockD4Props) {
  const [collapsed, setCollapsed] = React.useState(false);
  const dockRef = React.useRef<HTMLElement>(null);
  const { dragging, style, grip } = useDockDrag(dockRef);
  useToastClearanceMark(dockRef, !inline);

  // Ligação chegando nunca fica recolhida: Atender e Recusar precisam aparecer.
  const incoming = state === "incoming";
  const min = collapsed && !incoming;
  const waiting = state === "ringing";

  return (
    <section
      ref={dockRef}
      className="d4-cl-dock"
      aria-label="Ligação em andamento"
      data-state={state}
      data-min={min ? "" : undefined}
      data-inline={inline ? "" : undefined}
      data-dragging={dragging ? "" : undefined}
      style={style}
    >
      <header className="d4-cl-dockhead">
        <D4Tip>
          <button
            type="button"
            className="d4-cl-grip"
            aria-label="Mover o painel da ligação. Use as setas do teclado."
            title="Arraste para mover"
            disabled={inline}
            {...grip}
          >
            <IconGripVertical aria-hidden />
          </button>
        </D4Tip>
        <D4Avatar size="sm" srLabel={false} />
        <div className="d4-cl-dockwho">
          <strong className="d4-cl-num">{number}</strong>
          <span className="d4-meta">
            <span role="status">{statusText(state, muted, inbound)}</span>
            {incoming ? null : (
              <>
                {" · "}
                <span className="d4-cl-num" aria-hidden="true">
                  {clock(durationMs)}
                </span>
              </>
            )}
          </span>
        </div>
        {incoming ? null : (
          <button
            type="button"
            className="d4-btn d4-cl-dockbtn"
            data-variant="icon"
            aria-expanded={!min}
            aria-label={min ? "Expandir painel da ligação" : "Recolher painel da ligação"}
            onClick={() => setCollapsed((v) => !v)}
          >
            {min ? <IconMaximize aria-hidden /> : <IconMinimize aria-hidden />}
          </button>
        )}
        {min ? (
          <button type="button" className="d4-btn d4-cl-dockbtn d4-cl-endbtn" data-variant="icon" aria-label={waiting ? "Cancelar ligação" : "Encerrar ligação"} onClick={onHangup}>
            <IconPhoneOff aria-hidden />
          </button>
        ) : null}
      </header>
      {min ? null : (
        <div className="d4-cl-dockbody">
          {incoming ? (
            <div className="d4-cl-answer">
              <button type="button" className="d4-btn d4-cl-callbtn" onClick={onAnswer}>
                <IconPhone aria-hidden />
                <span>Atender</span>
              </button>
              <button type="button" className="d4-btn d4-cl-endbtn" onClick={onHangup}>
                <IconPhoneOff aria-hidden />
                <span>Recusar</span>
              </button>
            </div>
          ) : (
            <>
              <div className="d4-cl-ctls">
                <Control icon={muted ? IconMicrophoneOff : IconMicrophone} label={muted ? "Mudo ligado" : "Mudo"} pressed={muted} disabled={waiting} onClick={onToggleMute} />
                <Control icon={state === "hold" ? IconPlayerPlay : IconPlayerPause} label={state === "hold" ? "Retomar" : "Espera"} pressed={state === "hold"} disabled={waiting} onClick={onToggleHold} />
                <Control icon={IconKeyboard} label="Teclado" title={PENDING} disabled />
                <Control icon={IconArrowForwardUp} label="Transferir" title={PENDING} disabled />
                <Control icon={IconNote} label="Nota" title={PENDING} disabled />
                <Control icon={IconUserPlus} label="Salvar" title={PENDING} disabled />
              </div>
              <p className="d4-meta d4-cl-dockwhy">
                <D4PendingBadge title={PENDING} />
                <span>Teclado, Transferir, Nota e Salvar</span>
              </p>
              <button type="button" className="d4-btn d4-cl-endbtn d4-cl-end" onClick={onHangup}>
                <IconPhoneOff aria-hidden />
                <span>{waiting ? "Cancelar" : "Encerrar"}</span>
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function Control({ icon: Ic, label, pressed, title, disabled, onClick }: { icon: Icon; label: string; pressed?: boolean; title?: string; disabled?: boolean; onClick?: () => void }) {
  return (
    <button type="button" className="d4-cl-ctl" aria-pressed={pressed} title={title} disabled={disabled} onClick={onClick}>
      <span className="d4-cl-ctlic">
        <Ic aria-hidden />
      </span>
      <span>{label}</span>
    </button>
  );
}

type Point = { x: number; y: number };

/** Arrastar pelo punho, sempre dentro da tela. No celular o CSS prende o painel no topo. */
function useDockDrag(ref: React.RefObject<HTMLElement | null>) {
  const grab = React.useRef<{ dx: number; dy: number } | null>(null);
  const [pos, setPos] = React.useState<Point | null>(null);
  const [dragging, setDragging] = React.useState(false);

  const inside = React.useCallback(({ x, y }: Point): Point => {
    // O painel mora dentro da área com zoom: `pos` é em px da janela, o estilo divide.
    const w = (ref.current?.offsetWidth ?? 0) * d4Scale();
    const h = (ref.current?.offsetHeight ?? 0) * d4Scale();
    return {
      x: Math.max(EDGE, Math.min(x, window.innerWidth - w - EDGE)),
      y: Math.max(EDGE, Math.min(y, window.innerHeight - h - EDGE)),
    };
  }, [ref]);

  // Expandir perto da borda ou diminuir a janela não pode deixar o painel para fora.
  const moved = pos !== null;
  React.useEffect(() => {
    const el = ref.current;
    if (!moved || !el) return;
    const fit = () =>
      setPos((p) => {
        if (!p) return p;
        const next = inside(p);
        return next.x === p.x && next.y === p.y ? p : next;
      });
    window.addEventListener("resize", fit);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(el);
    return () => {
      window.removeEventListener("resize", fit);
      observer?.disconnect();
    };
  }, [ref, moved, inside]);

  const stop = () => {
    grab.current = null;
    setDragging(false);
  };

  return {
    dragging,
    style: pos ? ({ left: pos.x / d4Scale(), top: pos.y / d4Scale(), right: "auto", bottom: "auto" } as React.CSSProperties) : undefined,
    grip: {
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
        const box = ref.current?.getBoundingClientRect();
        if (!box) return;
        grab.current = { dx: e.clientX - box.left, dy: e.clientY - box.top };
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setDragging(true);
      },
      onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
        if (grab.current) setPos(inside({ x: e.clientX - grab.current.dx, y: e.clientY - grab.current.dy }));
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => {
        const step = e.shiftKey ? 64 : 16;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        const box = ref.current?.getBoundingClientRect();
        if ((!dx && !dy) || !box) return;
        e.preventDefault();
        setPos(inside({ x: box.left + dx, y: box.top + dy }));
      },
    },
  };
}
