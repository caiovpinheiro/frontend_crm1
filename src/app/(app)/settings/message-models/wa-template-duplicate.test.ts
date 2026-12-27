import { describe, expect, it } from "vitest";

import { copyNameOf, duplicateOf } from "./wa-template-dialog-d4";

const row = (components: unknown[], extra: Record<string, unknown> = {}) => ({
  id: "1",
  name: "aviso",
  status: "APPROVED",
  category: "UTILITY",
  language: "pt_BR",
  components,
  ...extra,
});

describe("Duplicar template (D4)", () => {
  it("sugere o próximo nome livre", () => {
    expect(copyNameOf("aviso", ["aviso"])).toBe("aviso_v2");
    expect(copyNameOf("aviso", ["aviso", "aviso_v2"])).toBe("aviso_v3");
    expect(copyNameOf("aviso_v2", ["aviso_v2"])).toBe("aviso_v3");
  });

  it("o que o formulário monta vai para os campos, com os exemplos", () => {
    const d = duplicateOf(
      row([
        { type: "HEADER", format: "TEXT", text: "Oi {{1}}, tudo bem?", example: { header_text: ["Ana"] } },
        { type: "BODY", text: "Vence em {{1}}. Obrigado.", example: { body_text: [["15/12"]] } },
        { type: "BUTTONS", buttons: [{ type: "QUICK_REPLY", text: "Ok" }, { type: "FLOW", text: "Abrir", flow_id: 99, flow_action: "DATA_EXCHANGE" }] },
      ]),
      "aviso_v2",
    );
    expect(d.json).toBeNull();
    expect(d.examples).toEqual({ "header::1": "Ana", "body::1": "15/12" });
    expect(d.quickTexts).toEqual(["Ok"]);
    expect(d.flow).toEqual({ id: "99", text: "Abrir", action: "DATA_EXCHANGE" });
  });

  it.each([
    ["botão de ligar", [{ type: "BODY", text: "Oi" }, { type: "BUTTONS", buttons: [{ type: "PHONE_NUMBER", text: "Ligar", phone_number: "+5511" }] }]],
    ["link com variável", [{ type: "BODY", text: "Oi" }, { type: "BUTTONS", buttons: [{ type: "URL", text: "Ver", url: "https://x.com/{{1}}" }] }]],
    ["carrossel", [{ type: "BODY", text: "Oi" }, { type: "CAROUSEL", cards: [] }]],
    ["cabeçalho de localização", [{ type: "HEADER", format: "LOCATION" }, { type: "BODY", text: "Oi" }]],
  ])("%s vai pelo JSON, sem perder nada", (_n, components) => {
    const d = duplicateOf(row(components), "aviso_v2");
    expect(JSON.parse(d.json!)).toEqual({ name: "aviso_v2", language: "pt_BR", category: "UTILITY", parameter_format: "POSITIONAL", components });
  });
});
