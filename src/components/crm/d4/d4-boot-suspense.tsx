import { Suspense, type ReactNode } from "react";

import { D4BootReady } from "@/components/crm/d4/d4-boot-ready";

/**
 * O `<Suspense fallback={null}>` das páginas do `(app)`, que avisa a capa da
 * primeira pintura quando a página assumiu. Página nova que o use entra em
 * `D4_BOOT_PAGES` (`lib/d4-boot.ts`).
 *
 * Nada de componente de cliente fora do `<Suspense>`: o layout passaria a esperar
 * o JavaScript da página no meio da hidratação, que então falha de vez em quando
 * (React #418).
 */
export function D4BootSuspense({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      {children}
      <D4BootReady />
    </Suspense>
  );
}
