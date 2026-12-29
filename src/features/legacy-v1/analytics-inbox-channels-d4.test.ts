import { describe, expect, it } from "vitest";

import { channelLabelD4, channelSlicesD4 } from "./analytics-inbox";
import { sourceSlicesD4 } from "./analytics-widgets-d4";

describe("Analytics/Inbox D4: cores da pizza por canal", () => {
  it("cada canal principal tem a mesma cor, em qualquer ordem e combinação", () => {
    const a = channelSlicesD4([{ channel: "WHATSAPP", count: 9 }, { channel: "EMAIL", count: 2 }]);
    const b = channelSlicesD4([{ channel: "EMAIL", count: 20 }, { channel: "INSTAGRAM", count: 3 }, { channel: "WHATSAPP", count: 1 }]);
    const cor = (s: ReturnType<typeof channelSlicesD4>, k: string) => s.find((x) => x.key === k)?.color;
    expect(cor(a, "WHATSAPP")).toBe(cor(b, "WHATSAPP"));
    expect(cor(a, "EMAIL")).toBe(cor(b, "EMAIL"));
    expect(new Set(b.map((x) => x.color)).size).toBe(3);
  });

  it("com 5 canais não repete cor: os que sobram somam em Outros", () => {
    const s = channelSlicesD4([
      { channel: "WHATSAPP", count: 50 },
      { channel: "INSTAGRAM", count: 20 },
      { channel: "EMAIL", count: 10 },
      { channel: "WEBCHAT", count: 4 },
      { channel: "FACEBOOK", count: 3 },
    ]);
    expect(s).toHaveLength(4);
    expect(new Set(s.map((x) => x.color)).size).toBe(4);
    expect(s.find((x) => x.label === "Outros")?.count).toBe(7);
    expect(s.reduce((n, x) => n + x.count, 0)).toBe(87);
  });

  it("reconhece o canal como o servidor grava (minúsculas, hífen)", () => {
    const a = channelSlicesD4([{ channel: "whatsapp", count: 2 }, { channel: "E-mail", count: 1 }]);
    const b = channelSlicesD4([{ channel: "WHATSAPP", count: 2 }, { channel: "EMAIL", count: 1 }]);
    expect(a.map((x) => x.color)).toEqual(b.map((x) => x.color));
    expect(a.map((x) => x.label)).toEqual(["WhatsApp", "E-mail"]);
    expect(b.map((x) => x.label)).toEqual(["WhatsApp", "E-mail"]);
  });

  it("canal sem nome conhecido mantém o texto da API", () => {
    expect(channelLabelD4("instagram")).toBe("Instagram");
    expect(channelLabelD4("canal_x")).toBe("canal_x");
  });

  it("sobrando um canal só, ele aparece pelo nome", () => {
    const s = channelSlicesD4([{ channel: "WHATSAPP", count: 5 }, { channel: "WEBCHAT", count: 8 }]);
    expect(s.map((x) => x.label)).toEqual(["Chat do site", "WhatsApp"]);
  });
});


describe("Analytics D4: cores da rosca de fontes", () => {
  const row = (source: string, contactCount: number) => ({ source, contactCount, dealCount: 0, revenue: 0, conversionRate: 0 });
  it("até 4 fontes: uma cor cada, sem Outros", () => {
    const s = sourceSlicesD4([row("Site", 3), row("WhatsApp", 9)]);
    expect(s.map((x) => x.label)).toEqual(["WhatsApp", "Site"]);
    expect(new Set(s.map((x) => x.color)).size).toBe(2);
  });
  it("com 6 fontes: as 3 maiores e Outros, sem repetir cor e sem perder contato", () => {
    const s = sourceSlicesD4([row("A", 10), row("B", 8), row("C", 6), row("D", 4), row("E", 2), row("F", 1)]);
    expect(s.map((x) => x.label)).toEqual(["A", "B", "C", "Outros"]);
    expect(new Set(s.map((x) => x.color)).size).toBe(4);
    expect(s[3].value).toBe(7);
  });
});
