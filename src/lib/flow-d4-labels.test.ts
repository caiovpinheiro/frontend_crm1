import { describe, expect, it } from "vitest"

import { businessHoursText, drawnRouteD4, variableText } from "./flow-d4-labels"
import { outputsFromStepConfig } from "./flow-step-adapter"

describe("businessHoursText", () => {
  it("escreve o horário configurado, sem o nome técnico do fuso", () => {
    const week = { days: [1, 2, 3, 4, 5], from: "08:00", to: "18:00" }
    expect(businessHoursText({ schedule: [week], timezone: "America/Sao_Paulo" })).toBe("Seg. a sex., 8h às 18h")
    expect(businessHoursText({ schedule: [week, { days: [6], from: "09:00", to: "12:30" }] })).toBe("Seg. a sex., 8h às 18h · Sáb., 9h às 12h30")
    expect(businessHoursText({ schedule: [{ days: [0, 6], from: "09:00", to: "12:00" }] })).toBe("Sáb. e dom., 9h às 12h")
    expect(businessHoursText({ schedule: [week], timezone: "America/Porto_Velho" })).toBe("Seg. a sex., 8h às 18h (horário de Porto Velho)")
  })
  it("sem horário diz que falta", () => {
    for (const c of [undefined, {}, { schedule: [] }, { schedule: [{ days: [] }] }]) {
      expect(businessHoursText(c)).toBe("Sem horário definido · horário de Brasília")
    }
  })
})

describe("drawnRouteD4", () => {
  it("muda só a cor do caminho normal; o tipo guardado continua igual", () => {
    const outs = outputsFromStepConfig("business_hours", {})
    const off = outs.find((o) => o.key === "false")
    expect(drawnRouteD4("business_hours", off)).toBe("navigation")
    expect(off?.kind).toBe("error")
    const fail = outputsFromStepConfig("webhook", {}).find((o) => o.key === "failure")
    expect(drawnRouteD4("webhook", fail)).toBe("error")
  })
})

describe("variableText", () => {
  it("troca a variável pelo nome dela, sem inventar dado", () => {
    expect(variableText("Olá {{nome}}!")).toBe("Olá [nome]!")
    expect(variableText("Olá {{contato.nome}}")).toBe("Olá [Nome do contato]")
    expect(variableText("Pedido {{1}}")).toBe("Pedido [campo 1 do modelo]")
    expect(variableText("{{ campo_livre }} e texto")).toBe("[campo livre] e texto")
    expect(variableText("sem variável")).toBe("sem variável")
  })
})
