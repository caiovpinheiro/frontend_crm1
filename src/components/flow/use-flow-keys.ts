"use client"

import { useEffect } from "react"

import { isFlowShortcutBlocked } from "@/components/automations/flow-shortcut-scope"

/**
 * Atalhos do desenho do fluxo: Ctrl/Cmd+C copia, Ctrl/Cmd+V cola e Backspace/Delete apaga.
 * Nada age com o foco num campo ou com uma janela aberta por cima do desenho.
 */
export function useFlowKeys({
  onCopy,
  onPaste,
  onDelete,
}: {
  onCopy: () => void
  /** Devolve `false` quando não há nada copiado: a tecla segue o caminho normal do navegador. */
  onPaste: () => boolean
  /** Sem permissão de editar, não passar. */
  onDelete?: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target
      if (t instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return
      if (isFlowShortcutBlocked(t)) return
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()
      if (mod && key === "c") onCopy()
      else if (mod && key === "v") {
        if (onPaste()) e.preventDefault()
      } else if ((key === "backspace" || key === "delete") && !mod && !e.shiftKey && !e.altKey) onDelete?.()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onCopy, onPaste, onDelete])
}
