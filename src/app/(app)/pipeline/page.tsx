/**
 * /pipeline — entrada do funil.
 * Redireciona para a última view (lista/flow) salvo em localStorage,
 * exceto deep-link `?deal=` (sempre abre no kanban/workspace).
 * O kanban monta na hora (chrome visível); o replace é best-effort.
 */

import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";

import { PipelineEntryClient } from "./_entry-client";

export const dynamic = "force-dynamic";

export default function V2PipelinePage() {
  return (
    <D4BootSuspense>
      <PipelineEntryClient navRail={<NavRailSpacer />} />
    </D4BootSuspense>
  );
}
