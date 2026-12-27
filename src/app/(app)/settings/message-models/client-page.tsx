"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { IconTemplate } from "@tabler/icons-react";

import OldMessageModelsPage from "@/features/legacy-v1/settings/message-models";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { SETTINGS_HUB_BACK, SettingsV2Shell } from "../_v2-shell";
import { hubToD4, isD4Dom } from "./d4-routes";

/**
 * Fase 1d (migração v1→v2): rota canônica `/settings/message-models` no shell
 * v2. Engloba modelos internos, WhatsApp WABA e Flows (Kommo). A
 * reimplementação visual entra na Fase 5/6.
 */
export default function MessageModelsV2ClientPage() {
  const d4 = useUiD4Active();
  const router = useRouter();
  const searchParams = useSearchParams();
  // Nova interface: o hub vira duas seções do menu (Respostas rápidas e Templates do WhatsApp).
  React.useEffect(() => {
    if (d4 || isD4Dom()) router.replace(hubToD4(new URLSearchParams(searchParams.toString())));
  }, [d4, router, searchParams]);
  return (
    <SettingsV2Shell
      back={SETTINGS_HUB_BACK}
      title="Modelos"
      description="Internos, WhatsApp WABA e Flows (Kommo)"
      icon={<IconTemplate size={22} />}
      shrinkActions
    >
      {d4 ? null : <OldMessageModelsPage />}
    </SettingsV2Shell>
  );
}

