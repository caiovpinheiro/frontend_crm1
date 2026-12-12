/**
 * Perguntas frequentes da landing pública. Módulo neutro (sem "use client")
 * para ser lido tanto pela seção visual quanto pelo JSON-LD (FAQPage) que
 * `page.tsx` renderiza no servidor.
 */
export const LANDING_FAQ: { q: string; a: string }[] = [
  {
    q: "O Bwipo usa a API oficial do WhatsApp?",
    a: "Sim. O Bwipo é Meta Tech Provider e se conecta à WhatsApp Business Platform (Cloud API). Você vincula o seu número pelo cadastro incorporado da Meta, direto no CRM, e passa a usar templates aprovados, WhatsApp Flows e ligações pelo WhatsApp.",
  },
  {
    q: "Quais canais posso atender no Bwipo?",
    a: "WhatsApp, Instagram Direct, Facebook Messenger, e-mail e um chat para o seu site. Todas as conversas chegam na mesma inbox, vinculadas ao contato e ao negócio.",
  },
  {
    q: "O agente de IA substitui meu time?",
    a: "Ele trabalha junto com o time. Você escolhe se a IA responde sozinha ou apenas sugere respostas, define quais campos ela pode consultar ou atualizar e quando deve transferir a conversa para uma pessoa.",
  },
  {
    q: "Consigo integrar com outros sistemas?",
    a: "Sim. Há API REST com tokens de acesso, webhooks para eventos do CRM e um servidor MCP para conectar assistentes de IA em modo somente leitura.",
  },
  {
    q: "Meus dados ficam separados de outras empresas?",
    a: "Sim. Cada empresa tem seu próprio workspace em um subdomínio exclusivo, com dados isolados e acesso controlado por papéis e permissões.",
  },
  {
    q: "Quanto tempo leva para começar?",
    a: "O cadastro leva menos de um minuto e não pede cartão de crédito. Em seguida, um assistente guiado ajuda a configurar canais, funil e equipe.",
  },
];
