import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import McpSettingsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function McpSettingsPage() {
  return (
    <D4BootSuspense>
      <McpSettingsClientPage />
    </D4BootSuspense>
  );
}
