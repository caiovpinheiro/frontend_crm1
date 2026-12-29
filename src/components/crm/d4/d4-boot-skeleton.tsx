"use client";

import { useSyncExternalStore } from "react";

import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";
import { isD4BootPending, subscribeD4Boot } from "@/lib/d4-boot";
import { isUiD4ToggleEnabled } from "@/lib/ui-variant";

const onServer = () => true;

/**
 * Capa da primeira pintura da nova interface (D4). O HTML do servidor sai sempre
 * na interface atual (`useUiD4Active` vale `false` no SSR); sem isto, quem usa a
 * D4 via a interface atual até o JavaScript carregar.
 *
 * Vai no HTML escondida (`display: none`) e só `html.ui-d4` a mostra
 * (`d4-boot.css`). Sai na mesma renderização em que a D4 assume, porque usa o
 * mesmo mecanismo do `useUiD4Active`. Se o JavaScript não vier, o CSS a retira
 * sozinho depois de um tempo. Sem a flag de build, não existe.
 *
 * Fica só no layout `(app)`. Página com `<Suspense>` próprio assume depois do
 * layout: ela usa o `D4BootSuspense`, e a capa espera o aviso dela.
 */
export function D4BootSkeleton() {
  const pending = useSyncExternalStore(subscribeD4Boot, isD4BootPending, onServer);
  if (!isUiD4ToggleEnabled() || !pending) return null;
  return (
    <div className="d4-boot" style={{ display: "none" }} aria-hidden="true">
      <div className="d4-boot-rail" />
      <div className="d4-mtop">
        <D4Skeleton width={36} height={36} radius={12} />
        <D4Skeleton width={120} height={16} />
      </div>
      <div className="d4-boot-main">
        <div className="d4-boot-head">
          <D4Skeleton width={180} height={24} />
          <D4Skeleton className="d4-boot-find" width={320} height={40} radius={9999} />
        </div>
        <div className="d4-boot-body">
          {[62, 48, 70, 54, 66, 44].map((w) => (
            <div className="d4-skel-row" key={w}>
              <D4Skeleton width={40} height={40} radius="50%" />
              <div className="d4-skel-lines">
                <D4Skeleton width={`${w}%`} height={14} />
                <D4Skeleton width={`${w / 2}%`} height={12} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="d4-tabbar" />
    </div>
  );
}
