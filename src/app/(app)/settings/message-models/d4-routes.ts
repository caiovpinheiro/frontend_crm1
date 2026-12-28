import { UI_D4_CLASS } from "@/lib/ui-variant";

/**
 * Rotas de Modelos de mensagem. Na nova interface o protótipo tem duas seções no
 * menu: Respostas rápidas (`/settings/quick-replies`) e Templates do WhatsApp
 * (`/settings/whatsapp-templates`, com o seletor Templates | Internos | Flows).
 * A clássica continua no hub `/settings/message-models?tab=…`, e os links antigos
 * seguem funcionando nas duas.
 */
export const QUICK_REPLIES_HREF = "/settings/quick-replies";
export const WA_TEMPLATES_HREF = "/settings/whatsapp-templates";
export const HUB_HREF = "/settings/message-models";

/** A classe da D4 já está no `<html>` antes do primeiro paint (script anti-FOUC); lida no efeito, não no render. */
export function isD4Dom(): boolean {
  return typeof document !== "undefined" && document.documentElement.classList.contains(UI_D4_CLASS);
}

/** Hub antigo → rota da D4. `?tab=quick` vai para Respostas rápidas; o resto para Templates. */
export function hubToD4(search: URLSearchParams): string {
  const sp = new URLSearchParams(search.toString());
  const tab = sp.get("tab");
  sp.delete("tab");
  if (tab === "quick") {
    const q = sp.toString();
    return q ? `${QUICK_REPLIES_HREF}?${q}` : QUICK_REPLIES_HREF;
  }
  if (tab === "internal" || tab === "flows") sp.set("tab", tab);
  const q = sp.toString();
  return q ? `${WA_TEMPLATES_HREF}?${q}` : WA_TEMPLATES_HREF;
}

/** Rota da D4 aberta na clássica → hub com a aba equivalente. */
export function d4ToHub(kind: "quick" | "templates", search: URLSearchParams): string {
  const sp = new URLSearchParams(search.toString());
  if (kind === "quick") sp.set("tab", "quick");
  else if (!sp.get("tab")) sp.set("tab", "whatsapp");
  return `${HUB_HREF}?${sp.toString()}`;
}
