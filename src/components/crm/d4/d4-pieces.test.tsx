/**
 * As peças D4 renderizadas em HTML estático (node, sem jsdom): o que importa
 * aqui é a regra de cada peça (K01–K15) e o nome acessível.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  D4Avatar,
  D4DealBadges,
  D4DealTags,
  D4MessagePreview,
  D4MoreActionsButton,
  D4OwnerPill,
  D4ProductValue,
  D4StagePill,
  D4UnreadCount,
  d4AvatarColor,
} from ".";

const html = (el: React.ReactElement) => renderToStaticMarkup(el).replace(/ /g, " ");
const text = (el: React.ReactElement) => html(el).replace(/<[^>]+>/g, "");
const NOW = new Date(2026, 11, 15, 15, 0);

describe("D4Avatar (K01, K02)", () => {
  it("canal como ícone no canto e nome com canal para leitor de tela", () => {
    const out = html(<D4Avatar name="Maria Souza" channel="whatsapp" size="sm" />);
    expect(out).toContain('class="d4-avc"');
    expect(out).toContain('data-d4-channel="whatsapp"');
    expect(out).toContain('data-size="sm"');
    expect(out).toContain(">MS<");
    expect(text(<D4Avatar name="Maria Souza" channel="whatsapp" />)).toContain("Maria Souza · WhatsApp");
  });
  it("sem canal não tem o envelope do selo", () => {
    expect(html(<D4Avatar name="Ana" />)).not.toContain("d4-avc");
  });
  it("cor estável de 1 a 8 e 0 para a IA", () => {
    for (const s of ["a", "Maria", "João Pedro", "x".repeat(40)]) {
      const c = d4AvatarColor(s);
      expect(c).toBeGreaterThanOrEqual(1);
      expect(c).toBeLessThanOrEqual(8);
      expect(d4AvatarColor(s)).toBe(c);
    }
    expect(html(<D4Avatar name="Bwipo IA" bot />)).toContain('data-av="0"');
  });
});

describe("D4DealBadges (K08, K12)", () => {
  it("parado e ação vencida em negócio aberto", () => {
    const t = text(<D4DealBadges status={{ staleDays: 12, overdue: true }} />);
    expect(t).toContain("Parado há 12 d");
    expect(t).toContain("Ação vencida");
  });
  it("negócio fechado mostra só o selo de fechamento", () => {
    const won = text(<D4DealBadges status={{ staleDays: 12, overdue: true, wonAt: new Date(2026, 11, 8) }} now={NOW} />);
    expect(won).toBe("Ganho · 08/12");
    expect(text(<D4DealBadges status={{ lostReason: "Preço" }} />)).toBe("Perdido · Preço");
    expect(text(<D4DealBadges status={{ lostReason: null }} />)).toBe("Perdido");
  });
  it("nada a mostrar → nada renderizado", () => {
    expect(html(<D4DealBadges status={{}} />)).toBe("");
  });
});

describe("D4StagePill (K06)", () => {
  it("com onMove é botão 'Mover de etapa' com seta", () => {
    const out = html(<D4StagePill name="Proposta" tone={3} onMove={() => {}} />);
    expect(out).toMatch(/^<button/);
    expect(out).toContain('aria-haspopup="menu"');
    expect(out).toContain('title="Mover de etapa"');
    expect(out).toContain('data-si="3"');
  });
  it("sem onMove é só leitura; cor repete após a 4ª etapa", () => {
    const out = html(<D4StagePill name="Fechamento" tone={6} />);
    expect(out).toMatch(/^<span/);
    expect(out).toContain('data-si="2"');
    expect(html(<D4StagePill name="Ganho" tone="won" />)).toContain('data-si="won"');
  });
});

describe("D4OwnerPill (K07)", () => {
  it("primeiro nome à vista, completo na dica e no nome acessível", () => {
    const out = html(<D4OwnerPill name="Ana Paula Souza" onChange={() => {}} />);
    expect(out).toContain('title="Ana Paula Souza"');
    expect(out).toContain("<span>Ana</span>");
    expect(text(<D4OwnerPill name="Ana Paula Souza" onChange={() => {}} />)).toContain("(Ana Paula Souza)");
    expect(out).toContain('data-size="xs"');
  });
});

describe("D4DealTags (K11)", () => {
  const tags = ["VIP", "Indicação", "Evento", "Q1"].map((n, i) => ({ id: String(i), name: n }));
  it("até 2 e +N, com o botão +", () => {
    const t = text(<D4DealTags tags={tags} onManage={() => {}} />);
    expect(t).toContain("VIP");
    expect(t).toContain("Indicação");
    expect(t).not.toContain("Evento");
    expect(t).toContain("+2");
    expect(html(<D4DealTags tags={tags} onManage={() => {}} />)).toContain('aria-label="Gerenciar tags"');
  });
  it("na lateral mostra todas", () => {
    expect(text(<D4DealTags tags={tags} all />)).toContain("Q1");
    expect(text(<D4DealTags tags={[]} all onManage={() => {}} />)).toContain("Sem tags");
  });
});

describe("prévia, contador, produto, menu (K09, K10, K13, K15)", () => {
  it("prévia com canal, hora e contador", () => {
    const t = text(
      <D4MessagePreview channel="instagram" text="Pode mandar a proposta?" at={new Date(2026, 11, 15, 14, 22)} unread={3} now={NOW} />,
    );
    expect(t).toContain("Pode mandar a proposta?");
    expect(t).toContain("14:22");
    expect(t).toContain("3 mensagens não lidas");
  });
  it("prévia vazia diz 'Sem conversa' e não é clicável", () => {
    const out = html(<D4MessagePreview href="/inbox" />);
    expect(out).toMatch(/^<div/);
    expect(out).toContain("Sem conversa");
  });
  it("contador some no zero e limita em 99+", () => {
    expect(html(<D4UnreadCount count={0} />)).toBe("");
    expect(text(<D4UnreadCount count={150} />)).toContain("99+");
  });
  it("produto · valor sem centavos zerados", () => {
    const t = text(<D4ProductValue product="Plano Pro" value={18400} />);
    expect(t).toBe("Plano ProR$ 18.400");
    expect(text(<D4ProductValue />)).toBe("Sem produtoSem valor");
  });
  it("'Mais ações' com o alvo no nome acessível", () => {
    expect(html(<D4MoreActionsButton target="Implantação CRM" />)).toContain(
      'aria-label="Mais ações de Implantação CRM"',
    );
  });
});
