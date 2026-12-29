import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import AIAgentV2EditClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function AIAgentV2EditPage() {
  return (
    <D4BootSuspense>
      <AIAgentV2EditClientPage />
    </D4BootSuspense>
  );
}
