import { describe, expect, it } from "vitest";

import { copyNameOf, duplicateOf, tplButtonsOf } from "./wa-template-dialog-d4";
import { waChannelLabel } from "./wa-templates-list-d4";

const row = (components: unknown[], extra: Record<string, unknown> = {}) => ({
  id: "1",
  name: "aviso",
  status: "APPROVED",
  category: "UTILITY",
  language: "pt_BR",
  components,
  ...extra,
});

/** O que o servidor monta com o que a janela envia (`message-templates/route.ts` do backend). */
function sentOf(d: ReturnType<typeof duplicateOf>, headerHandle = "") {
  const keys = (component: string) => d.slots.filter((s) => s.component === component).map((s) => ({ key: s.key, ex: d.examples[s.id] }));
  const example = (kind: "header" | "body") => {
    const ks = keys(kind);
    if (!ks.length) return {};
    if (d.parameterFormat === "NAMED") return { example: { [`${kind}_text_named_params`]: ks.map((k) => ({ param_name: k.key, example: k.ex })) } };
    const vals = ks.sort((a, b) => Number(a.key) - Number(b.key)).map((k) => k.ex);
    return { example: { [`${kind}_text`]: kind === "body" ? [vals] : vals } };
  };
  const buttons = tplButtonsOf(d);
  const auth = d.category === "AUTHENTICATION";
  const components: unknown[] = [];
  if (d.headerFormat === "TEXT") components.push({ type: "HEADER", format: "TEXT", text: d.headerText, ...example("header") });
  else if (d.headerFormat !== "NONE") components.push({ type: "HEADER", format: d.headerFormat, example: { header_handle: [headerHandle] } });
  if (auth) {
    components.push({ type: "BODY", text: d.body, add_security_recommendation: d.addSecurityRecommendation });
    if (d.codeExpirationMinutes) components.push({ type: "FOOTER", code_expiration_minutes: d.codeExpirationMinutes });
    components.push({ type: "BUTTONS", buttons: [{ type: "OTP", otp_type: "COPY_CODE", text: d.otpButtonText }] });
  } else {
    components.push({ type: "BODY", text: d.body, ...example("body") });
    if (d.footer) components.push({ type: "FOOTER", text: d.footer });
    if (buttons.length) components.push({ type: "BUTTONS", buttons });
  }
  return { name: d.name, language: d.language, category: d.category, components };
}

const QR = (text: string) => ({ type: "QUICK_REPLY", text });
const LINK = (text: string) => ({ type: "URL", text, url: `https://atlas.exemplo.com/${text}` });
const FLOW = { type: "FLOW", text: "Abrir", flow_id: "99", flow_action: "NAVIGATE" };
const BODY = { type: "BODY", text: "Oi, tudo bem?" };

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

  it.each([
    [
      "com número, links antes das respostas",
      {
        category: "MARKETING",
        language: "en_US",
        parameter_format: "POSITIONAL",
        components: [
          { type: "HEADER", format: "TEXT", text: "Fatura de {{1}} aqui", example: { header_text: ["dezembro"] } },
          { type: "BODY", text: "Olá, {{2}}! Vence em {{1}}. Obrigado.", example: { body_text: [["15/12", "Helena"]] } },
          { type: "FOOTER", text: "Atlas" },
          { type: "BUTTONS", buttons: [LINK("fatura"), LINK("site"), FLOW, QR("Já paguei"), QR("Depois")] },
        ],
      },
    ],
    [
      "com nome, respostas antes dos links",
      {
        category: "UTILITY",
        language: "es",
        parameter_format: "NAMED",
        components: [
          {
            type: "BODY",
            text: "Olá, {{cliente}}! Vence em {{data}}. Obrigado.",
            example: { body_text_named_params: [{ param_name: "cliente", example: "Helena" }, { param_name: "data", example: "15/12" }] },
          },
          { type: "BUTTONS", buttons: [QR("Ok"), LINK("fatura"), FLOW] },
        ],
      },
    ],
  ])("a cópia é igual ao original, só muda o nome: %s", (_n, tpl) => {
    const d = duplicateOf({ id: "1", name: "aviso", status: "APPROVED", ...tpl }, "aviso_v2");
    expect(d.json).toBeNull();
    expect(d.parameterFormat).toBe(tpl.parameter_format);
    expect(sentOf(d)).toEqual({ name: "aviso_v2", language: tpl.language, category: tpl.category, components: tpl.components });
  });

  it.each(["IMAGE", "VIDEO", "DOCUMENT"])("cabeçalho com arquivo (%s): tudo vai junto, menos o arquivo", (format) => {
    const components = [
      { type: "HEADER", format, example: { header_handle: ["https://meta.exemplo/antigo"] } },
      BODY,
      { type: "BUTTONS", buttons: [LINK("fatura"), QR("Ok")] },
    ];
    const d = duplicateOf(row(components), "aviso_v2");
    expect(d.json).toBeNull();
    expect(d.headerFormat).toBe(format);
    expect(sentOf(d, "https://meta.exemplo/antigo").components).toEqual(components);
  });

  it("lista as variáveis do cabeçalho antes das do texto, como em Criar template", () => {
    const components = [
      // A ordem em que a Meta devolve as partes não muda a lista.
      { type: "BODY", text: "Vence em {{1}}, {{2}}.", example: { body_text: [["15/12", "Helena"]] } },
      { type: "HEADER", format: "TEXT", text: "Fatura de {{1}}", example: { header_text: ["dezembro"] } },
    ];
    const d = duplicateOf(row(components), "aviso_v2");
    expect(d.slots.map((s) => s.id)).toEqual(["header::1", "body::1", "body::2"]);
    expect(d.examples).toEqual({ "header::1": "dezembro", "body::1": "15/12", "body::2": "Helena" });
    // O que vai para a Meta continua igual.
    expect(sentOf(d).components).toEqual([components[1], components[0]]);
  });

  it.each([
    ["com aviso e prazo", { add_security_recommendation: true }, [{ type: "FOOTER", code_expiration_minutes: 5 }]],
    ["sem aviso e sem prazo", { add_security_recommendation: false }, []],
  ])("Autenticação %s", (_n, extra, footer) => {
    const base = [{ type: "BODY", text: "{{1}} é o seu código.", ...extra }, ...footer];
    const otp = { type: "OTP", otp_type: "COPY_CODE", text: "Copiar" };
    const d = duplicateOf(row([...base, { type: "BUTTONS", buttons: [otp] }], { category: "AUTHENTICATION" }), "aviso_v2");
    expect(d.json).toBeNull();
    expect(sentOf(d)).toEqual({ name: "aviso_v2", language: "pt_BR", category: "AUTHENTICATION", components: [...base, { type: "BUTTONS", buttons: [otp] }] });
  });

  it("Autenticação com preenchimento automático vai pelo JSON", () => {
    const components = [
      { type: "BODY", text: "{{1}} é o seu código." },
      { type: "BUTTONS", buttons: [{ type: "OTP", otp_type: "ONE_TAP", text: "Preencher", package_name: "com.x" }] },
    ];
    const d = duplicateOf(row(components, { category: "AUTHENTICATION" }), "aviso_v2");
    expect(JSON.parse(d.json!)).toEqual({ name: "aviso_v2", language: "pt_BR", category: "AUTHENTICATION", components });
  });

  it.each([
    ["formulário antes do link", [FLOW, LINK("fatura")]],
    ["tipos intercalados", [QR("A"), LINK("fatura"), QR("B")]],
    ["formulário com tela de início", [{ ...FLOW, navigate_screen: "INICIO" }]],
    ["formulário sem ação", [{ type: "FLOW", text: "Abrir", flow_id: "99" }]],
  ])("ordem ou campo que o formulário não repete vai pelo JSON: %s", (_n, buttons) => {
    const components = [BODY, { type: "BUTTONS", buttons }];
    expect(JSON.parse(duplicateOf(row(components), "aviso_v2").json!).components).toEqual(components);
  });
});

it("rótulo do canal: telefone com a máscara de Canais; sem número, só o nome", () => {
  expect(waChannelLabel({ name: "Comercial", phoneNumber: "5511987654321" })).toBe("Comercial · +55 (11) 98765-4321");
  expect(waChannelLabel({ name: "Comercial", phoneNumber: "ramal" })).toBe("Comercial · ramal");
  expect(waChannelLabel({ name: "Comercial", phoneNumber: null })).toBe("Comercial");
});
