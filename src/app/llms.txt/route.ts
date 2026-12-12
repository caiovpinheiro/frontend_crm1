import { headers } from "next/headers";

import { LANDING_FAQ } from "@/app/landing-faq";
import { isPublicSiteHost, publicSiteOrigin } from "@/lib/public-site";

/**
 * /llms.txt (proposta comunitária): resumo do produto em Markdown para
 * assistentes de IA. Só no apex público. Mesmo conteúdo factual da landing.
 */
export async function GET() {
  const host = (await headers()).get("host");
  if (!isPublicSiteHost(host)) {
    return new Response("Not found", { status: 404 });
  }
  const origin = publicSiteOrigin();
  const faq = LANDING_FAQ.map((f) => `### ${f.q}\n\n${f.a}`).join("\n\n");

  const body = `# Bwipo

> CRM omnichannel brasileiro com integração oficial à WhatsApp Business Platform (Meta Tech Provider), agentes de IA, automações comerciais, campanhas, pipeline com distribuição automática de leads, telefonia, dashboards, API, webhooks e servidor MCP.

## Páginas

- [Página inicial](${origin}/): visão geral do produto e cadastro gratuito da empresa.
- [Política de privacidade](${origin}/politica-de-privacidade): tratamento de dados pessoais.

## Funcionalidades

- WhatsApp oficial: conexão pela Cloud API via cadastro incorporado da Meta (Embedded Signup), templates aprovados, WhatsApp Flows e ligações pelo WhatsApp.
- Atendimento omnichannel: WhatsApp, Instagram Direct, Facebook Messenger, e-mail e chat para site na mesma inbox, com filas por departamento, transferência, notas internas, respostas rápidas, mensagens agendadas, tabulação, transcrição de áudios e pesquisa de satisfação.
- Agentes de IA: modo automático ou sugestão de resposta, permissões por campo do CRM (ler, citar, atualizar), transcrição de áudio, detecção de insatisfação e transferência para humanos.
- Automações: editor visual de fluxos com mais de 20 gatilhos e mais de 40 ações (mensagens, etapas, tarefas, webhooks, IA, distribuição).
- Campanhas: disparo de templates para segmentos com métricas de envio, entrega, leitura e resposta; campanhas que iniciam automações.
- Pipeline: vários funis, campos personalizados, tags, motivos de perda; distribuição de leads por rodízio ou regras, respeitando status online, pausas e expediente.
- Equipes e telefonia: papéis e permissões por funil e campo, departamentos, unidades, horários de atendimento, softphone integrado, ligações pelo WhatsApp com gravação e chat interno.
- Dashboards: funil por etapa, evolução diária, negócios por origem, ranking de consultores, desempenho por tag, motivos de perda e leads parados.
- Integrações: API REST com tokens, webhooks para eventos do CRM e servidor MCP somente leitura (leads, conversas, métricas, equipe, campanhas).

## Perguntas frequentes

${faq}
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
