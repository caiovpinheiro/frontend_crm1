/**
 * /pipeline/flow — visão Flow (Sales Hub) dentro do Pipeline.
 * Alterna com Kanban (`/pipeline`) e Lista (`/pipeline/list`).
 */

import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import { SalesHubHost } from "@/components/pipeline/sales-hub-host";

export const dynamic = "force-dynamic";

export default function PipelineFlowPage() {
  return (
    <D4BootSuspense>
      <SalesHubHost />
    </D4BootSuspense>
  );
}
