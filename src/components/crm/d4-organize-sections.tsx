"use client";

import { IconChevronDown, IconChevronUp, IconGripVertical } from "@tabler/icons-react";
import * as React from "react";

import { D4Switch } from "@/components/crm/d4/d4-field-controls";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4SeeIn } from "@/components/crm/d4/d4-see-in";
import { useCan } from "@/hooks/use-my-permissions";
import { useUserRole } from "@/hooks/use-user-role";

/*
 * Organizar seções da lateral (protótipo d4-so.js): o quadro com "Concluir" e, em cada seção,
 * a linha compacta com alça e setas. A ordem é a que a ficha já guarda; quem usa passa a mesma
 * função do arrastar. Fora deste modo a alça de cada bloco continua arrastando direto.
 */

const RESET_WHY = "Ainda não é possível voltar à ordem padrão por aqui.";
const SHOW_FOR_ALL = "Mostrar ou esconder seções vale para a organização toda.";
const CONFIG_NAME = "Configurar campos";

/**
 * Quadro do topo. "Concluir" faz o mesmo que clicar de novo no ícone de organizar.
 * `onConfigure` sai do modo e abre a engrenagem dos campos, onde ficam os "Blocos do painel";
 * o atalho só aparece para quem vê esses blocos (admin ou gestor, com acesso aos campos).
 */
export function D4OrganizeBanner({ onDone, onConfigure }: { onDone: () => void; onConfigure?: () => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const { role } = useUserRole();
  const canFields = useCan("settings:custom_fields");
  const canConfigure = canFields && (role === "ADMIN" || role === "MANAGER");
  const configure = () => {
    const pane = ref.current?.closest('[data-d4-part="aside"]');
    onConfigure?.();
    // O quadro some: o foco vai para a engrenagem aberta, que assim também fica à vista.
    requestAnimationFrame(() => pane?.querySelector<HTMLElement>('[aria-label="Fechar configurações"]')?.focus());
  };
  return (
    <div ref={ref} className="d4-so-ban" role="group" aria-label="Organizar seções">
      <div className="d4-so-ban-t">
        <strong>Organizar seções</strong>
        <span>Arraste pela alça ou use as setas. A ordem vale para você, neste navegador.</span>
        <span>
          {SHOW_FOR_ALL} <D4SeeIn screen={CONFIG_NAME} onSelect={onConfigure && canConfigure ? configure : undefined} />
        </span>
      </div>
      <div className="d4-so-ban-a">
        <D4PendingBadge title={RESET_WHY} />
        <button type="button" className="d4-btn" data-variant="ghost" disabled title={RESET_WHY}>
          Restaurar padrão
        </button>
        <button type="button" className="d4-btn d4-btn-primary" onClick={onDone}>
          Concluir
        </button>
      </div>
    </div>
  );
}

/** Linha compacta de uma seção no modo Organizar. */
export function D4OrganizeBar({
  label,
  index,
  count,
  onMove,
  dragHandleProps,
}: {
  label: string;
  index: number;
  count: number;
  /** Troca de lugar com a seção vizinha. */
  onMove: (from: number, to: number) => void;
  dragHandleProps?: React.HTMLAttributes<HTMLElement> | null;
}) {
  const up = index > 0;
  const down = index < count - 1;
  // `aria-disabled` e não `disabled`: ao chegar na ponta o foco não se perde.
  const arrow = (dir: "Subir" | "Descer", ok: boolean, to: number, icon: React.ReactNode) => (
    <button
      type="button"
      className="d4-btn"
      data-variant="icon"
      aria-label={`${dir} ${label}`}
      aria-disabled={!ok || undefined}
      onClick={() => {
        if (ok) onMove(index, to);
      }}
    >
      {icon}
    </button>
  );
  return (
    <div className="d4-so-bar">
      {dragHandleProps ? (
        <span {...dragHandleProps} className="d4-so-h" aria-label={`Arrastar seção ${label}`} title="Arrastar para mudar a ordem">
          <IconGripVertical aria-hidden />
        </span>
      ) : null}
      <span className="d4-so-n">{label}</span>
      {arrow("Subir", up, index - 1, <IconChevronUp aria-hidden />)}
      {arrow("Descer", down, index + 1, <IconChevronDown aria-hidden />)}
      <D4Switch checked onCheckedChange={() => undefined} disabled aria-label={`Mostrar ${label}`} title={`${SHOW_FOR_ALL} Veja em ${CONFIG_NAME}`} />
    </div>
  );
}
