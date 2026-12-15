"use client";

import { useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiUrl } from "@/lib/api";
import { isPreviewMode } from "@/lib/preview-mode";
import { SIDEBAR_PREFS_KEY, useSidebarPreferences } from "@/features/sidebar/hooks";
import type { SidebarPreferencesResponse } from "@/features/sidebar/types";
import {
  applyUiVariant,
  effectiveUiVariant,
  isUiD4ToggleEnabled,
  type UiVariant,
} from "@/lib/ui-variant";

type Appearance = NonNullable<SidebarPreferencesResponse["appearance"]>;

function patchUiCache(
  qc: ReturnType<typeof useQueryClient>,
  ui: UiVariant | null,
): void {
  qc.setQueryData<SidebarPreferencesResponse>(SIDEBAR_PREFS_KEY, (prev) =>
    prev
      ? {
          ...prev,
          appearance: { theme: prev.appearance?.theme ?? null, ...prev.appearance, ui },
        }
      : prev,
  );
}

async function saveUi(ui: UiVariant): Promise<Appearance | null> {
  if (isPreviewMode()) return null;
  const res = await fetch(apiUrl("/api/profile/preferences/appearance"), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ui }),
  });
  if (!res.ok) throw new Error("Não foi possível salvar a interface.");
  const data = (await res.json()) as { appearance?: Appearance };
  return data.appearance ?? null;
}

/**
 * Chave de interface do usuário (migração D4). Lê `appearance.ui` do mesmo
 * cache de preferências que o tema usa (sem request a mais) e aplica a classe
 * `ui-d4` no `<html>`. Sem a flag de build, devolve sempre "classic".
 */
export function useUiVariant() {
  const qc = useQueryClient();
  const toggleEnabled = isUiD4ToggleEnabled();
  const { data, isSuccess } = useSidebarPreferences(toggleEnabled);
  const serverUi = data?.appearance?.ui ?? null;
  const ui = effectiveUiVariant(serverUi, toggleEnabled);

  const mutation = useMutation({
    mutationFn: saveUi,
    onMutate: (next) => {
      const previous = serverUi;
      patchUiCache(qc, next);
      return { previous };
    },
    onError: (_e, _next, ctx) => patchUiCache(qc, ctx?.previous ?? null),
    onSuccess: (appearance) => {
      if (appearance) patchUiCache(qc, appearance.ui ?? null);
    },
  });

  return {
    ui,
    /** Só faz sentido oferecer a troca quando a flag de build está ligada. */
    available: toggleEnabled,
    setUi: (next: UiVariant) => mutation.mutateAsync(next),
    saving: mutation.isPending,
    /**
     * Preferência já lida. Antes disso `ui` vale "classic" mesmo com a D4
     * ativa (o anti-FOUC já pôs a classe), então a troca fica desabilitada.
     */
    ready: isSuccess,
  };
}

/**
 * Aplica a classe no `<html>`. Montado uma vez no layout `(app)`, como o
 * `ChatThemeApplier`. Sem dados do servidor ainda, mantém o que o script
 * anti-FOUC já pôs (não pisca para a interface atual e volta).
 */
export function useApplyUiVariant() {
  const toggleEnabled = isUiD4ToggleEnabled();
  const { data, isSuccess } = useSidebarPreferences(toggleEnabled);
  const serverUi = data?.appearance?.ui ?? null;

  useEffect(() => {
    if (!toggleEnabled) return;
    if (!isSuccess) return;
    applyUiVariant(effectiveUiVariant(serverUi, toggleEnabled));
  }, [toggleEnabled, isSuccess, serverUi]);
}
