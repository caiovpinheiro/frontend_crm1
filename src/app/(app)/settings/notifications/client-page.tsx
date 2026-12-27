"use client";

import { IconBell } from "@tabler/icons-react";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";

import OldNotificationsPage from "@/features/legacy-v1/settings/notifications";
import { InboxAlertsSettings } from "@/features/settings/inbox-alerts-settings";
import { useUserRole } from "@/hooks/use-user-role";
import { SETTINGS_HUB_BACK, SettingsV2Shell } from "../_v2-shell";
import { NotificationsMatrixD4, QuietHoursD4 } from "./notifications-d4";

export default function NotificationsV2ClientPage() {
  const { role, isSuperAdmin } = useUserRole();
  // Alertas do inbox: só o ADMIN configura (a API também recusa os demais).
  const canConfigureAlerts = isSuperAdmin || role === "ADMIN";
  const d4 = useUiD4Active();
  return (
    <SettingsV2Shell
      back={SETTINGS_HUB_BACK}
      title="Notificações"
      description="Push, e-mail e alertas por canal"
      icon={<IconBell size={22} />}
    >
      <div className="flex min-w-0 flex-col gap-4">
        <OldNotificationsPage
          d4Blocks={
            d4 ? (
              <>
                <NotificationsMatrixD4 />
                <QuietHoursD4 />
              </>
            ) : undefined
          }
        />
        {canConfigureAlerts ? <InboxAlertsSettings /> : null}
      </div>
    </SettingsV2Shell>
  );
}
