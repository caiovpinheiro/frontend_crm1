"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { useConfirm } from "@/components/ui/confirm-dialog";

/**
 * "Sair sem salvar?" das Configurações na nova interface (protótipo d4-s1.js
 * `leaveDialog`, `dlg-s1-leave`). Enquanto `enabled`:
 * - um clique num link interno para outra página pergunta antes de sair
 *   ("Continuar editando" / "Descartar e sair");
 * - fechar ou recarregar a aba pede a confirmação do navegador.
 *
 * Devolve a janela para renderizar. Não muda nada quando `enabled` é falso.
 */
export function useLeaveGuard(enabled: boolean, sectionName: string): React.ReactNode {
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const busyRef = React.useRef(false);

  React.useEffect(() => {
    if (!enabled) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      e.preventDefault();
      e.stopPropagation();
      if (busyRef.current) return;
      busyRef.current = true;
      void confirm({
        title: "Sair sem salvar?",
        description: `As alterações em ${sectionName} ainda não foram salvas e serão perdidas. Você pode voltar e tocar em Salvar na barra do rodapé.`,
        confirmLabel: "Descartar e sair",
        cancelLabel: "Continuar editando",
        destructive: true,
      }).then((ok) => {
        busyRef.current = false;
        if (ok) router.push(`${url.pathname}${url.search}${url.hash}`);
      });
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [enabled, sectionName, confirm, router]);

  return dialog;
}
