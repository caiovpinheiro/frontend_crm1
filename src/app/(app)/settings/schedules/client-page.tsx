"use client";

import { IconClock } from "@tabler/icons-react";

import OldSchedulesPage from "@/features/legacy-v1/settings/schedules";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { SETTINGS_HUB_BACK, SettingsV2Shell } from "../_v2-shell";
import { HoursD4 } from "./hours-d4";

export default function SchedulesV2ClientPage() {
  const d4 = useUiD4Active();
  return (
    <SettingsV2Shell
      back={SETTINGS_HUB_BACK}
      title="Expediente"
      description="Expediente e status dos agentes"
      icon={<IconClock size={22} />}
    >
      {d4 ? <HoursD4 /> : <OldSchedulesPage />}
    </SettingsV2Shell>
  );
}

