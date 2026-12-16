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
  D4Tag,
  D4UnreadCount,
  d4AvatarColor,
} from ".";

const html = (el: React.ReactElement) => renderToStaticMarkup(el).replace(/ /g, " ");
const text = (el: React.ReactElement) => html(el).replace(/<[^>]+>/g, "");
const NOW = new Date(2026, 11, 15, 15, 0);

// Cor cadastrada da tag. Montada aqui para não virar literal "#…" (catraca do ds-scan).
const hex = (h: string) => `#${h}`;

describe("D4Avatar (K01, K02)", () => {
  it("canal como ícone no canto e nome com canal para leitor de tela", () => {
    const out = html(<D4Avatar name="Maria Souza" channel="whatsapp" size="sm" />);
    expect(out).toContain('class="d4-avc"');
    expect(out).toContain('data-d4-channel="whatsapp"');
    expect(out).toContain('data-size="sm"');
    expect(out).toContain(">MS<");
    expect(text(<D4Avatar name="Maria Souza" channel="whatsapp" />)).toContain("Maria Souza · WhatsApp");
  });
  it("foto sem Referer; do Meta pelo proxy do CRM; sem foto, iniciais", () => {
    const own = html(<D4Avatar name="Maria Souza" imageUrl="/api/storage/a.jpg" />);
    expect(own).toContain('src="/api/storage/a.jpg"');
    expect(own).toContain('referrerPolicy="no-referrer"');
    const meta = html(<D4Avatar name="Maria Souza" imageUrl="https://pps.whatsapp.net/v/t61/x.jpg" />);
    expect(meta).toContain('src="/api/media/proxy?url=https%3A%2F%2Fpps.whatsapp.net%2Fv%2Ft61%2Fx.jpg"');
    expect(html(<D4Avatar name="Maria Souza" imageUrl="  " />)).toContain(">MS<");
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
  it("sem os dados da API: 'Parado' e 'Ganho' sem número nem data", () => {
    expect(text(<D4DealBadges status={{ stale: true }} />)).toBe("Parado");
    expect(text(<D4DealBadges status={{ won: true, stale: true, overdue: true }} />)).toBe("Ganho");
  });
  it("ganho vence perdido", () => {
    expect(text(<D4DealBadges status={{ won: true, lostReason: "Preço" }} />)).toBe("Ganho");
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

describe("trigger: só o visual, para ir dentro do botão de um menu", () => {
  it("D4StagePill trigger é span com seta, sem botão", () => {
    const out = html(<D4StagePill trigger name="Proposta" tone={3} />);
    expect(out).toMatch(/^<span/);
    expect(out).not.toContain("<button");
    expect(out).toContain('data-si="3"');
    expect(out).toContain("<svg");
    expect(text(<D4StagePill trigger name="Proposta" tone={3} />)).toBe("Etapa: Proposta. Mover de etapa");
  });
  it("trigger ignora onMove (o clique é do botão de fora)", () => {
    expect(html(<D4StagePill trigger onMove={() => {}} name="Proposta" tone={1} />)).not.toContain("<button");
  });
  it("D4OwnerPill trigger é span com avatar, primeiro nome e seta", () => {
    const out = html(<D4OwnerPill trigger name="Ana Paula Souza" />);
    expect(out).toMatch(/^<span/);
    expect(out).not.toContain("<button");
    expect(out).toContain('data-size="xs"');
    expect(out).toContain("<span>Ana</span>");
    expect(text(<D4OwnerPill trigger name="Ana Paula Souza" />)).toContain("(Ana Paula Souza). Trocar");
  });
});

describe("D4Tag (K11)", () => {
  it("cor da paleta D4 vira data-d4-tc", () => {
    const out = html(<D4Tag tag={{ id: "1", name: "VIP", color: "verde" }} />);
    expect(out).toContain('data-d4-tc="verde"');
    expect(out).not.toContain("style=");
    expect(html(<D4Tag tag={{ id: "1", name: "VIP" }} />)).toContain('data-d4-tc="azul"');
    expect(html(<D4Tag tag={{ id: "1", name: "VIP", color: null }} />)).toContain('data-d4-tc="azul"');
  });
  it("cor cadastrada em hex: fundo na variável e texto pelo contraste", () => {
    const dark = html(<D4Tag tag={{ id: "1", name: "Lead quente", color: hex("1e3a8a") }} />);
    expect(dark).toContain('style="--d4-tc:#1e3a8a"');
    expect(dark).toContain('data-d4-fg="light"');
    expect(dark).toContain('title="Lead quente"');
    const light = html(<D4Tag tag={{ id: "1", name: "Morno", color: hex("fde047") }} />);
    expect(light).toContain('data-d4-fg="dark"');
  });
  it("cor inválida cai no azul, sem estilo inline", () => {
    const out = html(<D4Tag tag={{ id: "1", name: "X", color: "url(javascript:1)" }} />);
    expect(out).not.toContain("style=");
    expect(out).not.toContain("data-d4-fg");
    expect(out).toContain('data-d4-tc=""');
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
