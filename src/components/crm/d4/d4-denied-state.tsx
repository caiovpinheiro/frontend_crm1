import Link from "next/link";
import { IconKey } from "@tabler/icons-react";

import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4State, type D4StateHeadingLevel } from "@/components/crm/d4/d4-state";

const ASK_PENDING = "Dado pendente: o CRM ainda não envia pedidos de acesso. Fale com um administrador.";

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
        <>
          <span className="d4-ask">
            <button type="button" className="d4-btn" disabled title={ASK_PENDING}>
              <IconKey aria-hidden />
              Pedir acesso
            </button>
            <D4PendingBadge title={ASK_PENDING} />
          </span>
          <Link className="d4-btn" data-variant="ghost" href="/settings/profile">
            Ir para o meu perfil
          </Link>
        </>
      }
    />
  );
  return card ? <section className="d4-scard d4-denied">{state}</section> : <div className="d4-denied">{state}</div>;
}
