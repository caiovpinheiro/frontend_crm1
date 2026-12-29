"use client";

import type { ReactNode } from "react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { useDialogRequestClose } from "@/components/ui/dialog";

/** Rodapé das janelas da nova interface: "Cancelar" sem fundo e a ação à direita (protótipo `.dlg-foot`). */
export function D4FootButtons({
  cancel = "Cancelar",
  onCancel,
  cancelDisabled,
  go,
  goLabel,
  onGo,
  disabled,
  icon,
  tone = "primary",
  form,
}: {
  cancel?: ReactNode;
  /** Sem isto, o Cancelar fecha pela janela: com rascunho (`dirty`), pergunta antes de descartar. */
  onCancel?: () => void;
  cancelDisabled?: boolean;
  go: ReactNode;
  /** Nome do botão para leitor de tela, quando diz mais que o texto (deve começar por ele). */
  goLabel?: string;
  /** Sem `form`, o clique chama isto. */
  onGo?: () => void;
  /** Id do formulário: o botão vira `submit` dele. */
  form?: string;
  disabled?: boolean;
  icon?: ReactNode;
  tone?: "primary" | "danger";
}) {
  return (
    <>
      {onCancel ? (
        <CancelButton disabled={cancelDisabled} onClick={onCancel}>{cancel}</CancelButton>
      ) : (
        <GuardedCancel disabled={cancelDisabled}>{cancel}</GuardedCancel>
      )}
      <ButtonGlass type={form ? "submit" : "button"} form={form} variant={tone} className="d4-btn-p d4-jan-go" disabled={disabled} onClick={onGo} aria-label={goLabel}>
        {icon}
        {go}
      </ButtonGlass>
    </>
  );
}

function CancelButton({ children, disabled, onClick }: { children: ReactNode; disabled?: boolean; onClick: () => void }) {
  return (
    <ButtonGlass type="button" variant="glass" className="d4-btn-p" data-d4-role="cancel" disabled={disabled} onClick={onClick}>
      {children}
    </ButtonGlass>
  );
}

function GuardedCancel({ children, disabled }: { children: ReactNode; disabled?: boolean }) {
  const close = useDialogRequestClose();
  return <CancelButton disabled={disabled} onClick={close}>{children}</CancelButton>;
}
