"use client";

import { useState } from "react";

import {
  IconAlertTriangle,
  IconClockPause,
  IconDeviceMobile,
  IconLogout,
  IconShieldCheck,
} from "@tabler/icons-react";

import { D4Badge, D4Callout, D4SettingsCard } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { PasswordCard, useRevokeSessions } from "@/components/profile/password-card";

/** Título dos controles que o backend ainda não oferece (decisão 1 do coordenador). */
const PENDENTE_2FA = "Dado pendente: a verificação em duas etapas ainda não está disponível.";

function PendingBadge() {
  return (
    <span className="d4-cj-pendbadge" title={PENDENTE_2FA}>
      <D4Badge tone="warning" className="d4-pend" icon={<IconClockPause aria-hidden />}>
        Dado pendente
      </D4Badge>
    </span>
  );
}

/**
 * Segurança da conta na nova interface (protótipo d4-s1.js `MAIN.seguranca`):
 * Senha (o mesmo cartão do Perfil, com as mesmas chamadas), Verificação em duas
 * etapas com os códigos de recuperação e Sessões ativas. O que o backend não
 * tem aparece no lugar do protótipo, desligado e marcado "Dado pendente" —
 * nunca um estado inventado (como "2FA ativada").
 */
export function SecurityAccountD4() {
  const revoke = useRevokeSessions();
  // Mesmo comportamento do antigo cartão "Senha e acesso" do Perfil: por padrão esta sessão continua.
  const [keepCurrent, setKeepCurrent] = useState(true);
  return (
    <div className="d4-cj-stack">
      <PasswordCard d4Layout="security" />

      <D4SettingsCard
        className="d4-cj-badgecard"
        icon={IconShieldCheck}
        title="Verificação em duas etapas"
        meta="Além da senha, um código do seu celular a cada novo acesso"
        actions={<PendingBadge />}
      >
        <D4Callout
          tone="warning"
          icon={IconAlertTriangle}
          title="Sua conta está protegida só pela senha"
          actions={
            <span title={PENDENTE_2FA}>
              <button type="button" className="d4-btn d4-btn-primary" disabled data-d4-pending="" aria-label={`Ativar agora (${PENDENTE_2FA})`}>
                Ativar agora
              </button>
            </span>
          }
        >
          Com a verificação em duas etapas, ninguém entra só com a senha.
        </D4Callout>
        {/* Códigos de recuperação: no protótipo só aparecem com a verificação ativada. */}
      </D4SettingsCard>

      <D4SettingsCard
        className="d4-cj-fullact"
        icon={IconDeviceMobile}
        title="Sessões ativas"
        meta="Onde a sua conta está aberta agora"
        actions={
          // O CRM já encerra as outras sessões (POST /api/me/sessions/revoke-all); esta continua.
          <button
            type="button"
            className="d4-btn d4-cj-btn-soft"
            data-tone={keepCurrent ? undefined : "danger"}
            disabled={revoke.pending}
            onClick={() => void revoke.ask(keepCurrent)}
          >
            <IconLogout aria-hidden />
            <span>Sair de todas</span>
          </button>
        }
        foot={<span className="d4-meta">Não reconhece um acesso? Saia dele e troque a senha em seguida.</span>}
      >
        <D4Callout
          tone="info"
          icon={IconDeviceMobile}
          title={
            <>
              Lista de sessões <D4PendingBadge title="Dado pendente: a lista de sessões ainda não está disponível." />
            </>
          }
          role="note"
        >
          Ainda não dá para ver onde a sua conta está aberta. “Sair de todas” já encerra as sessões abertas em outros
          navegadores e aparelhos.
        </D4Callout>
        <div className="d4-sopt">
          <div className="d4-sopt-t">
            <span className="d4-sopt-title" id="d4-sess-keep">
              Manter este dispositivo conectado
            </span>
            <span className="d4-meta">Desligado, “Sair de todas” encerra também esta sessão.</span>
          </div>
          <div className="d4-sopt-c">
            <button
              type="button"
              role="switch"
              className="d4-sw"
              aria-checked={keepCurrent}
              aria-labelledby="d4-sess-keep"
              disabled={revoke.pending}
              onClick={() => setKeepCurrent((v) => !v)}
            />
          </div>
        </div>
        {revoke.dialog}
      </D4SettingsCard>
    </div>
  );
}
