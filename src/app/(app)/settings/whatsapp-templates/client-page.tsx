"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { IconTemplate } from "@tabler/icons-react";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { SETTINGS_HUB_BACK, SettingsV2Shell } from "../_v2-shell";
import { MessageModelsD4 } from "../message-models/message-models-d4";
import { d4ToHub, isD4Dom } from "../message-models/d4-routes";

/** Templates do WhatsApp (nova interface), com Internos e Flows no seletor. Na clássica, volta ao hub. */
export default function WhatsAppTemplatesClientPage() {
  const d4 = useUiD4Active();
  const router = useRouter();
  const searchParams = useSearchParams();
  React.useEffect(() => {
    if (!d4 && !isD4Dom()) router.replace(d4ToHub("templates", new URLSearchParams(searchParams.toString())));
  }, [d4, router, searchParams]);
  return (
    <SettingsV2Shell back={SETTINGS_HUB_BACK} title="Templates do WhatsApp" icon={<IconTemplate size={22} />} shrinkActions>
      {d4 ? <MessageModelsD4 /> : null}
    </SettingsV2Shell>
  );
}
