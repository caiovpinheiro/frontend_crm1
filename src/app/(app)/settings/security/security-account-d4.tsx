"use client";

import { useState } from "react";

import { IconDeviceMobile, IconLogout } from "@tabler/icons-react";

import { D4SettingsCard } from "@/components/crm/d4";
import { PasswordCard, useRevokeSessions } from "@/components/profile/password-card";

/**
 * Segurança da conta na nova interface (protótipo d4-s1.js `MAIN.seguranca`):
 * Senha (o mesmo cartão do Perfil, com as mesmas chamadas) e Sessões.
 */
export function SecurityAccountD4() {
  const revoke = useRevokeSessions();
  // Mesmo comportamento do antigo cartão "Senha e acesso" do Perfil: por padrão esta sessão continua.
  const [keepCurrent, setKeepCurrent] = useState(true);
  return (
    <div className="d4-cj-stack">
      <PasswordCard d4Layout="security" />

      <D4SettingsCard
        className="d4-cj-fullact"
        icon={IconDeviceMobile}
        title="Sessões ativas"
        meta="Encerra os acessos abertos em outros navegadores e aparelhos"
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
        foot={<span className="d4-meta">Não reconhece um acesso? Saia de todas e troque a senha em seguida.</span>}
      >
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
