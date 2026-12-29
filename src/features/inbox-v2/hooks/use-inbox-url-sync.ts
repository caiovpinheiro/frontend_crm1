"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const C_PARAM = "c";
const LEGACY_PARAMS = ["conversationId", "conversation", "conv"] as const;

export function isInboxConversationNumberParam(
  raw: string | null | undefined,
): boolean {
  if (!raw) return false;
  return /^\d+$/.test(raw.trim());
}

/**
 * Id para GET/POST da API: CUID da row hidratada. Dígitos da URL (`?c=`)
 * não disparam POST até o card chegar — o backend resolve número, mas o
 * 1º frame ainda não deve chamar mensagens/envio com o sequencial.
 */
export function inboxConversationApiId(
  activeId: string | null | undefined,
  row?: { id: string } | null,
): string | null {
  if (row?.id) return row.id;
  if (!activeId) return null;
  if (isInboxConversationNumberParam(activeId)) return null;
  return activeId;
}

/**
 * Deep-link do Inbox. `c` = número público; CUID só se o número não existir.
 * `tab` entra na URL para a lista hidratar na fila certa (ex.: fila de
 * espera → `entrada`), sem depender da última aba do operador.
 */
export function inboxConversationDeepLink(args: {
  number?: number | null;
  id?: string | null;
  tab?: string | null;
}): string {
  const params = new URLSearchParams();
  if (args.tab) params.set("tab", args.tab);
  if (args.number != null) params.set("c", String(args.number));
  else if (args.id) params.set("c", args.id);
  const qs = params.toString();
  return qs ? `/inbox?${qs}` : "/inbox";
}

/** Link público da conversa: só o número sequencial, nunca o CUID. */
export function inboxConversationHref(number: number, tab?: string): string {
  return inboxConversationDeepLink({ number, tab });
}

export function matchesConversationUrlRef(
  row: { id: string; number?: number | null },
  ref: string | null | undefined,
): boolean {
  if (!ref) return false;
  return row.id === ref || (row.number != null && String(row.number) === ref);
}

/** Conversa pedida no endereço (`?c=` ou os nomes antigos). */
export function inboxConversationParam(
  params: Pick<URLSearchParams, "get">,
): string | null {
  for (const key of [C_PARAM, ...LEGACY_PARAMS]) {
    const v = params.get(key)?.trim();
    if (v) return v;
  }
  return null;
}

function readInboxConversationParam(): string | null {
  if (typeof window === "undefined") return null;
  return inboxConversationParam(new URL(window.location.href).searchParams);
}

function writeInboxConversationParam(
  value: string | null,
  mode: "push" | "replace",
) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  let dirty = false;
  for (const key of LEGACY_PARAMS) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      dirty = true;
    }
  }
  const cur = url.searchParams.get(C_PARAM);
  if (value == null || value === "") {
    if (url.searchParams.has(C_PARAM)) {
      url.searchParams.delete(C_PARAM);
      dirty = true;
    }
  } else if (cur !== value) {
    url.searchParams.set(C_PARAM, value);
    dirty = true;
  }
  if (!dirty) return;
  const fn =
    mode === "push" ? window.history.pushState : window.history.replaceState;
  fn.call(window.history, window.history.state, "", url.toString());
}

/**
 * Deep-link `?c=` — URL só número sequencial; estado interno continua CUID.
 *
 * Abertura empilha histórico (`pushState`) para o voltar nativo do celular/
 * WebView retornar à lista da Inbox — mesmo padrão de `useDealDeepLink`.
 * Hidratação e sync número (CUID → dígitos) usam `replaceState`.
 */
export function useInboxUrlSync(
  activeId: string | null,
  setActiveId: (id: string | null) => void,
  conversationNumber?: number | null,
  conversationRowId?: string | null,
) {
  const [hydrated, setHydrated] = useState(false);
  /** Evita reescrever a URL após popstate (já refletiu o histórico). */
  const skipWriteRef = useRef(false);
  /** Último valor de `?c=` alinhado com o histórico. */
  const lastWrittenRef = useRef<string | null>(null);

  useEffect(() => {
    const raw = readInboxConversationParam();
    if (raw) {
      lastWrittenRef.current = raw;
      setActiveId(raw);
    }
    setHydrated(true);
  }, [setActiveId]);

  useEffect(() => {
    function onPop() {
      const raw = readInboxConversationParam();
      skipWriteRef.current = true;
      lastWrittenRef.current = raw;
      setActiveId(raw);
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [setActiveId]);

  useEffect(() => {
    if (!hydrated) return;
    if (skipWriteRef.current) {
      skipWriteRef.current = false;
      return;
    }

    if (!activeId) {
      if (readInboxConversationParam()) {
        writeInboxConversationParam(null, "replace");
      }
      lastWrittenRef.current = null;
      return;
    }

    if (conversationNumber == null || conversationRowId !== activeId) return;

    const numStr = String(conversationNumber);
    const cur = readInboxConversationParam();
    if (cur === numStr) {
      lastWrittenRef.current = numStr;
      return;
    }

    // Lista → chat (sem `?c=`): push — back nativo volta à lista.
    // CUID/legado → número da mesma conversa: replace.
    // Número A → número B (troca de conversa): push.
    let mode: "push" | "replace";
    if (cur == null) {
      mode = "push";
    } else if (cur === activeId || lastWrittenRef.current === activeId) {
      mode = "replace";
    } else if (/^\d+$/.test(cur) && cur !== numStr) {
      mode = "push";
    } else {
      mode = "replace";
    }

    writeInboxConversationParam(numStr, mode);
    lastWrittenRef.current = numStr;
  }, [activeId, conversationNumber, conversationRowId, hydrated]);

  /**
   * Voltar do CRM: se a URL tem `?c=`, usa history.back() para alinhar com
   * o gesto/botão nativo. Senão só limpa o estado.
   */
  const closeActiveConversation = useCallback(() => {
    if (typeof window !== "undefined" && readInboxConversationParam()) {
      window.history.back();
      return;
    }
    setActiveId(null);
  }, [setActiveId]);

  return { hydrated, closeActiveConversation };
}
