"use client";

import * as React from "react";
import { IconInfoCircle } from "@tabler/icons-react";

/**
 * Dica do cabeçalho da nova interface: a frase explicativa que não cabe na linha única
 * vira um ícone com `title` (mouse) e o mesmo texto para leitor de tela. Sem busca nem gravação.
 */
export function D4Hint({ text }: { text: string }) {
  return (
    <span className="d4-hint" title={text} tabIndex={0}>
      <IconInfoCircle aria-hidden />
      <span className="d4-sr">{text}</span>
    </span>
  );
}
