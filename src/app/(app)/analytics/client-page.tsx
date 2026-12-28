"use client";

import { AppLoading } from "@/components/crm/app-loading";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { RestrictedScreen } from "@/components/crm/restricted-screen";
import { useRequireManager } from "@/hooks/use-user-role";
import OldAnalyticsPage from "@/features/legacy-v1/analytics";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

export default function AnalyticsClientPage() {
  const { ready, isManagerUp } = useRequireManager();
  const d4 = useUiD4Active();
  if (!ready) {
    return (
      <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] overflow-hidden bg-background">
        <NavRailSpacer />
        <AppLoading variant="inline" className="min-h-0 flex-1" />
      </div>
    );
  }
  if (!isManagerUp) return <RestrictedScreen />;
  // Na nova interface a moldura (trilho + cabeçalho) vem do próprio AnalyticsD4.
  if (d4) return <OldAnalyticsPage />;

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="flex min-w-0 flex-col gap-3.5 overflow-auto pr-2">
        {d4 ? (
          // Base D4 (d4-settings.css) também nesta tela antiga.
          <div data-d4-part="sbody" className="contents">
            <OldAnalyticsPage />
          </div>
        ) : (
          <OldAnalyticsPage />
        )}
      </main>
    </div>
  );
}

