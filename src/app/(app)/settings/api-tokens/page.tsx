import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import ApiTokensV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function ApiTokensPage() {
  return (
    <D4BootSuspense>
      <ApiTokensV2ClientPage />
    </D4BootSuspense>
  );
}
