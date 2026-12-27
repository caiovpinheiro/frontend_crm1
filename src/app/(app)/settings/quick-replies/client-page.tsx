"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { IconBolt } from "@tabler/icons-react";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { SETTINGS_HUB_BACK, SettingsV2Shell } from "../_v2-shell";
import { QuickRepliesD4 } from "../message-models/quick-replies-d4";
import { d4ToHub, isD4Dom } from "../message-models/d4-routes";

/** Respostas rápidas (nova interface). Na clássica, volta ao hub na aba Rápidas. */
export default function QuickRepliesClientPage() {
  const d4 = useUiD4Active();
  const router = useRouter();
  const searchParams = useSearchParams();
  React.useEffect(() => {
    if (!d4 && !isD4Dom()) router.replace(d4ToHub("quick", new URLSearchParams(searchParams.toString())));
  }, [d4, router, searchParams]);
  return (
    <SettingsV2Shell back={SETTINGS_HUB_BACK} title="Respostas rápidas" icon={<IconBolt size={22} />} shrinkActions>
      {d4 ? <QuickRepliesD4 /> : null}
    </SettingsV2Shell>
  );
}
