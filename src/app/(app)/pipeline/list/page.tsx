import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import V2PipelineListClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function V2PipelineListPage() {
  return (
    <D4BootSuspense>
      <V2PipelineListClientPage />
    </D4BootSuspense>
  );
}
