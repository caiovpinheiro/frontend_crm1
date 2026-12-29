"use client";

/**
 * Painel "Ligação em andamento" da nova interface (protótipo CallDock, d4-m3.js `dockRender`):
 * flutua no canto, muda de lugar pelo punho (mouse, toque ou setas) e recolhe. Só apresentação;
 * `call-dock-live-d4.tsx` liga ao softphone e a vitrine de peças usa com dados fixos.
 *
 * Sem função no CRM (dado pendente): transferir a ligação e guardar a nota.
 */
import * as React from "react";
import Link from "next/link";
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
  IconUser,
  IconUserPlus,
  type Icon,
} from "@tabler/icons-react";

import { D4Avatar, D4Field, D4Textarea } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";

import type { CallPerson } from "../lib/call-target";
import { KeypadD4 } from "./keypad-d4";

/** Marca o botão de encerrar: o discador leva o foco até ele quando a ligação começa. */
export const CALL_END_ATTR = "data-d4-call-end";
const END = { [CALL_END_ATTR]: "" };

const EDGE = 8;
const NOTE_PENDING = "Dado pendente: o servidor ainda não guarda a nota da ligação.";
const NOTE_REASON = "Ainda não é possível guardar a nota da ligação.";
const TRANSFER_PENDING = "Ainda não é possível transferir a ligação por aqui.";

export type CallDockState = "incoming" | "ringing" | "live" | "hold";

export type CallDockD4Props = {
  state: CallDockState;
  muted: boolean;
  durationMs: number;
  /** Número já formatado. */
  number: string;
  /** Contato do número; nulo = fora da base; `undefined` = ainda não se sabe. */
  person: CallPerson | null | undefined;
  /** A busca do contato falhou (com `person` indefinido). */
  personFailed?: boolean;
  onAnswer: () => void;
  onHangup: () => void;
  onToggleMute: () => void;
  onToggleHold: () => void;
  onTone: (tone: string) => void;
  onSaveContact: () => void;
  /** Só a vitrine: no lugar, sem flutuar nem arrastar. */
  inline?: boolean;
};

type DockPanel = "keys" | "note" | "transfer";

function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function statusText(state: CallDockState, muted: boolean): string {
  if (state === "incoming") return "Ligação recebida";
  if (state === "ringing") return "Chamando…";
  if (state === "hold") return "Em espera";
  return muted ? "Em ligação · microfone mudo" : "Em ligação";
}

export function CallDockD4({ state, muted, durationMs, number, person, personFailed, onAnswer, onHangup, onToggleMute, onToggleHold, onTone, onSaveContact, inline }: CallDockD4Props) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [panel, setPanel] = React.useState<DockPanel | null>(null);
  const [tones, setTones] = React.useState("");
  const panelId = React.useId();
  const dockRef = React.useRef<HTMLElement>(null);
  const { dragging, style, grip } = useDockDrag(dockRef);

  // Ligação chegando nunca fica recolhida: Atender e Recusar precisam aparecer.
  const incoming = state === "incoming";
  const min = collapsed && !incoming;
  const waiting = state === "ringing";
  const toggle = (next: DockPanel) => setPanel((p) => (p === next ? null : next));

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
        <D4Avatar name={person?.name} imageUrl={person?.avatarUrl} size="sm" srLabel={false} />
        <div className="d4-cl-dockwho">
          <strong className="d4-cl-num">{person?.name ?? number}</strong>
          <span className="d4-meta">
            <span role="status">{statusText(state, muted)}</span>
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
          <button type="button" className="d4-btn d4-cl-dockbtn d4-cl-endbtn" data-variant="icon" aria-label="Encerrar ligação" onClick={onHangup} {...END}>
            <IconPhoneOff aria-hidden />
          </button>
        ) : null}
      </header>
      {min ? null : (
        <div className="d4-cl-dockbody">
          <p className="d4-meta d4-cl-num d4-cl-docksub">
            {person ? [number, person.company].filter(Boolean).join(" · ") : person === null ? "Número fora da base de contatos" : personFailed ? "Não foi possível conferir se o número é de um contato" : "Procurando o contato…"}
          </p>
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
                <Control icon={IconKeyboard} label="Teclado" pressed={panel === "keys"} controls={panelId} disabled={waiting} onClick={() => toggle("keys")} />
                <Control icon={IconArrowForwardUp} label="Transferir" title={TRANSFER_PENDING} controls={panelId} unavailable onClick={() => toggle("transfer")} />
                <Control icon={IconNote} label="Nota" pressed={panel === "note"} controls={panelId} onClick={() => toggle("note")} />
                {person ? (
                  <Link className="d4-cl-ctl" href={`/contacts/${person.id}`}>
                    <span className="d4-cl-ctlic">
                      <IconUser aria-hidden />
                    </span>
                    <span>Contato</span>
                  </Link>
                ) : (
                  <Control icon={IconUserPlus} label="Salvar" disabled={person === undefined} onClick={onSaveContact} />
                )}
              </div>
              <div id={panelId} className="d4-cl-dockpanel">
                {panel === "keys" ? (
                  <>
                    <p className="d4-cl-tones d4-cl-num" aria-live="polite">
                      {tones || <span className="d4-meta">Tons enviados aparecem aqui</span>}
                    </p>
                    <KeypadD4
                      disabled={waiting}
                      onKey={(k) => {
                        setTones((t) => t + k);
                        onTone(k);
                      }}
                    />
                  </>
                ) : panel === "note" ? (
                  <D4Field
                    disabled
                    hint={NOTE_REASON}
                    label={
                      <>
                        Nota da ligação <D4PendingBadge title={NOTE_PENDING} />
                      </>
                    }
                  >
                    <D4Textarea rows={3} placeholder="O que foi combinado?" />
                  </D4Field>
                ) : null}
                {/* Sempre no DOM: o leitor de tela só anuncia texto que entra em região já existente. */}
                <p className="d4-meta d4-cl-dockwhy" role="status">
                  {panel === "transfer" ? TRANSFER_PENDING : ""}
                </p>
              </div>
              <button type="button" className="d4-btn d4-cl-endbtn d4-cl-end" onClick={onHangup} {...END}>
                <IconPhoneOff aria-hidden />
                <span>Encerrar</span>
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function Control({ icon: Ic, label, pressed, controls, title, disabled, unavailable, onClick }: { icon: Icon; label: string; pressed?: boolean; controls?: string; title?: string; disabled?: boolean; /** Sem função no CRM: parece desligado, mas o toque mostra o motivo. */ unavailable?: boolean; onClick?: () => void }) {
  return (
    <button type="button" className="d4-cl-ctl" aria-pressed={pressed} aria-controls={controls} title={title} disabled={disabled} aria-disabled={unavailable || undefined} onClick={onClick}>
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
    const w = ref.current?.offsetWidth ?? 0;
    const h = ref.current?.offsetHeight ?? 0;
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
    style: pos ? ({ left: pos.x, top: pos.y, right: "auto", bottom: "auto" } as React.CSSProperties) : undefined,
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
