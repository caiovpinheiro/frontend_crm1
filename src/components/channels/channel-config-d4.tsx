"use client";

import type { ComponentProps, ReactNode } from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { useState } from "react";

import { D4Field, D4Input } from "@/components/crm/d4";
import { ChannelGreetingPendingD4, ChannelTeamPendingD4 } from "./channel-pending-d4";

/**
 * Configurar canal (protótipo d4-s2.js `configDialog`): Nome do canal, Equipe padrão e
 * Saudação automática vêm primeiro; o resto do que o CRM configura vem depois.
 * `greeting` troca a saudação desligada pela que o canal tem de verdade (Webchat).
 */
export function ChannelConfigTopD4({
  id,
  name,
  onName,
  greeting,
}: {
  id: string;
  name: string;
  onName: (value: string) => void;
  greeting?: ReactNode;
}) {
  return (
    <>
      <D4Field id={id} label="Nome do canal">
        <D4Input value={name} autoComplete="off" onChange={(e) => onName(e.target.value)} />
      </D4Field>
      <ChannelTeamPendingD4 id={`${id}-team`} hint="Conversas novas deste canal entram na fila desta equipe." />
      {greeting ?? <ChannelGreetingPendingD4 />}
    </>
  );
}

/** Grupo de campos com título curto e, se houver, uma frase e ações ao lado. */
export function ChannelConfigGroupD4({
  title,
  text,
  actions,
  children,
}: {
  title: string;
  text?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="d4-cj-cfgsec">
      <div className="d4-cj-cfghead">
        <div className="d4-cj-cfgt">
          <h3>{title}</h3>
          {text ? <p className="d4-meta">{text}</p> : null}
        </div>
        {actions ? <div className="d4-cj-cfgacts">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** Campo de segredo: escondido, com "Mostrar". Os gerenciadores de senha não preenchem aqui. */
export function ChannelSecretD4({
  id,
  label,
  hint,
  what,
  ...props
}: { id: string; label: string; hint?: ReactNode; what: string } & Omit<ComponentProps<typeof D4Input>, "id" | "type">) {
  const [shown, setShown] = useState(false);
  return (
    <D4Field id={id} label={label} hint={hint}>
      <div className="d4-cj-secret">
        <D4Input
          {...props}
          type={shown ? "text" : "password"}
          autoComplete="new-password"
          data-1p-ignore
          data-lpignore="true"
          data-form-type="other"
          spellCheck={false}
        />
        <D4Tip>
          <button
            type="button"
            className="d4-btn d4-cj-btn-soft"
            data-variant="icon"
            aria-label={shown ? `Ocultar ${what}` : `Mostrar ${what}`}
            title={shown ? "Ocultar" : "Mostrar"}
            onClick={() => setShown((v) => !v)}
          >
            {shown ? <IconEyeOff aria-hidden /> : <IconEye aria-hidden />}
          </button>
        </D4Tip>
      </div>
    </D4Field>
  );
}
