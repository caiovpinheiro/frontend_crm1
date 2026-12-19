"use client"

import { useCallback, useEffect, useRef, type Dispatch, type SetStateAction } from "react"

import { useUiD4Active } from "@/hooks/use-ui-d4-active"

/** Espera do texto digitado antes de aplicar (mesma da busca das listas). */
export const LIVE_FILTER_TYPING_MS = 300

/**
 * Filtro com rascunho que, na nova interface (D4), aplica na hora.
 *
 * `change` troca o `setDraft` nos cliques da tela:
 * - clássica: só `setDraft`, como sempre (aplica no botão);
 * - D4: `setDraft` e, no mesmo clique, `onApply(próximo valor)`, o mesmo valor
 *   que o botão "Aplicar" mandaria. Com `{ typing: true }`, espera 300 ms sem
 *   digitar. Valor que `isValid` recusa (mínimo > máximo) fica só no rascunho.
 *
 * `cancel` derruba a espera de digitação: chame no "Limpar tudo".
 */
export function useLiveFilter<T>({
  draft,
  setDraft,
  onApply,
  isValid,
}: {
  draft: T
  setDraft: Dispatch<SetStateAction<T>>
  onApply: (next: T) => void
  isValid?: (next: T) => boolean
}) {
  const live = useUiD4Active()
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // Último rascunho: dois cliques no mesmo quadro somam, e a espera usa o `onApply` atual.
  const latest = useRef(draft)
  const apply = useRef(onApply)
  useEffect(() => {
    latest.current = draft
    apply.current = onApply
  })

  const cancel = useCallback(() => clearTimeout(timer.current), [])
  useEffect(() => cancel, [cancel])

  const change = useCallback(
    (next: SetStateAction<T>, { typing = false }: { typing?: boolean } = {}) => {
      if (!live) {
        setDraft(next)
        return
      }
      const value = typeof next === "function" ? (next as (prev: T) => T)(latest.current) : next
      latest.current = value
      setDraft(value)
      cancel()
      if (isValid && !isValid(value)) return
      if (typing) timer.current = setTimeout(() => apply.current(value), LIVE_FILTER_TYPING_MS)
      else apply.current(value)
    },
    [live, setDraft, cancel, isValid],
  )

  return { live, change, cancel }
}
