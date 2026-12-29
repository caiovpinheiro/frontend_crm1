import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import DevelopersClientPage from "./client-page";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Developers",
};

export default function DevelopersPage() {
  return (
    <D4BootSuspense>
      <DevelopersClientPage />
    </D4BootSuspense>
  );
}
