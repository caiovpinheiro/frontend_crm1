import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import MobileLayoutV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function MobileLayoutPage() {
  return (
    <D4BootSuspense>
      <MobileLayoutV2ClientPage />
    </D4BootSuspense>
  );
}
