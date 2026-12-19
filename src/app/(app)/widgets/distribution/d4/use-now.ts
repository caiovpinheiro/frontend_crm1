"use client";

import { useEffect, useState } from "react";

/** Relógio que anda sozinho (para "esperando há…"); `pause` congela. */
export function useNow(intervalMs: number, pause = false): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (pause) return;
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs, pause]);
  return now;
}
