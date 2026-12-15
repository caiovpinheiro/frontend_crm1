"use client";

import { useApplyUiVariant } from "@/hooks/use-ui-variant";

/**
 * Aplica a classe `ui-d4` no `<html>` conforme a chave de interface do
 * usuário (`appearance.ui`). Fica no `(app)/layout.tsx`, ao lado do
 * `ChatThemeApplier`. Sem `NEXT_PUBLIC_UI_D4_TOGGLE=1` não faz nada.
 */
export function UiVariantApplier() {
  useApplyUiVariant();
  return null;
}
