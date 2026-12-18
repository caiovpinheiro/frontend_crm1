/** Condições e ações dos atalhos automáticos, com o texto que aparece na tela. */

export const CONDITION_TYPES = [
  { value: "keywords", label: "a mensagem contiver" },
  { value: "first_message", label: "for a primeira mensagem" },
  { value: "out_of_hours", label: "estiver fora do horário" },
  { value: "contact_tag", label: "o cliente tiver a etiqueta" },
  { value: "deal_stage", label: "o negócio estiver na etapa" },
  { value: "no_deal", label: "o cliente não tiver negócio aberto" },
  { value: "media_kind", label: "o cliente mandar mídia do tipo" },
  { value: "message_type", label: "a mensagem for do tipo" },
];
/** Só estas condições pedem valores; nas outras o campo não fazia sentido. */
export const CONDITIONS_WITH_VALUES = new Set(["keywords", "contact_tag", "deal_stage", "media_kind", "message_type"]);
export const CONDITION_PLACEHOLDER: Record<string, string> = {
  keywords: "Ex.: atendente, falar com alguém",
  contact_tag: "Nome da etiqueta",
  deal_stage: "Nome da etapa, ou Funil > Etapa",
  media_kind: "audio, image ou document",
  message_type: "Ex.: text, audio",
};

export const ACTION_TYPES = [
  { value: "send_message", label: "enviar a mensagem" },
  { value: "handoff", label: "passar para a equipe" },
  { value: "set_theme", label: "tratar como o assunto" },
  { value: "add_tag", label: "adicionar a etiqueta" },
  { value: "send_message_model", label: "enviar a mensagem pronta" },
  { value: "close_conversation", label: "encerrar a conversa" },
  { value: "no_reply", label: "não responder" },
];
// Fora da lista até a tela ter onde preencher os parâmetros (template
// oficial, variável, dúvida): salvas sem eles, falhavam em silêncio.
