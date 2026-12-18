/**
 * Abas do editor de agente na nova interface (D4). Cada aba reúne uma ou mais
 * seções; as seções são as mesmas do `?section=` de hoje, então os links
 * antigos continuam abrindo no lugar certo. Puro, sem React.
 */
import {
  IconArrowForwardUp,
  IconBrain,
  IconCalendarTime,
  IconChartBar,
  IconFolders,
  IconLayoutDashboard,
  IconListDetails,
  IconMessageChatbot,
  IconRocket,
  type Icon,
} from "@tabler/icons-react";

export type SectionId =
  | "inicio"
  | "quem"
  | "sabe"
  | "cuida"
  | "comeco"
  /** Só na D4: onde atende, como responde e horário. Na interface atual fica em Publicação e Chamar a equipe. */
  | "canais"
  | "equipe"
  | "validacao"
  | "publicacao"
  | "testes"
  | "relatorio";

export const SECTION_D4: Record<SectionId, { title: string; chip: string; intro: string }> = {
  inicio: { title: "Visão geral", chip: "Visão geral", intro: "Onde o agente está e o que falta para ele atender." },
  quem: { title: "Quem é o agente", chip: "Quem é o agente", intro: "Como ele fala e o que ele nunca faz." },
  comeco: { title: "Começo e fim da conversa", chip: "Começo e fim", intro: "Como ele cumprimenta, confirma quem é o cliente e encerra a conversa." },
  sabe: { title: "Conhecimento", chip: "Conhecimento", intro: "Ele só responde o que estiver aqui ou nos dados do cliente." },
  cuida: {
    title: "Assuntos e ações",
    chip: "Assuntos e ações",
    intro: "Cada assunto tem seu jeito de agir e para quem transferir. Ele reconhece o assunto pelo que o cliente escreve.",
  },
  canais: { title: "Canais e horários", chip: "Canais e horários", intro: "Os números de WhatsApp que ele atende, como responde e o horário da equipe." },
  equipe: { title: "Transferência para humano", chip: "Transferência", intro: "Para quem ele passa a conversa e quando para de responder." },
  testes: { title: "Testar", chip: "Testar", intro: "Veja as conversas dos números de teste e compare as respostas dele com as da sua equipe." },
  relatorio: {
    title: "Relatório de ações",
    chip: "Relatório",
    intro: "O que ele fez em cada conversa: respostas, transferências, etiquetas, tarefas e o que foi barrado. Filtre e exporte.",
  },
  publicacao: { title: "Publicação", chip: "Publicação", intro: "Com qual modelo, conta e limite ele atende, e qual versão está no WhatsApp." },
  validacao: {
    title: "Validação",
    chip: "Validação",
    intro: "O que está errado ou arriscado na configuração, conferido a cada salvamento, e para onde cada assunto manda a conversa.",
  },
};

export type TabD4 = { id: string; label: string; icon: Icon; sections: SectionId[] };

export const TABS_D4: TabD4[] = [
  { id: "geral", label: "Visão geral", icon: IconLayoutDashboard, sections: ["inicio"] },
  { id: "comportamento", label: "Comportamento", icon: IconBrain, sections: ["quem", "comeco"] },
  { id: "conhecimento", label: "Conhecimento", icon: IconFolders, sections: ["sabe"] },
  { id: "assuntos", label: "Assuntos e ações", icon: IconListDetails, sections: ["cuida"] },
  { id: "canais", label: "Canais e horários", icon: IconCalendarTime, sections: ["canais"] },
  { id: "transferencia", label: "Transferência", icon: IconArrowForwardUp, sections: ["equipe"] },
  { id: "testar", label: "Testar", icon: IconMessageChatbot, sections: ["testes"] },
  { id: "relatorio", label: "Relatório", icon: IconChartBar, sections: ["relatorio"] },
  { id: "publicacao", label: "Publicação", icon: IconRocket, sections: ["publicacao", "validacao"] },
];

export function tabOfSection(section: SectionId): TabD4 {
  return TABS_D4.find((t) => t.sections.includes(section)) ?? TABS_D4[0];
}
