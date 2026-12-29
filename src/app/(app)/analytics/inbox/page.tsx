import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import InboxAnalyticsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Analytics de Atendimento",
};

export default function InboxAnalyticsPage() {
  return (
    <D4BootSuspense>
      <InboxAnalyticsClientPage />
    </D4BootSuspense>
  );
}
