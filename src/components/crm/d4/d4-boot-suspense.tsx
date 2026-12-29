import { Suspense, type ReactNode } from "react";

import { D4BootReady, D4BootWait } from "@/components/crm/d4/d4-boot-ready";
import { isUiD4ToggleEnabled } from "@/lib/ui-variant";

/**
 * O `<Suspense fallback={null}>` das páginas do `(app)`, com o aviso para a capa
 * da primeira pintura (`D4BootSkeleton`) esperar a página, e não só o layout.
 * Sem a flag de build é o `<Suspense>` puro.
 *
 * Não pôr aqui (nem nas páginas) o componente da capa: importado pelo layout e
 * pela página, o Next o faz esperar o JavaScript da página, ele chega atrasado ao
 * `.v2-root` e a hidratação falha de vez em quando (React #418).
 */
export function D4BootSuspense({ children }: { children: ReactNode }) {
  if (!isUiD4ToggleEnabled()) return <Suspense fallback={null}>{children}</Suspense>;
  return (
    <>
      <D4BootWait />
      <Suspense fallback={null}>
        {children}
        <D4BootReady />
      </Suspense>
    </>
  );
}
