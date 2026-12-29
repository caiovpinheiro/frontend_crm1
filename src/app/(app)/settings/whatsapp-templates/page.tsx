import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function WhatsAppTemplatesPage() {
  return (
    <D4BootSuspense>
      <ClientPage />
    </D4BootSuspense>
  );
}
