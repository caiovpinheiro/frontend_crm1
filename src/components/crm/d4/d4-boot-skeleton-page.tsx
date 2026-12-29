"use client";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";

/**
 * A mesma capa, para dentro do `<Suspense>` das páginas. Arquivo separado de
 * propósito: se a página e o layout `(app)` importam o MESMO componente de
 * cliente, o Next faz a capa do layout esperar também o JavaScript da página. Aí
 * ela chega atrasada ao `.v2-root` e a hidratação falha de vez em quando (React
 * #418), nas duas interfaces.
 */
export function D4BootSkeletonPage() {
  return <D4BootSkeleton />;
}
