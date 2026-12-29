"use client";

import * as React from "react";

import { useThemeV2 } from "@/hooks/use-theme-v2";

import { buildEmailSrcDoc, decodeIfQuotedPrintable, emailHasOwnColors } from "../lib/email-srcdoc";

// Re-export: outros componentes (email-list, email-reader, ...) importam daqui.
export { decodeIfQuotedPrintable };

/**
 * Renderiza HTML de e-mail dentro de um iframe sandboxed (srcdoc) — mesmo
 * padrão usado por Gmail/Outlook. O CSS do e-mail fica isolado e não vaza
 * para o app, e classes de typography (prose etc.) não destroem layouts
 * baseados em tabela ou hero images.
 *
 * O documento leva uma CSP `script-src 'none'; form-action 'none';
 * base-uri 'none'` (ver `../lib/email-srcdoc`) como segunda camada além do
 * `sandbox` sem `allow-scripts`.
 *
 * Auto-redimensiona pela altura real do body, com `ResizeObserver` para
 * conteúdo que cresce após carregar (imagens lazy, web fonts).
 */
export function HtmlEmailFrame({ html, d4 = false }: { html: string; d4?: boolean }) {
  const iframeRef = React.useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = React.useState<number>(d4 ? 120 : 400);
  const { theme } = useThemeV2();
  // Nova interface no escuro: e-mail só de texto usa as cores do tema, sem quadro;
  // e-mail com cores próprias fica num papel branco (as cores dele contam com isso).
  const dark = d4 && theme === "dark";
  const paper = React.useMemo(() => dark && emailHasOwnColors(html), [dark, html]);
  const themed = dark && !paper;

  const srcDoc = React.useMemo(() => buildEmailSrcDoc(html, { dark: themed }), [html, themed]);

  const measure = React.useCallback(() => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc?.body) return;
    if (d4) {
      // Altura do conteúdo: `scrollHeight` do documento nunca fica menor que a do próprio quadro.
      const content = Math.max(doc.documentElement.getBoundingClientRect().height, doc.body.scrollHeight);
      if (content > 0) setHeight(Math.ceil(content));
      return;
    }
    const h = Math.max(doc.body.scrollHeight, doc.documentElement.scrollHeight) + 24;
    setHeight(h);
  }, [d4]);

  function handleLoad() {
    measure();
    const doc = iframeRef.current?.contentDocument;
    if (!doc) return;
    doc.querySelectorAll("img").forEach((img) => {
      img.addEventListener("load", measure, { once: true });
    });
    if (typeof ResizeObserver !== "undefined" && doc.body) {
      const ro = new ResizeObserver(() => measure());
      ro.observe(doc.body);
    }
  }

  // SEGURANÇA (SEC2-7): NUNCA adicione `allow-scripts` a este sandbox.
  // Com `allow-same-origin` o srcdoc herda a ORIGEM AUTENTICADA do app;
  // `allow-scripts` + `allow-same-origin` = qualquer e-mail que escape do
  // sanitizador (regex) vira XSS com acesso a cookies/DOM do CRM. Precisa
  // de `allow-same-origin` só para o auto-resize (`contentDocument`). Se um
  // dia scripts forem necessários, remova `allow-same-origin` e meça a
  // altura via `postMessage`.
  return (
    <iframe
      ref={iframeRef}
      srcDoc={srcDoc}
      onLoad={handleLoad}
      sandbox="allow-same-origin allow-popups"
      title="Conteúdo do e-mail"
      className="w-full border-0 block"
      data-email-paper={paper ? "" : undefined}
      style={d4 ? { height, colorScheme: themed ? "dark" : "light" } : { height }}
    />
  );
}
