"use client"

import { createContext, useContext } from "react"
import type { LogsTarget } from "./logs-modal"

type LogsContextValue = {
  openLogs: (target: LogsTarget) => void
  /**
   * Nova interface: avisa que "Como o cliente recebe" abriu ou fechou. A janela mora dentro do
   * bloco, então o mouse nunca "sai" dele e os outros blocos ficavam apagados enquanto ela estava aberta.
   */
  onPreview?: (open: boolean) => void
}

export const LogsContext = createContext<LogsContextValue | null>(null)

export function useLogs() {
  return useContext(LogsContext)
}
