import Link from "next/link";

import { D4State, type D4StateHeadingLevel } from "@/components/crm/d4/d4-state";

/**
 * Sem acesso à tela (403 da consulta principal), no desenho do protótipo (d4-s1.js, Permissões).
 * `to` completa "Você não tem acesso…": "a Tags", "à Inbox", "aos Logs".
 * `card`: embrulha no cartão da D4 (padrão); desligue quando a tela já dá o cartão.
 */
export function D4DeniedState({
  to,
  card = true,
  headingLevel = 2,
}: {
  to: string;
  card?: boolean;
  headingLevel?: D4StateHeadingLevel;
}) {
  const state = (
    <D4State
      kind="denied"
      title={`Você não tem acesso ${to}`}
      text="Seu papel não vê esta tela. Quem pode liberar: um administrador da organização."
      headingLevel={headingLevel}
      actions={
        <Link className="d4-btn" data-variant="ghost" href="/settings/profile">
          Ir para o meu perfil
        </Link>
      }
    />
  );
  return card ? <section className="d4-scard d4-denied">{state}</section> : <div className="d4-denied">{state}</div>;
}
