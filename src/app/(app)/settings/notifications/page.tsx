import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import NotificationsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function NotificationsPage() {
  return (
    <D4BootSuspense>
      <NotificationsV2ClientPage />
    </D4BootSuspense>
  );
}
