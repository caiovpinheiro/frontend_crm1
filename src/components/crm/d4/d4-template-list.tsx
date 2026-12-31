"use client";

/**
 * Escolha de template na nova interface (D4): a linha, a lista e a janela, as mesmas em todo lugar
 * que escolhe um template (Inbox, campanha, permissão de ligação e automação). Controlado: quem usa
 * busca os dados, filtra e decide o que a escolha faz. Protótipo: d4-c2.js `tpList` / `tpWindow`.
 */
import type { ReactNode } from "react";
import { IconCircleCheck, IconTemplate } from "@tabler/icons-react";

import { D4Badge } from "./d4-deal-pieces";
import { D4VarText } from "./d4-template";

export const TEMPLATE_CATEGORY_PT: Record<string, string> = {
  MARKETING: "Marketing",
  UTILITY: "Utilidade",
  AUTHENTICATION: "Autenticação",
};

/** "Utilidade · pt-BR"; categoria desconhecida sai como veio. */
export function templateMeta(category: string | null | undefined, language: string | null | undefined): string {
  const c = (category ?? "").trim();
  return [TEMPLATE_CATEGORY_PT[c.toUpperCase()] ?? c, language?.replace("_", "-")].filter(Boolean).join(" · ");
}

export type D4TemplateOptionProps = {
  name: string;
  meta?: string;
  body?: string | null;
  /** Nome da variável `{{n}}`, quando a API devolve. */
  nameOf?: (key: string) => string | null | undefined;
  /** Selo "Aprovado": só quando a Meta confirma. */
  approved?: boolean;
  /** Outros selos da linha. */
  badges?: ReactNode;
  selected: boolean;
  onSelect: () => void;
  /** Dentro de formulário: vira um `radio` nativo (setas, foco e erro do próprio campo). */
  radio?: { name: string; id?: string; describedBy?: string };
  /** Botão à direita da linha (favorito). */
  action?: ReactNode;
};

export function D4TemplateOption({
  name,
  meta,
  body,
  nameOf,
  approved,
  badges,
  selected,
  onSelect,
  radio,
  action,
}: D4TemplateOptionProps) {
  const inside = (
    <>
      <span className="d4-jan-tplic" aria-hidden>
        <IconTemplate size={20} />
      </span>
      <span className="d4-jan-row-t">
        <b>{name}</b>
        {meta ? <span>{meta}</span> : null}
        {body ? (
          <span className="d4-jan-body">
            <D4VarText format text={body} nameOf={nameOf} />
          </span>
        ) : null}
        {approved ? (
          <D4Badge tone="success" icon={<IconCircleCheck aria-hidden />}>
            Aprovado
          </D4Badge>
        ) : null}
        {badges}
      </span>
    </>
  );
  return (
    <div className="d4-jan-tplrow" data-selected={selected}>
      {radio ? (
        <label className="d4-jan-row">
          <input
            type="radio"
            className="d4-sr"
            name={radio.name}
            id={radio.id}
            checked={selected}
            onChange={onSelect}
            aria-describedby={radio.describedBy}
          />
          {inside}
        </label>
      ) : (
        <button type="button" aria-pressed={selected} className="d4-jan-row" onClick={onSelect}>
          {inside}
        </button>
      )}
      {action}
    </div>
  );
}

/** Caixa rolável das linhas. */
export function D4TemplateOptionList({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="d4-jan-list" role={label ? "group" : undefined} aria-label={label}>
      {children}
    </div>
  );
}
