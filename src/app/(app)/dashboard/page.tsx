/**
 * /v2/dashboard — reaproveita DashboardV2ClientPage do route group
 * `(v2)/dashboard-v2`, injetando o `<NavRailSpacer />`.
 *
 * Toda a feature `features/dashboard-v2` (negócios, atendimento, fila do
 * operador) é reaproveitada sem alterações.
 */

import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import DashboardV2ClientPage from "./_v2-client";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";

export const dynamic = "force-dynamic";

export default function V2DashboardPage() {
  return (
    <D4BootSuspense>
      <DashboardV2ClientPage navRail={<NavRailSpacer />} />
    </D4BootSuspense>
  );
}
