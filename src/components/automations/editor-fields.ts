/**
 * Esquema declarativo dos campos de edição inline por tipo de ação.
 * Fonte única dos campos, em formato de dados (o antigo painel modal
 * `step-config-panel.tsx` foi removido), para o renderizador inline montar
 * a UI sem 29 blocos JSX à mão.
 */
import type { Opt } from "./editor-data"
import { PRODUCT_VARIABLE_FIELDS } from "@/lib/internal-template-variables"

export type SourceKey =
  | "stage"
  | "owner"
  | "department"
  | "pipeline"
  | "aiAgentId"
  | "aiAgentUserId"
  | "template"
  | "publishedFlow"
  | "flowOrTemplate"
  | "automation"

type Common = {
  key: string
  label: string
  placeholder?: string
  hint?: string
  optional?: boolean
}

export type EditorField =
  | (Common & { kind: "text"; variables?: boolean })
  | (Common & { kind: "media" })
  | (Common & { kind: "tag" })
  | (Common & { kind: "textarea" })
  | (Common & { kind: "number"; min?: number; step?: number; suffix?: string })
  | (Common & { kind: "select"; options: Opt[]; allowEmpty?: boolean })
  /** Liga/desliga: grava `true`/`false` em `config[key]` (ausente = false). */
  | (Common & { kind: "checkbox" })
  | (Common & { kind: "source"; source: SourceKey })
  | (Common & { kind: "departmentMulti" })
  /** Modo do passo Executar distribuição; vazio mostra o padrão real da org. */
  | (Common & { kind: "distributionMode" })
  /** Select de motivo de perda dinâmico, dependente de `config.pipelineId`. */
  | (Common & { kind: "pipelineLossReason" })
  | (Common & { kind: "step" })
  | (Common & { kind: "duration" })
  | (Common & { kind: "delay" })
  | (Common & { kind: "hours" })
  | { kind: "info"; text: string }
  | { kind: "updateField" }
  | { kind: "templatePreview" }
  /** Seletor de canal (WhatsApp/e-mail) — só aparece com 2+ canais conectados. */
  | { kind: "channelPicker" }
  /** Construtor visual completo do step webhook (URL, método, headers, body). */
  | { kind: "webhookConfig" }
  /** Seletor de produto (+ preço/canal) do passo send_product. */
  | { kind: "sendProductConfig" }
  /** Empresa, grupo(s), conteúdo e assinatura do passo send_company_group. */
  | { kind: "companyGroupConfig" }
  /** Departamento + motivo (folha) do passo tabulate_conversation. */
  | { kind: "tabulationPicker" }
  // `Common` e não `{ key: string }`: todas as entradas passam `label`, e o
  // renderizador inline lê `field.label` no cabeçalho do construtor.
  | (Common & { kind: "builder"; builder: "buttons" | "buttonsTitle" | "listRows" | "condition" | "schedule" | "headers" })

const ACTIVITY_TYPES: Opt[] = [
  { value: "TASK", label: "Tarefa" },
  { value: "CALL", label: "Ligação" },
  { value: "MEETING", label: "Reunião" },
  { value: "EMAIL", label: "E-mail" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "NOTE", label: "Nota" },
  { value: "OTHER", label: "Outro" },
]
const MEDIA_TYPES: Opt[] = [
  { value: "image", label: "Imagem" },
  { value: "video", label: "Vídeo" },
  { value: "audio", label: "Áudio" },
  { value: "document", label: "Documento" },
]
const TARGET_OPTS: Opt[] = [
  { value: "deal", label: "Negócio" },
  { value: "contact", label: "Contato" },
]
// Opções próprias do assign_owner (não compartilhadas com transfer_to_ai_agent,
// que ainda não implementa "both" no backend).
const ASSIGN_TARGET_OPTS: Opt[] = [
  { value: "deal", label: "Negócio" },
  { value: "contact", label: "Contato" },
  { value: "both", label: "Ambos" },
]
// Passo "Devolver atendimento" (restore_attendance).
const RESTORE_MODE_OPTS: Opt[] = [
  { value: "previous", label: "Voltar ao anterior" },
  { value: "clear", label: "Remover" },
  { value: "keep", label: "Manter como está" },
]
const RESTORE_NOT_FOUND_OPTS: Opt[] = [
  { value: "keep", label: "Manter como está" },
  { value: "clear", label: "Remover" },
]
const RESTORE_REOPEN_OPTS: Opt[] = [
  { value: "no", label: "Não reabrir (vale para o próximo atendimento)" },
  { value: "yes", label: "Reabrir com o resultado" },
]
const TIMEOUT_ACTIONS: Opt[] = [
  { value: "continue", label: "Continuar fluxo" },
  { value: "stop", label: "Encerrar" },
  { value: "retry", label: "Repetir pergunta" },
  { value: "goto", label: "Ir para passo" },
]
const FAILURE_ACTIONS: Opt[] = [
  { value: "stop", label: "Encerrar automação" },
  { value: "goto", label: "Ir para passo" },
]
const META_FAILURE_FIELDS: EditorField[] = [
  {
    kind: "select",
    key: "failureAction",
    label: "Se falhar ao enviar",
    options: FAILURE_ACTIONS,
  },
  { kind: "step", key: "failureGotoStepId", label: "Ir para (na falha)", optional: true },
]

export const STEP_FIELDS: Record<string, EditorField[]> = {
  // Saídas "Próximo passo" / "Caso ocorrer erro no envio" ficam no card.
  send_company_group: [{ kind: "companyGroupConfig" }],
  send_email: [
    { kind: "channelPicker" },
    {
      kind: "text",
      key: "to",
      label: "Para",
      placeholder: "Vazio = e-mail do contato · aceita {{campo}}",
      optional: true,
    },
    { kind: "text", key: "subject", label: "Assunto" },
    { kind: "textarea", key: "body", label: "Corpo" },
  ],
  move_stage: [{ kind: "source", source: "stage", key: "stageId", label: "Mover para estágio" }],
  mark_deal_won: [
    { kind: "source", source: "pipeline", key: "pipelineId", label: "Funil" },
  ],
  mark_deal_lost: [
    { kind: "source", source: "pipeline", key: "pipelineId", label: "Funil" },
    { kind: "pipelineLossReason", key: "lostReason", label: "Motivo da perda" },
  ],
  assign_owner: [
    { kind: "source", source: "owner", key: "userId", label: "Responsável" },
    { kind: "select", key: "target", label: "Aplicar em", options: ASSIGN_TARGET_OPTS },
  ],
  // Sem esta entrada o canvas não monta o seletor — o bloco ficava só com
  // "Selecionar departamento" (o antigo StepConfigPanel foi removido).
  transfer_department: [
    { kind: "source", source: "department", key: "departmentId", label: "Departamento de destino" },
  ],
  restore_attendance: [
    {
      kind: "info",
      text: "“Anterior” = quem atendia e o departamento de antes da última transferência (pelo histórico da conversa). Use no gatilho “Conversa encerrada” filtrado pelo departamento que devolve.",
    },
    { kind: "select", key: "agentMode", label: "Agente", options: RESTORE_MODE_OPTS },
    { kind: "select", key: "departmentMode", label: "Departamento", options: RESTORE_MODE_OPTS },
    { kind: "select", key: "notFound", label: "Sem anterior no histórico", options: RESTORE_NOT_FOUND_OPTS },
    { kind: "select", key: "reopen", label: "Conversa encerrada", options: RESTORE_REOPEN_OPTS },
  ],
  add_tag: [{ kind: "tag", key: "tagName", label: "Nome da tag" }],
  remove_tag: [{ kind: "tag", key: "tagName", label: "Nome da tag" }],
  update_field: [{ kind: "updateField" }],
  create_activity: [
    { kind: "select", key: "type", label: "Tipo", options: ACTIVITY_TYPES },
    { kind: "text", key: "title", label: "Título" },
    { kind: "textarea", key: "description", label: "Descrição", optional: true },
  ],
  create_conversation_note: [
    {
      kind: "textarea",
      key: "content",
      label: "Nota",
      hint: "Aparece como nota interna na conversa. Não é enviada ao cliente. Use {{campo}} para variáveis.",
    },
  ],
  send_whatsapp_message: [
    { kind: "channelPicker" },
    { kind: "textarea", key: "content", label: "Conteúdo da mensagem", hint: "Use {{campo}} para variáveis." },
    {
      kind: "select",
      key: "sendAs",
      label: "Enviar como",
      options: [
        { value: "bot", label: "Bot (automação)" },
        { value: "assignee", label: "Responsável da conversa" },
      ],
      hint: "Responsável = 1ª resposta do consultor.",
    },
    { kind: "source", source: "template", key: "fallbackTemplateName", label: "Template fallback (sessão expirada)", optional: true },
    { kind: "duration", key: "timeoutMs", label: "Sem resposta em" },
    {
      kind: "select",
      key: "timeoutAction",
      label: "Se ninguém responder",
      options: [
        { value: "continue", label: "Continuar fluxo (próximo passo)" },
        { value: "stop", label: "Encerrar automação" },
        { value: "goto", label: "Ir para passo" },
      ],
    },
    { kind: "step", key: "timeoutGotoStepId", label: "Ir para (no timeout)", optional: true },
    ...META_FAILURE_FIELDS,
  ],
  send_whatsapp_template: [
    { kind: "channelPicker" },
    { kind: "source", source: "template", key: "templateName", label: "Template" },
    { kind: "templatePreview" },
    { kind: "duration", key: "timeoutMs", label: "Sem resposta em" },
    {
      kind: "select",
      key: "timeoutAction",
      label: "Se ninguém responder",
      options: [
        { value: "continue", label: "Continuar fluxo (próximo passo)" },
        { value: "stop", label: "Encerrar automação" },
        { value: "goto", label: "Ir para passo" },
      ],
    },
    { kind: "step", key: "timeoutGotoStepId", label: "Ir para (no timeout)", optional: true },
    ...META_FAILURE_FIELDS,
  ],
  send_whatsapp_media: [
    { kind: "channelPicker" },
    { kind: "select", key: "mediaType", label: "Tipo de mídia", options: MEDIA_TYPES },
    { kind: "media", key: "mediaUrl", label: "Arquivo" },
    { kind: "text", key: "caption", label: "Legenda", optional: true },
    ...META_FAILURE_FIELDS,
  ],
  // Sem esta entrada o canvas não monta o seletor (a edição é inline via
  // STEP_FIELDS; o antigo StepConfigPanel foi removido).
  send_product: [
    { kind: "channelPicker" },
    { kind: "sendProductConfig" },
    {
      kind: "textarea",
      key: "content",
      label: "Mensagem (opcional)",
      optional: true,
      hint: "Use {{produto.nome}}, {{produto.preco}}, {{produto.canal}}. Vazio = resumo padrão.",
      placeholder: "Olá! Separei este produto: {{produto.nome}} por {{produto.preco}}.",
    },
  ],
  send_whatsapp_interactive: [
    { kind: "channelPicker" },
    { kind: "textarea", key: "body", label: "Texto da mensagem" },
    { kind: "text", key: "header", label: "Cabeçalho", optional: true, placeholder: "Título acima da mensagem" },
    { kind: "text", key: "footer", label: "Rodapé", optional: true, placeholder: "Texto abaixo da mensagem" },
    { kind: "builder", builder: "buttonsTitle", key: "buttons", label: "Opções (até 3 = botões, 4–10 = lista)" },
    { kind: "step", key: "elseGotoStepId", label: "Se resposta não bater → ir para", optional: true },
    {
      kind: "select",
      key: "onNonText",
      label: "Mídia / mensagem sem texto",
      optional: true,
      options: [
        { value: "stay", label: "Permanecer no passo (não reenviar menu)" },
        { value: "else", label: "Tratar como resposta que não bateu" },
      ],
    },
    { kind: "text", key: "saveToVariable", label: "Salvar resposta em variável", optional: true, placeholder: "ex.: resposta" },
    { kind: "duration", key: "timeoutMs", label: "Sem resposta em" },
    {
      kind: "select",
      key: "timeoutAction",
      label: "Se ninguém responder",
      options: [
        { value: "continue", label: "Continuar fluxo (próximo passo)" },
        { value: "stop", label: "Encerrar automação" },
        { value: "goto", label: "Ir para passo" },
      ],
    },
    { kind: "step", key: "timeoutGotoStepId", label: "Ir para (no timeout)", optional: true },
    ...META_FAILURE_FIELDS,
  ],
  send_whatsapp_flow: [
    { kind: "channelPicker" },
    {
      kind: "source",
      source: "flowOrTemplate",
      key: "flowDefinitionId",
      label: "Formulário",
      hint: "Flow publicado entra na janela de 24h. Fora dela, escolha um template aprovado com botão Flow.",
    },
    {
      kind: "textarea",
      key: "body",
      label: "Texto da mensagem",
      optional: true,
      placeholder: "Preencha o formulário",
      hint: "Vazio = usa o nome do formulário.",
    },
    {
      kind: "text",
      key: "flowCta",
      label: "Texto do botão",
      placeholder: "Abrir formulário",
      hint: "Máx. 20 caracteres, sem emoji (limite da Meta).",
    },
    { kind: "text", key: "header", label: "Cabeçalho", optional: true, placeholder: "Título acima da mensagem" },
    { kind: "text", key: "footer", label: "Rodapé", optional: true, placeholder: "Texto abaixo da mensagem" },
    { kind: "text", key: "saveToVariable", label: "Salvar resposta em variável", optional: true, placeholder: "ex.: formulario" },
    { kind: "duration", key: "timeoutMs", label: "Sem resposta em" },
    {
      kind: "select",
      key: "timeoutAction",
      label: "Se ninguém responder",
      options: [
        { value: "continue", label: "Continuar fluxo (próximo passo)" },
        { value: "stop", label: "Encerrar automação" },
        { value: "goto", label: "Ir para passo" },
      ],
    },
    { kind: "step", key: "timeoutGotoStepId", label: "Ir para (no timeout)", optional: true },
    ...META_FAILURE_FIELDS,
  ],
  send_whatsapp_list: [
    { kind: "channelPicker" },
    { kind: "textarea", key: "body", label: "Texto da mensagem" },
    {
      kind: "text",
      key: "button",
      label: "Botão que abre a lista",
      placeholder: "Ver opções",
      hint: "Máx. 20 caracteres (limite da Meta).",
      variables: true,
    },
    {
      kind: "text",
      key: "sectionTitle",
      label: "Título da seção",
      optional: true,
      placeholder: "Opções",
      variables: true,
    },
    { kind: "text", key: "header", label: "Cabeçalho", optional: true, variables: true },
    { kind: "text", key: "footer", label: "Rodapé", optional: true, variables: true },
    {
      kind: "builder",
      builder: "listRows",
      key: "rows",
      label: "Itens da lista (máx. 10)",
    },
    { kind: "step", key: "elseGotoStepId", label: "Se resposta não bater → ir para", optional: true },
    {
      kind: "select",
      key: "onNonText",
      label: "Mídia / mensagem sem texto",
      optional: true,
      options: [
        { value: "stay", label: "Permanecer no passo (não reenviar menu)" },
        { value: "else", label: "Tratar como resposta que não bateu" },
      ],
    },
    { kind: "text", key: "saveToVariable", label: "Salvar resposta em variável", optional: true },
    { kind: "duration", key: "timeoutMs", label: "Sem resposta em" },
    {
      kind: "select",
      key: "timeoutAction",
      label: "Se ninguém responder",
      options: [
        { value: "continue", label: "Continuar fluxo (próximo passo)" },
        { value: "stop", label: "Encerrar automação" },
        { value: "goto", label: "Ir para passo" },
      ],
    },
    { kind: "step", key: "timeoutGotoStepId", label: "Ir para (no timeout)", optional: true },
    ...META_FAILURE_FIELDS,
  ],
  // Construtor visual (WebhookStepConfig) — parâmetros + catálogo de
  // variáveis. O STEP_FIELDS antigo só tinha textarea JSON e escondeu
  // o builder quando o canvas migrou pra edição inline.
  webhook: [{ kind: "webhookConfig" }],
  delay: [{ kind: "delay", key: "ms", label: "Duração" }],
  condition: [{ kind: "builder", builder: "condition", key: "branches", label: "Condições" }],
  update_lead_score: [{ kind: "info", text: "Recalcula o Lead Score do contato no contexto. Sem configuração." }],
  question: [
    { kind: "channelPicker" },
    { kind: "textarea", key: "message", label: "Mensagem enviada ao lead" },
    { kind: "builder", builder: "buttons", key: "buttons", label: "Botões de resposta" },
    { kind: "text", key: "saveToVariable", label: "Salvar resposta em variável", optional: true },
    { kind: "step", key: "elseGotoStepId", label: "Se não bater com botão → ir para", optional: true },
    {
      kind: "select",
      key: "onNonText",
      label: "Mídia / mensagem sem texto",
      optional: true,
      options: [
        { value: "stay", label: "Permanecer no passo (não reenviar menu)" },
        { value: "else", label: "Tratar como resposta que não bateu" },
      ],
    },
    { kind: "hours", key: "timeoutMs", label: "Timeout (horas)" },
    { kind: "select", key: "timeoutAction", label: "Ação ao expirar", options: TIMEOUT_ACTIONS },
    { kind: "step", key: "timeoutGotoStepId", label: "Ir para (no timeout)", optional: true },
    ...META_FAILURE_FIELDS,
  ],
  wait_for_reply: [
    { kind: "duration", key: "timeoutMs", label: "Cronômetro" },
    { kind: "text", key: "saveToVariable", label: "Salvar resposta em variável", optional: true },
    { kind: "step", key: "receivedGotoStepId", label: "Mensagem recebida → ir para", optional: true },
    { kind: "step", key: "timeoutGotoStepId", label: "Sem resposta (timeout) → ir para", optional: true },
  ],
  wait_for_document: [
    {
      kind: "info",
      text: "Pausa até o contato enviar. Arquivo (foto, JPEG, PDF, Word, vídeo ou outra mídia) segue por Documento recebido. Áudio não avança o fluxo: o passo continua esperando. Texto segue por Mensagem de texto. Sem arquivo nem texto até o cronômetro, segue por Tempo esgotado. {{lastResponse}} e {{documentMediaUrl}} são o link do arquivo. No Atualizar campo, esse link grava no campo. No webhook, a mesma URL abre sem login. O GET também aceita Authorization: Bearer com o token de API do CRM (eduit_). A legenda ou o nome fica em {{lastDocument}}.",
    },
    { kind: "duration", key: "timeoutMs", label: "Cronômetro" },
    { kind: "text", key: "saveToVariable", label: "Salvar texto ou nome do arquivo em variável", optional: true },
  ],
  closing_protocol: [
    { kind: "duration", key: "waitMs", label: "Aguardar resposta" },
    { kind: "duration", key: "closingWaitMs", label: "Janela do encerramento" },
    { kind: "step", key: "receivedGotoStepId", label: "Demanda (continua) → ir para", optional: true },
    { kind: "step", key: "encerrarStepId", label: "Encerrar → ir para", optional: true },
    { kind: "step", key: "devolverStepId", label: "Devolver → ir para", optional: true },
  ],
  set_variable: [
    { kind: "text", key: "variableName", label: "Nome da variável", placeholder: "ex.: resposta" },
    { kind: "text", key: "value", label: "Valor", variables: true, placeholder: "Texto ou { para variáveis" },
  ],
  goto: [{ kind: "step", key: "targetStepId", label: "Ir para qual passo?" }],
  transfer_automation: [
    { kind: "source", source: "automation", key: "targetAutomationId", label: "Automação destino" },
  ],
  stop_automation: [{ kind: "info", text: "Para a automação atual neste ponto." }],
  finish: [{ kind: "info", text: "Encerra a automação — nenhum passo posterior é executado." }],
  create_deal: [
    { kind: "text", key: "title", label: "Título do negócio" },
    { kind: "source", source: "stage", key: "stageId", label: "Estágio" },
    { kind: "number", key: "value", label: "Valor", min: 0, step: 1, suffix: "R$" },
  ],
  finish_conversation: [{ kind: "info", text: "Marca as conversas abertas como resolvidas." }],
  tabulate_conversation: [{ kind: "tabulationPicker" }],
  business_hours: [
    { kind: "builder", builder: "schedule", key: "schedule", label: "Horários de funcionamento" },
    { kind: "text", key: "timezone", label: "Fuso horário", placeholder: "America/Sao_Paulo" },
    { kind: "step", key: "elseStepId", label: "Fora do horário → ir para", optional: true },
  ],
  check_agent_status: [
    {
      kind: "info",
      text: "Verifica se o responsável da conversa está ONLINE. Sem responsável, AWAY ou OFFLINE seguem pelo ramo Offline.",
    },
  ],
  ask_ai_agent: [
    { kind: "source", source: "aiAgentId", key: "agentId", label: "Agente de IA" },
    { kind: "textarea", key: "promptTemplate", label: "Pergunta para o agente" },
    { kind: "text", key: "saveToVariable", label: "Salvar resposta em variável", placeholder: "ai_response" },
  ],
  transfer_to_ai_agent: [
    { kind: "source", source: "aiAgentUserId", key: "agentUserId", label: "Agente IA" },
    {
      kind: "select",
      key: "ownership",
      label: "O que muda de responsável",
      allowEmpty: false,
      options: [
        { value: "", label: "Seguir o 'Aplicar em' (padrão)" },
        { value: "conversation_only", label: "Só a conversa" },
      ],
      hint: "Padrão: muda o responsável do que estiver em 'Aplicar em' (contato ou negócio). Só a conversa: o agente atende a conversa; contato e negócio ficam com o dono atual.",
    },
    { kind: "select", key: "target", label: "Aplicar em", options: TARGET_OPTS },
    {
      kind: "checkbox",
      key: "replyNow",
      label: "Responder agora a última mensagem do cliente",
      hint: "Desligado: o agente fala na próxima mensagem do cliente.",
    },
  ],
  consume_stock: [{ kind: "info", text: "Baixa o estoque dos produtos do negócio. Bloqueia se faltar saldo." }],
  execute_distribution: [
    {
      kind: "distributionMode",
      key: "mode",
      label: "Modo de distribuição",
      hint: "Inteligente = presença, expediente e fila de espera. Por Leads = rodízio por peso (0–5) dos consultores da página Distribuição, sem fila; redistribui mesmo com dono. Cada modo precisa estar ligado na página Distribuição.",
    },
    {
      kind: "departmentMulti",
      key: "departmentIds",
      label: "Departamentos",
      optional: true,
      hint: "Só no modo Inteligente. Vazio = distribuição geral. Com seleção, só membros desses departamentos.",
    },
    {
      kind: "select",
      key: "ownershipScope",
      label: "O que distribuir",
      allowEmpty: false,
      options: [
        { value: "department", label: "Seguir regra do departamento" },
        { value: "conversation_and_deal", label: "Conversa e negócio" },
        { value: "conversation_only", label: "Somente a conversa" },
      ],
      hint: "Somente a conversa = quem recebe atende a conversa; o negócio e o contato continuam com o dono atual. Conversa e negócio = quem recebe vira dono de tudo.",
    },
    {
      kind: "select",
      key: "ifAssigned",
      label: "Se a conversa já tiver responsável",
      allowEmpty: false,
      options: [
        { value: "keep", label: "Manter com quem está atendendo" },
        { value: "reassign", label: "Tirar e redistribuir" },
      ],
      hint: "Tirar e redistribuir = sai do responsável atual (ex.: o consultor que vendeu) e vai para o departamento. Só tira se houver alguém disponível; senão fica com quem está e segue por \"Se não houver atendente\".",
    },
    { kind: "text", key: "distributionType", label: "Tipo / segmento (só no modo Inteligente)", optional: true },
  ],
}

/**
 * Catálogo de campos disponíveis nas CONDIÇÕES de automação. Cada `value`
 * é um caminho pontilhado que o avaliador do backend resolve via
 * `getByPath` sobre `{ contact, deal, conversation, variables }`
 * (ver `automation-executor.ts`). Só expomos caminhos realmente resolvíveis.
 */
export const CONDITION_FIELDS: Opt[] = [
  // Contato
  { value: "contact.name", label: "Nome do contato", group: "Contato" },
  { value: "contact.email", label: "E-mail", group: "Contato" },
  { value: "contact.phone", label: "Telefone", group: "Contato" },
  { value: "contact.source", label: "Origem", group: "Contato" },
  { value: "contact.lifecycleStage", label: "Ciclo de vida", group: "Contato" },
  { value: "contact.assignedToId", label: "Responsável (contato)", group: "Contato" },
  { value: "contact.tags", label: "Tags do contato", group: "Contato" },
  // Informação rastreada
  { value: "contact.adUtmSource", label: "utm_source", group: "Rastreio" },
  { value: "contact.adUtmMedium", label: "utm_medium", group: "Rastreio" },
  { value: "contact.adUtmCampaign", label: "utm_campaign", group: "Rastreio" },
  { value: "contact.adUtmContent", label: "utm_content", group: "Rastreio" },
  { value: "contact.adUtmTerm", label: "utm_term", group: "Rastreio" },
  { value: "contact.utmId", label: "utm_id", group: "Rastreio" },
  { value: "contact.utmReferrer", label: "utm_referrer", group: "Rastreio" },
  { value: "contact.referrer", label: "referrer", group: "Rastreio" },
  { value: "contact.gclid", label: "gclid", group: "Rastreio" },
  { value: "contact.fbclid", label: "fbclid", group: "Rastreio" },
  { value: "contact.googleClientId", label: "gclientid", group: "Rastreio" },
  { value: "contact.ttadId", label: "ttad_id", group: "Rastreio" },
  { value: "contact.ttadName", label: "ttad_name", group: "Rastreio" },
  // Negócio
  { value: "deal.title", label: "Título do negócio", group: "Negócio" },
  { value: "deal.value", label: "Valor", group: "Negócio" },
  { value: "deal.status", label: "Status do negócio", group: "Negócio" },
  { value: "deal.stageId", label: "Etapa", group: "Negócio" },
  { value: "deal.pipelineId", label: "Funil", group: "Negócio" },
  { value: "deal.ownerId", label: "Responsável (negócio)", group: "Negócio" },
  { value: "deal.tags", label: "Tags do negócio", group: "Negócio" },
  // Produto (último produto adicionado ao negócio; no "Enviar produto", o do passo).
  // Preço, desconto, quantidade e parcelas comparam como número.
  ...PRODUCT_VARIABLE_FIELDS.map((f) => ({
    value: `produto.${f.key}`,
    label: `Produto: ${f.label}`,
    group: "Produto",
  })),
  // Conversa
  { value: "conversation.channel", label: "Canal", group: "Conversa" },
  { value: "conversation.assignedToId", label: "Atendente", group: "Conversa" },
  { value: "conversation.departmentId", label: "Departamento", group: "Conversa" },
  { value: "conversation.isClosed", label: "Conversa encerrada", group: "Conversa" },
  { value: "conversation.hasAgentReply", label: "Teve resposta do agente", group: "Conversa" },
  { value: "conversation.hasError", label: "Conversa com erro", group: "Conversa" },
  { value: "data.content", label: "Texto do inbound (abertura)", group: "Mensagem" },
  { value: "data.isAckOrGreeting", label: "Inbound é ack/cumprimento", group: "Mensagem" },
  // Sistema (pseudo-fields — não vêm do runtime, são avaliados por operador)
  { value: "system.now", label: "Momento atual (expediente)", group: "Sistema" },
]

/** Campos booleanos → valor vira select Sim/Não. */
export const CONDITION_BOOL_FIELDS = new Set<string>([
  "conversation.isClosed",
  "conversation.hasAgentReply",
  "conversation.hasError",
  "data.isAckOrGreeting",
])

export const BOOL_OPTS: Opt[] = [
  { value: "true", label: "Sim" },
  { value: "false", label: "Não" },
]

export const DEAL_STATUS_OPTS: Opt[] = [
  { value: "OPEN", label: "Aberto" },
  { value: "WON", label: "Ganho" },
  { value: "LOST", label: "Perdido" },
]

/** Tipos de canal (valor de `conversation.channel`). */
export const CHANNEL_KIND_OPTS: Opt[] = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "instagram", label: "Instagram" },
  { value: "messenger", label: "Messenger" },
  { value: "telegram", label: "Telegram" },
  { value: "webchat", label: "Webchat" },
]

export const CONDITION_OPS: Opt[] = [
  { value: "eq", label: "Igual a" },
  { value: "ne", label: "Diferente de" },
  { value: "includes", label: "Contém" },
  { value: "starts_with", label: "Começa com" },
  { value: "ends_with", label: "Termina com" },
  { value: "gt", label: "Maior que" },
  { value: "gte", label: "Maior ou igual" },
  { value: "lt", label: "Menor que" },
  { value: "lte", label: "Menor ou igual" },
  { value: "empty", label: "Vazio" },
  { value: "not_empty", label: "Não vazio" },
  { value: "has_tag", label: "Tem a tag" },
  { value: "not_has_tag", label: "Não tem a tag" },
  { value: "in_business_hours", label: "Está no expediente" },
  { value: "not_in_business_hours", label: "Está fora do expediente" },
]

/** Ops que usam schedule (dias+faixas horárias) como valor. */
export const CONDITION_SCHEDULE_OPS = new Set<string>([
  "in_business_hours",
  "not_in_business_hours",
])

export const WEEK_DAYS = [
  { value: 0, label: "D" },
  { value: 1, label: "S" },
  { value: 2, label: "T" },
  { value: 3, label: "Q" },
  { value: 4, label: "Q" },
  { value: 5, label: "S" },
  { value: 6, label: "S" },
]
