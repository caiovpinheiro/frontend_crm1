"use client"

import type { ReactNode } from "react"

/** Uma seção do catálogo: título, texto e a grade de botões/exemplos. */
export function Sec({ id, title, hint, children }: { id: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section id={id} data-secao={id} aria-labelledby={`${id}-t`} className="flex flex-col gap-3 border-t border-border pt-6">
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-t`} className="font-display text-lg font-bold tracking-tight">{title}</h2>
        {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      </div>
      {children}
    </section>
  )
}

/** Botão que abre uma variante. `depois` = texto do botão que a conferência clica após abrir. */
export function Abre({
  nome,
  onClick,
  depois,
}: {
  nome: string
  onClick: () => void
  depois?: string
}) {
  return (
    <button type="button" className="d4-btn" data-variante={nome} data-depois={depois} onClick={onClick}>
      {nome}
    </button>
  )
}

export function Linha({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      {titulo ? <h3 className="text-[13px] font-semibold text-muted-foreground">{titulo}</h3> : null}
      <div className="flex flex-wrap items-start gap-2">{children}</div>
    </div>
  )
}

/** Texto de exemplo para corpo longo. */
export const LOREM =
  "Este é um texto de exemplo para mostrar como o corpo da janela rola sozinho enquanto o título e os botões continuam à vista."
