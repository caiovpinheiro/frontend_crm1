"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { IconCircleX } from "@tabler/icons-react";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { SETTINGS_HUB_BACK, SettingsV2Shell } from "../_v2-shell";
import { LossReasonsScreenD4 } from "../pipeline/loss-reasons-d4";

const isD4Dom = () => typeof document !== "undefined" && document.documentElement.classList.contains("ui-d4");

/** Motivos de perda (nova interface, protótipo #/settings/motivos-de-perda). Na clássica, segue para Funis e etapas como antes. */
export default function LossReasonsClientPage() {
  const d4 = useUiD4Active();
  const router = useRouter();
  React.useEffect(() => {
    if (!d4 && !isD4Dom()) router.replace("/settings/pipeline");
  }, [d4, router]);
  return (
    <SettingsV2Shell back={SETTINGS_HUB_BACK} title="Motivos de perda" icon={<IconCircleX size={22} />} shrinkActions>
      {d4 ? <LossReasonsScreenD4 /> : null}
    </SettingsV2Shell>
  );
}
