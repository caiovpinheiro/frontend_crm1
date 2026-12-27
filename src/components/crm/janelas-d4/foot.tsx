"use client";

import type { ReactNode } from "react";

import { ButtonGlass } from "@/components/crm/button-glass";

/** Rodapé das janelas da nova interface: "Cancelar" sem fundo e a ação à direita (protótipo `.dlg-foot`). */
export function D4FootButtons({
  cancel = "Cancelar",
  onCancel,
  cancelDisabled,
  go,
  onGo,
  disabled,
  icon,
  tone = "primary",
}: {
  cancel?: ReactNode;
  onCancel: () => void;
  cancelDisabled?: boolean;
  go: ReactNode;
  onGo: () => void;
  disabled?: boolean;
  icon?: ReactNode;
  tone?: "primary" | "danger";
}) {
  return (
    <>
      <ButtonGlass type="button" variant="glass" className="d4-btn-p" data-d4-role="cancel" disabled={cancelDisabled} onClick={onCancel}>
        {cancel}
      </ButtonGlass>
      <ButtonGlass type="button" variant={tone} className="d4-btn-p d4-jan-go" disabled={disabled} onClick={onGo}>
        {icon}
        {go}
      </ButtonGlass>
    </>
  );
}
