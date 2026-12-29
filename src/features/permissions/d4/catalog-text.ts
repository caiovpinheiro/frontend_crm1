/**
 * Textos do catálogo de permissões na nova interface. O servidor manda alguns
 * rótulos com palavra de programador; aqui só o texto muda, nunca a chave.
 */
import type { PermissionsCatalog } from "../types";

type ResourceText = { label?: string; description?: string; actions?: Record<string, string> };

const TEXT: Record<string, ResourceText> = {
  pipeline: { description: "Funis de vendas e suas etapas" },
  conversation: { label: "Conversas" },
  inbox: {
    label: "Filas da Inbox",
    description: "Quais filas da Inbox o papel vê. Para Entrada, ligue também “Assumir conversa livre da fila” em Conversas.",
  },
  automation: { label: "Automações" },
  distribution: { label: "Distribuição", description: "Quem recebe cada novo contato" },
  ai_agent: {
    actions: { edit: "Editar comportamento e conhecimento", publish_break_glass: "Publicar agente mesmo com aviso de problema" },
  },
  task: { label: "Tarefas" },
  product: { actions: { manage_stakeholders: "Gerenciar responsáveis do produto" } },
  inventory: { label: "Estoque", description: "Saldo e movimentos de estoque, vagas e assentos" },
  catalog: {
    label: "Catálogos",
    description: "Grupos de produtos com as mesmas características",
    actions: { edit_capabilities: "Ligar e desligar características", save_as_template: "Salvar catálogo como modelo da organização" },
  },
  job_opening: { label: "Vagas de emprego" },
  demand: {
    label: "Demandas",
    description: "Quadros de pedidos, problemas e melhorias da equipe",
    actions: { view: "Visualizar quadros e cartões", manage_board: "Criar e configurar quadros e fases" },
  },
  org_unit: { label: "Unidades", description: "Filiais da organização" },
  team_chat: {
    description: "Mensagens diretas e grupos entre colegas",
    actions: { create_room: "Abrir conversa direta ou criar grupo" },
  },
  channel: { label: "Canais" },
  email_account: { description: "Caixas de e-mail conectadas ao CRM" },
  template: {
    label: "Modelos de mensagem",
    actions: {
      view: "Visualizar modelos",
      create: "Criar modelo",
      edit: "Editar modelo",
      delete: "Excluir modelo",
      submit_meta: "Enviar para aprovação do WhatsApp",
    },
  },
  whatsapp_group: { label: "Grupos do WhatsApp", description: "Só aparecem com um WhatsApp conectado por QR Code" },
  api_token: {
    label: "Chaves de acesso para integrações",
    description: "Cada chave tem as mesmas permissões de quem a criou. Conceda com cuidado.",
    actions: { manage: "Criar, listar e revogar as próprias chaves" },
  },
  mcp: {
    label: "Assistentes de IA conectados",
    description: "Conectar ChatGPT, Claude e outros assistentes à própria conta, só para leitura",
    actions: { manage: "Ativar na organização, definir o que é permitido e revogar conexões" },
  },
  nav: { label: "Menu lateral", actions: { email: "E-mail" } },
};

/** Descrição nova do servidor que ainda não tem texto aqui e fala de código. */
const TECHNICAL = /[`_*]|\b(ADMIN|MANAGER|MEMBER|API|MCP|IMAP|SMTP|PRD|tenant|role|permission|legado)\b/;

export function friendlyCatalog(catalog: PermissionsCatalog): PermissionsCatalog {
  return {
    ...catalog,
    resources: catalog.resources.map((r) => {
      const t = TEXT[r.resource];
      const description = t?.description ?? (r.description && !TECHNICAL.test(r.description) ? r.description : undefined);
      return {
        ...r,
        label: t?.label ?? r.label,
        description,
        actions: r.actions.map((a) => ({ ...a, label: t?.actions?.[a.action] ?? a.label })),
      };
    }),
  };
}
