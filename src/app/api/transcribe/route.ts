/**
 * POST /api/transcribe  (rota frontend — servidor Next.js)
 *
 * Só ENCAMINHA ao backend (`POST {API}/api/transcribe`), com o cookie da
 * sessão. O backend baixa o áudio da própria empresa, aplica o cache, os
 * limites por empresa (Etapa 2.1) e a política do piloto "só credenciais
 * próprias" antes de usar a chave de transcrição. Esta rota não tem chave
 * nenhuma: antes chamava o Groq direto com a chave do servidor do frontend,
 * por fora de todas essas travas.
 *
 * Body : { url: string }
 * Resp : { transcript: string } | { error, code? } (status do backend)
 */
import { logger } from "@/lib/logger";
import { NextResponse, type NextRequest } from "next/server";

function backendBase(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").trim().replace(/\/$/, "");
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON inválido." }, { status: 400 });
  }
  const url = (body as Record<string, unknown>)?.url;
  if (typeof url !== "string" || !url) {
    return NextResponse.json({ error: "Campo 'url' é obrigatório." }, { status: 400 });
  }

  const base = backendBase();
  if (!base) {
    return NextResponse.json({ error: "Transcrição indisponível: API não configurada." }, { status: 503 });
  }

  let res: Response;
  try {
    res = await fetch(`${base}/api/transcribe`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: request.headers.get("cookie") ?? "",
      },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(90_000),
      redirect: "error",
    });
  } catch (err) {
    logger.error("transcribe", "backend fetch error", err);
    return NextResponse.json({ error: "Timeout ou falha de rede na transcrição." }, { status: 504 });
  }

  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!data) {
    return NextResponse.json({ error: `Transcrição falhou (${res.status}).` }, { status: res.ok ? 502 : res.status });
  }
  const headers: Record<string, string> = {};
  const retryAfter = res.headers.get("retry-after");
  if (retryAfter) headers["Retry-After"] = retryAfter;
  return NextResponse.json(data, { status: res.status, headers });
}
