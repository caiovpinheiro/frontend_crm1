import type { ComponentType } from "react"
import {
  IconArchive,
  IconArrowForwardUp,
  IconCalendarTime,
  IconCircleCheck,
  IconCornerUpLeft,
  IconFlag,
  IconForms,
  IconHash,
  IconHelpCircle,
  IconLayoutKanban,
  IconListCheck,
  IconMessageChatbot,
  IconPackage,
  IconRobot,
  IconSquareCheck,
  IconTemplate,
  IconUserCircle,
  IconWebhook,
} from "@tabler/icons-react"

type StepIcon = ComponentType<{ className?: string; strokeWidth?: number }>

/** Ícones do protótipo da nova interface (d4-fx.js `def(...)`) onde diferem dos da clássica. */
export const D4_STEP_ICONS: Record<string, StepIcon> = {
  move_stage: IconLayoutKanban,
  consume_stock: IconArchive,
  send_whatsapp_template: IconTemplate,
  send_whatsapp_interactive: IconSquareCheck,
  send_whatsapp_flow: IconForms,
  send_product: IconPackage,
  question: IconHelpCircle,
  set_variable: IconHash,
  goto: IconCornerUpLeft,
  transfer_automation: IconArrowForwardUp,
  tabulate_conversation: IconListCheck,
  business_hours: IconCalendarTime,
  check_agent_status: IconUserCircle,
  transfer_to_ai_agent: IconRobot,
  ask_ai_agent: IconMessageChatbot,
  webhook: IconWebhook,
  finish: IconFlag,
  stop_automation: IconFlag,
  finish_conversation: IconCircleCheck,
}


/** Textos dos passos com acento (protótipo d4-fx.js); a clássica segue com `stepDescription`. */
export const D4_STEP_DESC: Record<string, string> = {
  send_company_group: "Envia no grupo de WhatsApp da empresa (número QR do grupo).",
  move_stage: "Move o negócio para outra etapa do funil.",
  mark_deal_won: "Marca o negócio como ganho no funil escolhido.",
  mark_deal_lost: "Marca o negócio como perdido, com motivo do funil escolhido.",
  assign_owner: "Atribui um responsável ao contato/negócio.",
  restore_attendance: "Devolve (ou remove) o agente e o departamento de antes da transferência.",
  create_activity: "Cria uma tarefa, ligação ou reunião.",
  send_whatsapp_media: "Envia imagem, vídeo ou documento.",
  send_whatsapp_interactive: "Envia botões interativos para o contato escolher.",
  send_whatsapp_list: "Envia um menu em lista (até 10 opções) pelo WhatsApp.",
  send_product: "Envia um produto do catálogo com texto e parâmetros personalizáveis.",
  delay: "Aguarda um intervalo de tempo antes do próximo passo.",
  condition: "Define uma regra com saídas Sim/Não.",
  round_robin: "Escolhe qual caminho seguir em rodízio circular entre execuções — não atribui agente.",
  question: "Faz uma pergunta com opções de resposta.",
  set_variable: "Cria ou atualiza uma variável do fluxo.",
  transfer_automation: "Transfere o contato para outra automação.",
  create_deal: "Cria um novo negócio para o contato.",
  transfer_to_ai_agent: "Transfere para um agente IA. O classificador de tabulação só age se houve atendimento.",
  ask_ai_agent: "Consulta um agente de IA e salva a resposta em variável.",
  tabulate_conversation: "Grava o motivo de encerramento da conversa e, por padrão, já encerra.",
  business_hours: "Decide com base no horário de atendimento.",
  check_agent_status: "Verifica se o responsável da conversa está online.",
}

/** Ordem e grupos do modal "O que deseja automatizar?" no protótipo; extras do CRM ficam no fim do grupo. */
export const D4_PICK_GROUPS: { title: string; items: string[] }[] = [
  { title: "Mensagens", items: ["send_whatsapp_message", "send_whatsapp_template", "send_whatsapp_media", "send_whatsapp_interactive", "send_whatsapp_list", "send_whatsapp_flow", "send_product", "send_company_group"] },
  { title: "Salesbot", items: ["question", "wait_for_reply", "wait_for_document", "closing_protocol", "set_variable", "goto", "transfer_automation", "tabulate_conversation", "finish_conversation", "finish"] },
  { title: "Ações", items: ["send_email", "move_stage", "mark_deal_won", "mark_deal_lost", "assign_owner", "transfer_department", "add_tag", "remove_tag", "update_field", "create_activity", "create_conversation_note", "update_lead_score", "execute_distribution", "create_deal", "consume_stock", "restore_attendance"] },
  { title: "Lógica", items: ["delay", "condition", "round_robin", "business_hours", "check_agent_status"] },
  { title: "Integrações", items: ["webhook"] },
  { title: "IA", items: ["transfer_to_ai_agent", "ask_ai_agent"] },
]
