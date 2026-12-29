import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import TeamV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function TeamPage() {
  return (
    <D4BootSuspense>
      <TeamV2ClientPage />
    </D4BootSuspense>
  );
}
