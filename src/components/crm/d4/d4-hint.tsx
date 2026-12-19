"use client";

import * as React from "react";
import { IconInfoCircle } from "@tabler/icons-react";

import { D4Layer } from "./d4-layer";

/**
 * Dica do cabeçalho da nova interface: a frase explicativa que não cabe na linha única
 * vira um botão com ícone. Teclado (Enter/Espaço) e toque abrem a frase numa camada (Esc fecha e
 * devolve o foco); o mouse também vê o `title`. O leitor de tela ouve a frase como descrição do botão.
 */
export function D4Hint({ text, label = "Sobre esta tela" }: { text: string; label?: string }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLButtonElement>(null);
  const id = React.useId();
  return (
    <>
      <button
        ref={ref}
        type="button"
        className="d4-hint"
        title={text}
        aria-label={label}
        aria-describedby={id}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <IconInfoCircle aria-hidden />
      </button>
      <span id={id} className="d4-sr">
        {text}
      </span>
      <D4Layer open={open} anchor={ref} side="bottom" align="start" sheet={false} autoFocus={false} onClose={() => setOpen(false)} className="d4-hint-pop">
        <p>{text}</p>
      </D4Layer>
    </>
  );
}
