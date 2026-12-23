"use client";

import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { RestrictedScreen } from "@/components/crm/restricted-screen";
import { useRequireManager } from "@/hooks/use-user-role";
import OldDevelopersPage from "@/features/legacy-v1/developers";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

export default function DevelopersClientPage() {
  const { ready, isManagerUp } = useRequireManager();
  const d4 = useUiD4Active();
  if (ready && !isManagerUp) return <RestrictedScreen />;

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main
        data-d4-part={d4 ? "sbody" : undefined}
        className="flex min-h-0 min-w-0 flex-col gap-3.5 overflow-hidden"
      >
        <OldDevelopersPage />
      </main>
    </div>
  );
}

