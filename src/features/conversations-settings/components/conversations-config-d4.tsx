"use client";

import * as React from "react";
import Link from "next/link";
import {
  IconArrowRight,
  IconCircleCheck,
  IconMail,
  IconMicrophone,
  IconShieldCheck,
  IconSignature,
  IconUsers,
} from "@tabler/icons-react";

import { D4Select, D4SettingsCard, D4Switch } from "@/components/crm/d4";
import type { InboxSettings } from "../hooks/use-inbox-settings";

function Row({ title, text, control, wrap }: { title: string; text: string; control: React.ReactNode; wrap?: boolean }) {
  return (
    <li className="d4-sopt" data-d4-wrap={wrap || undefined}>
      <div className="d4-sopt-t">
        <span className="d4-sopt-title">{title}</span>
        <span className="d4-meta">{text}</span>
      </div>
      <div className="d4-sopt-c">{control}</div>
    </li>
  );
}

/**
 * "Configurações" de Conversas na nova interface. O protótipo não tem esta
 * tela: segue o cartão com opções de Notificações (d4-s1.js). Mesmas chaves e
 * mesmas regras de desligar da tela atual.
 */
export function ConversationsConfigD4({
  settings,
  busy,
  save,
  onOpenAgents,
}: {
  settings: InboxSettings;
  busy: boolean;
  save: (key: keyof InboxSettings, value: string | boolean) => void;
  /** Permissões por atendente: linha do último cartão, junto das permissões de mensageria. */
  onOpenAgents?: () => void;
}) {
  const toggle = (key: keyof InboxSettings, title: string, text: string, disabled = busy) => (
    <Row
      title={title}
      text={text}
      control={<D4Switch checked={Boolean(settings[key])} onCheckedChange={(v) => save(key, v)} disabled={disabled} aria-label={title} />}
    />
  );
  const select = (
    key: keyof InboxSettings,
    title: string,
    text: string,
    options: { value: string; label: string }[],
    disabled = busy,
  ) => (
    <Row
      wrap
      title={title}
      text={text}
      control={
        <D4Select
          aria-label={title}
          className="d4-s1-select"
          options={options}
          value={String(settings[key])}
          onValueChange={(v) => save(key, v)}
          disabled={disabled}
        />
      }
    />
  );
  const noSignature = !settings.agentSignatureEnabled || busy;

  return (
    <div className="d4-s1-stack">
      <D4SettingsCard
        icon={IconSignature}
        title="Assinatura do agente"
        meta="Nome do atendente nas mensagens enviadas"
      >
        <ul className="d4-s1-opts">
          {toggle("agentSignatureEnabled", "Permitir assinatura", "Agentes podem assinar mensagens enviadas com seu nome, habilitado ou desabilitado individualmente ao escrever.")}
          {toggle("agentSignatureEditable", "Permitir edição da assinatura", "Agentes podem personalizar o texto da assinatura. Quando desativado, somente o nome do perfil é utilizado.", noSignature)}
          {toggle("requireSignature", "Assinatura obrigatória", "Exige que todos os atendentes utilizem assinatura ao enviar mensagens.", noSignature)}
        </ul>
      </D4SettingsCard>

      <D4SettingsCard icon={IconCircleCheck} title="Finalização de conversa" meta="O que acontece quando o atendimento é encerrado">
        <ul className="d4-s1-opts">
          {toggle("keepAgentOnEnd", "Manter atendente ao finalizar", "O atendente permanece vinculado à conversa mesmo após ela ser finalizada.")}
          {toggle("keepDepartmentOnEnd", "Manter departamento ao finalizar", "O departamento permanece vinculado à conversa mesmo após ela ser finalizada.")}
          {toggle("closingProtocolEnabled", "Protocolo de encerramento", "Quando o cliente para de responder, começa o encerramento do atendimento. Se ele escrever de novo, a IA lê a conversa e decide entre encerrar e devolver para o atendimento. Vale nas automações com o passo Protocolo de encerramento.")}
          {toggle("showResolveInFunnel", "Encerrar e reabrir no Kanban e no Flow", "Exibe o botão de Encerrar/Reabrir conversa, ao lado do número da conversa, quando o chat é aberto pelo Kanban ou pelo Flow. Desligado, só dá para encerrar e reabrir pela inbox.")}
          {select("returnToPreviousAgent", "Volta ao atendente anterior", "Quando uma automação encerrou o atendimento anterior nas últimas 24 h e o cliente escreve de novo.", [
            { value: "new_ticket", label: "Até alguém assumir" },
            { value: "always", label: "A cada mensagem" },
            { value: "off", label: "Não devolver" },
          ])}
        </ul>
      </D4SettingsCard>

      <D4SettingsCard icon={IconMicrophone} title="Transcrição de áudio" meta="Texto das mensagens de áudio">
        <ul className="d4-s1-opts">
          {select("audioTranscription", "Transcrição automática", "Define quando as mensagens de áudio serão transcritas automaticamente.", [
            { value: "none", label: "Desativado" },
            { value: "all", label: "Sempre" },
            { value: "on_demand", label: "Sob demanda" },
          ])}
          {select(
            "transcriptionLanguage",
            "Idioma da transcrição",
            "Idioma utilizado pelo motor de transcrição de áudio.",
            [
              { value: "pt-BR", label: "Português (BR)" },
              { value: "en-US", label: "English (US)" },
              { value: "es-ES", label: "Español (ES)" },
            ],
            settings.audioTranscription === "none" || busy,
          )}
        </ul>
      </D4SettingsCard>

      <D4SettingsCard icon={IconMail} title="Sinalização nos cards" meta="Avisos nos cards do funil e da inbox">
        <ul className="d4-s1-opts">
          {toggle("showInboundSignal", "Sinalizar mensagens recebidas", "Mostra a barra lilás «aguardando resposta» nos cards do funil e da inbox quando a última mensagem veio do cliente.")}
          {toggle("countAgentReplyAsAnswered", "Contar resposta de agente/automação", "Quando ligado, mensagens enviadas por automação ou IA atualizam a última direção da conversa e contam como respondidas nos filtros da inbox (Aguardando/Respondidas) e do funil — como se fossem de um atendente humano.")}
        </ul>
      </D4SettingsCard>

      <D4SettingsCard
        icon={IconShieldCheck}
        title="Permissões de mensageria"
        meta="Conversas, canais, templates e campanhas ficam em Configurações › Permissões."
        actions={
          <Link href="/settings/permissions?tab=roles" className="d4-btn">
            <span>Gerenciar permissões</span>
            <IconArrowRight aria-hidden />
          </Link>
        }
      >
        {onOpenAgents ? (
          <ul className="d4-s1-opts">
            <Row
              wrap
              title="Permissões por atendente"
              text="O que cada atendente vê e pode fazer nas conversas."
              control={
                <button type="button" className="d4-btn d4-s1-open" onClick={onOpenAgents}>
                  <IconUsers aria-hidden />
                  <span>Abrir permissões</span>
                </button>
              }
            />
          </ul>
        ) : null}
      </D4SettingsCard>
    </div>
  );
}
