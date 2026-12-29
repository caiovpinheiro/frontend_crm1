import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import MessageModelsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function MessageModelsPage() {
  return (
    <D4BootSuspense>
      <MessageModelsV2ClientPage />
    </D4BootSuspense>
  );
}
