/**
 * Cartões de dentro da conversa na nova interface (D4): cada um usa as peças da
 * D4 (`.d4-bub*`, `.d4-th-sys`, `.d4-callout`…) e, com a interface atual, o HTML
 * continua o de sempre (nenhuma classe `d4-`). Textos, dados e ações não mudam.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));
const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));

import type { ReactElement } from "react";

import { ConsentEventRow, SystemEventRow } from "@/features/inbox-v2/extras/chat-event-rows";
import { ReplyPreviewBar } from "@/features/inbox-v2/extras/composer/reply-preview-bar";

import { ChatArea } from "../chat-area";
import { ConversationThreadSkeleton } from "../conversation-skeleton";
import { ConnectionDivider, MessageBubble, MessageChannelSeal } from "../message-bubble";
import { AdReferralCard } from "../message-bubble/ad-referral-card";
import { SharedContactCards } from "../message-bubble/shared-contact-card";
import { CatalogOrderBubble, FormBubble } from "../message-bubble/variants";
import { MetaSendErrorBalloon } from "../meta-send-error-balloon";
import { SessionAlert } from "../session-alert";
import { makeMessage, renderStatic } from "./chat-test-utils";

/** Renderiza nas duas interfaces: `[nova, atual]`. */
function both(node: ReactElement): [string, string] {
  ui.d4 = true;
  const d4 = renderStatic(node);
  ui.d4 = false;
  const classic = renderStatic(node);
  ui.d4 = true;
  return [d4, classic];
}

const LONGO = "Faculdade Metropolitana de Ciências Aplicadas e Tecnologia do Estado de São Paulo";

describe("cartões da conversa (D4)", () => {
  it("resposta de formulário: `.bub-file.bub-flow` que abre os campos", () => {
    const message = makeMessage({
      id: "f1",
      formTitle: "formestag",
      formFields: [
        { label: "Nome", value: "Ana" },
        { label: "Curso", value: LONGO },
      ],
      time: "19:13",
    });
    const [d4, classic] = both(<FormBubble message={message} />);
    expect(d4).toContain('class="d4-bub-row"');
    expect(d4).toContain('class="d4-bub-file d4-bub-flow"');
    expect(d4).toContain('aria-expanded="false"');
    expect(d4).toContain("d4-bub-tile");
    expect(d4).toContain("formestag");
    expect(d4).toContain("Formulário · 2 campos");
    expect(d4).toContain('class="d4-bub-foot">19:13');
    expect(classic).not.toContain("d4-");
    expect(classic).toContain("formestag");
    expect(classic).toContain("2 campos");
  });

  it("pedido do catálogo: bolha recebida com itens inteiros e total", () => {
    const order = {
      catalogId: "cat",
      text: "Quero esses",
      currency: "BRL",
      total: 199.8,
      items: [
        { productRetailerId: "SKU1", quantity: 2, itemPrice: 99.9, currency: "BRL", productId: null, name: `Plano Pro ${LONGO}`, imageUrl: null },
      ],
    };
    const [d4, classic] = both(<CatalogOrderBubble order={order} time="19:16" />);
    expect(d4).toContain('class="d4-bub d4-bub-ord"');
    expect(d4).toContain("Pedido do catálogo");
    expect(d4).toContain("Quero esses");
    expect(d4).toContain(LONGO);
    expect(d4).toContain("SKU1");
    expect(d4).toContain("d4-bub-ord-tot");
    expect(d4).toContain('class="d4-bub-foot">19:16');
    expect(d4).not.toContain("truncate");
    expect(classic).not.toContain("d4-");
    expect(classic).toContain("Pedido do catálogo");
  });

  it("permissão de ligação: pílula `.th-sys` com o tom no ícone", () => {
    const [ok, okClassic] = both(<ConsentEventRow verdict="granted_perm" time="19:14" />);
    expect(ok).toContain('class="d4-th-row"');
    expect(ok).toContain('class="d4-th-sys" data-d4-tone="success"');
    expect(ok).toContain("Permissão de ligação concedida · Sem expiração · ligações permanentes");
    expect(ok).toContain("<time>19:14</time>");
    expect(ok).toContain('data-chat-consent="granted_perm"');
    expect(okClassic).not.toContain("d4-");
    expect(okClassic).toContain("Permissão de ligação concedida");

    const [denied] = both(<ConsentEventRow verdict="denied" />);
    expect(denied).toContain('data-d4-tone="danger"');
    expect(denied).toContain("Permissão de ligação recusada · A Meta bloqueia novo pedido por 24h");
    const [unknown] = both(<ConsentEventRow verdict="unknown" />);
    expect(unknown).toContain('<p class="d4-th-sys">');
  });

  it("cliente trocou de número: pílula de aviso com antigo → novo", () => {
    const [d4, classic] = both(
      <SystemEventRow body="User A changed from 5511999990000 to 5511988887777" time="19:15" />,
    );
    expect(d4).toContain('class="d4-th-sys" data-d4-tone="warning"');
    expect(d4).toContain("Cliente trocou de número");
    expect(d4).toMatch(/<s>[^<]*99999-0000<\/s>/);
    expect(d4).toMatch(/<strong>[^<]*98888-7777<\/strong>/);
    expect(d4).toContain("Histórico preservado · Cadastro atualizado automaticamente");
    expect(d4).toContain('data-chat-system-event="number-change"');
    expect(classic).not.toContain("d4-");
    expect(classic).toContain("line-through");
  });

  it("contato compartilhado: cabeçalho de `.bub-file` e Copiar telefone", () => {
    const contacts = [
      { name: LONGO, phones: [{ phone: "+5511999990000" }], emails: [{ email: "j@x.com" }], company: "Acme", title: "CEO" },
    ];
    const [d4, classic] = both(<SharedContactCards contacts={contacts} />);
    expect(d4).toContain('class="d4-bub-cts"');
    expect(d4).toContain('class="d4-bub-file-full"');
    expect(d4).toContain("Acme · CEO");
    expect(d4).toContain("+5511999990000");
    expect(d4).toContain("j@x.com");
    expect(d4).toContain('class="d4-bub-file-act d4-bub-ct-copy">Copiar telefone</button>');
    expect(d4).not.toContain("truncate");
    expect(classic).not.toContain("d4-");
    expect(classic).toContain("Copiar telefone");
  });

  it("anúncio da Meta: bloco `.d4-bub-ad` com o link seguro", () => {
    const referral = { headline: "Matrículas abertas 2027", body: "Garanta sua vaga com bolsa", sourceUrl: "https://fb.me/abc" };
    const [d4, classic] = both(<AdReferralCard referral={referral} />);
    expect(d4).toContain('class="d4-bub-ad"');
    expect(d4).toContain("Anúncio Meta");
    expect(d4).toContain("Matrículas abertas 2027");
    expect(d4).toContain("Garanta sua vaga com bolsa");
    expect(d4).toContain('href="https://fb.me/abc"');
    expect(d4).toContain('rel="noopener noreferrer"');
    expect(d4).not.toContain("line-clamp");
    expect(classic).not.toContain("d4-");
    expect(classic).toContain("Ver anúncio");
    const [inseguro] = both(<AdReferralCard referral={{ headline: "X", sourceUrl: "javascript:alert(1)" }} />);
    expect(inseguro).not.toContain("<a ");
  });

  it("selo do canal e troca de conexão no tom da pílula de evento", () => {
    const [seal, sealClassic] = both(<MessageChannelSeal channel="webchat" align="out" />);
    expect(seal).toContain('class="d4-bub-seal" data-dir="out"');
    expect(seal).toContain('data-testid="message-channel-seal"');
    expect(sealClassic).not.toContain("d4-");
    const [via, viaClassic] = both(<ConnectionDivider label={`WhatsApp · ${LONGO}`} />);
    expect(via).toContain('class="d4-th-sys"');
    expect(via).toContain(`via WhatsApp · ${LONGO}`);
    expect(viaClassic).not.toContain("d4-");
    expect(viaClassic).toContain("via WhatsApp");
  });

  it("balão do erro de envio: cores dos tokens, mesmo texto e Copiar erro", () => {
    const sendError = "Meta API error (code 131047): Re-engagement message";
    const [d4, classic] = both(<MetaSendErrorBalloon sendError={sendError} />);
    expect(d4).toContain('class="d4-senderr"');
    expect(d4).toContain('role="alert"');
    expect(d4).toContain("Erro no envio (Meta)");
    expect(d4).toContain("Copiar erro");
    expect(d4).toContain("cód. 131047");
    expect(d4).not.toMatch(/#[0-9A-Fa-f]{6}/);
    expect(classic).not.toContain("d4-");
    expect(classic).toContain("#FFF2F0");
  });

  it("tipo sem suporte e conteúdo vazio não viram bolha só com a hora", () => {
    const vazio = makeMessage({ id: "u1", messageType: "unsupported", content: "" });
    const [d4, classic] = both(<MessageBubble message={vazio} />);
    expect(d4).toContain("Mensagem não suportada");
    expect(d4).toContain('class="d4-bub-del"');
    expect(classic).not.toContain("Mensagem não suportada");
    expect(classic).not.toContain("d4-bub");

    const [antigo] = both(<MessageBubble message={makeMessage({ id: "u2", content: "[unsupported]" })} />);
    expect(antigo).toContain("Tipo de mensagem não suportado pela API da Meta");
    expect(antigo).toContain('class="d4-bub-del"');
    const [semTexto] = both(<MessageBubble message={makeMessage({ id: "u3", messageType: "text", content: " " })} />);
    expect(semTexto).toContain("Mensagem não suportada");
    // texto de verdade e mensagem só com botões seguem como eram
    const [texto] = both(<MessageBubble message={makeMessage({ id: "u4", content: "Oi" })} />);
    expect(texto).not.toContain("d4-bub-del");
    const [botoes] = both(
      <MessageBubble message={makeMessage({ id: "u5", content: "", buttons: ["Sim"] })} />,
    );
    expect(botoes).not.toContain("Mensagem não suportada");
  });

  it("sessão de 24h encerrada: aviso `.callout` com a ação", () => {
    const [d4, classic] = both(<SessionAlert />);
    expect(d4).toContain("d4-callout");
    expect(d4).toContain("d4-ix-sess");
    expect(d4).toContain('data-d4-tone="danger"');
    expect(d4).toContain("Sessão de 24h encerrada");
    expect(d4).toContain("Para continuar, utilize um template aprovado pelo WhatsApp.");
    expect(d4).toMatch(/<button type="button" class="d4-btn">.*Usar Template/);
    expect(d4).not.toContain("rose-");
    expect(classic).not.toContain("d4-");
    expect(classic).toContain("rose-");
  });

  it("resposta citada acima do campo", () => {
    const node = <ReplyPreviewBar replyTo={{ id: "m1", preview: LONGO, senderName: "Ana" } as never} onCancelReply={() => {}} />;
    const [d4, classic] = both(node);
    expect(d4).toContain('class="d4-cp-reply"');
    expect(d4).toContain("Respondendo a Ana");
    expect(d4).toContain(LONGO);
    expect(d4).toContain('aria-label="Cancelar resposta"');
    expect(classic).not.toContain("d4-");
    expect(classic).toContain("Respondendo a Ana");
  });

  it("fio carregando: esqueleto de bolhas da D4", () => {
    const [d4, classic] = both(<ConversationThreadSkeleton />);
    expect(d4).toContain('class="d4-th-sk"');
    expect(d4.match(/class="d4-skel/g)).toHaveLength(3);
    expect(d4).toContain('aria-label="Carregando mensagens"');
    expect(classic).not.toContain("d4-");
    expect(classic).toContain('aria-label="Carregando mensagens"');
  });
});

describe("ChatArea (D4): faixa de mensagem fixada e fio vazio", () => {
  const contact = { name: "Maria Silva", contactId: "c1", phone: "5511999999999", channel: "whatsapp" };
  const pinned = [
    { id: "m1", content: LONGO, senderName: "Ana" },
    { id: "m2", content: "Segunda" },
  ];

  it("mensagem fixada usa a faixa `.ix-pin` e mantém ir até ela e desafixar", () => {
    const messages = [makeMessage({ id: "m1", content: LONGO })];
    const node = (d4: boolean) => (
      <ChatArea
        contact={contact}
        messages={messages}
        conversationId="c"
        pinnedMessages={pinned}
        onUnpinMessage={() => {}}
        d4={d4 ? {} : undefined}
      />
    );
    ui.d4 = true;
    const html = renderStatic(node(true));
    expect(html).toContain('class="d4-ix-npin d4-ix-mpin" aria-label="Mensagem fixada"');
    expect(html).toContain('aria-label="Ir para a mensagem fixada"');
    expect(html).toContain("1/2");
    expect(html).toContain(`Ana: ${LONGO}`);
    expect(html).toContain('aria-label="Desafixar mensagem"');
    ui.d4 = false;
    const classic = renderStatic(node(false));
    ui.d4 = true;
    expect(classic).not.toContain("d4-ix-mpin");
    expect(classic).toContain('aria-label="Ir para a mensagem fixada"');
    expect(classic).toContain('aria-label="Desafixar mensagem"');
  });

  it("fio vazio vira o estado da D4, com o mesmo texto", () => {
    ui.d4 = true;
    const html = renderStatic(<ChatArea contact={contact} messages={[]} conversationId="c" d4={{}} />);
    expect(html).toContain('class="d4-state"');
    expect(html).toContain("Nenhuma mensagem nesta conversa.");
    ui.d4 = false;
    const classic = renderStatic(<ChatArea contact={contact} messages={[]} conversationId="c" />);
    ui.d4 = true;
    expect(classic).not.toContain("d4-state");
    expect(classic).toContain("Nenhuma mensagem nesta conversa.");
  });
});
