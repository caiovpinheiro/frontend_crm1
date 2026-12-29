import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import AIAgentsV2ListClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function AIAgentsV2ListPage() {
  return (
    <D4BootSuspense>
      <AIAgentsV2ListClientPage />
    </D4BootSuspense>
  );
}
