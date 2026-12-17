/**
 * Funis do mock da prévia com `number`, como a API: o Dashboard grava o funil
 * na URL como `?pipeline=N`. Sem `number` a URL voltava sem funil, a tela
 * escolhia o padrão de novo e entrava em laço (React #185, "Algo deu errado").
 */
import { describe, expect, it } from "vitest";

import { pipelineUrlParam } from "@/features/pipeline-v2/hooks/use-pipeline-url-sync";
import { findMockResponse } from "@/lib/preview-mocks";

describe("mock da prévia — GET /api/pipelines", () => {
  it("cada funil tem número público para a URL", async () => {
    const res = findMockResponse(new URL("http://localhost/api/pipelines"), { method: "GET" });
    expect(res).toBeTruthy();
    const pipelines = (await res!.json()) as { id: string; number?: number }[];
    expect(pipelines.length).toBeGreaterThan(0);
    for (const p of pipelines) expect(pipelineUrlParam(p)).toMatch(/^\d+$/);
    expect(new Set(pipelines.map((p) => p.number)).size).toBe(pipelines.length);
  });
});
