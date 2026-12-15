/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

/**
 * Service Worker do EduIT CRM — gerenciado pelo Serwist.
 *
 * Responsabilidades:
 *  1. Precache do shell do app (gerado em build pelo Serwist).
 *  2. Runtime cache de assets estaticos (defaultCache do Serwist).
 *  3. Push notifications: receber payloads do servidor + clique
 *     abrir/focar a janela na conversa correta.
 *  4. Fallback offline minimo.
 *
 * NAO faz:
 *  - Cache de NENHUMA rota de /api/. Cobre a mídia autenticada
 *    (/api/storage e /api/media), cujas respostas parciais 206 precisam
 *    preservar o Range, e o SSE (/api/sse/messages), que é um stream sem
 *    fim. Vale para o resto da API também: são dados de um tenant, e o
 *    Cache Storage sobrevive ao logout.
 *  - Background sync de mensagens (proxima fase).
 */

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope & {
  __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
};

function isSseRequest(pathname: string, request?: Request): boolean {
  if (pathname.startsWith("/api/sse")) return true;
  return Boolean(request?.headers.get("accept")?.includes("text/event-stream"));
}

/**
 * defaultCache do Serwist também casa navegação e RSC (`pages-rsc`,
 * `pages-rsc-prefetch`). Hard refresh + payload velho = error.tsx
 * ("Algo deu errado") com APIs 200. SSE: `respondWith` aborta o stream.
 */
function skipFragileRuntime<T extends { matcher: unknown }>(rule: T): T {
  const orig = rule.matcher;
  if (typeof orig !== "function") return rule;
  return {
    ...rule,
    matcher: (options: { request?: Request; url: URL }) => {
      const request = options.request;
      if (options.url.pathname.startsWith("/api/")) return false;
      if (options.url.pathname.startsWith("/tutorials/")) return false;
      if (request?.destination === "video") return false;
      if (/\.(mp4|webm|ogv)(\?|$)/i.test(options.url.pathname)) return false;
      if (options.url.pathname.startsWith("/_next/static/chunks/")) return false;
      if (isSseRequest(options.url.pathname, request)) return false;
      if (request?.mode === "navigate") return false;
      if (request?.headers.get("RSC") === "1") return false;
      if (request?.headers.get("Next-Router-Prefetch") === "1") return false;
      return orig(options);
    },
  };
}

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // /api/* não entra no SW: NetworkOnly ainda gera 2 linhas no HAR
    // (página + worker) e um hop extra. Sem matcher, o browser fala
    // com a rede direto — igual SSE. defaultCache já ignora /api/.
    // Rotas de página das chamadas WhatsApp — fora de /api/, então não são
    // cobertas pelas regras acima.
    {
      matcher: ({ sameOrigin, url: { pathname } }) =>
        sameOrigin &&
        (pathname === "/wa-call-permission" ||
          pathname === "/wa-whatsapp-call" ||
          pathname.includes("/whatsapp-calls")),
      method: "POST",
      handler: new NetworkOnly(),
    },
    ...defaultCache.map(skipFragileRuntime),
  ],
});

// Serwist registra um fetch listener que faz respondWith mesmo quando
// nenhuma regra casa — no Chrome isso vira 2 linhas no HAR (página +
// worker) e pode bufferizar text/event-stream. Para API/SSE o browser
// fala com a rede direto.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    url.pathname.startsWith("/api/") ||
    isSseRequest(url.pathname, event.request)
  ) {
    event.stopImmediatePropagation();
  }
});

serwist.addEventListeners();

/**
 * Apaga caches deixadas pelas versões anteriores deste worker.
 * "apis": NetworkFirst de /api/ (24h) — dado autenticado no disco.
 * RSC: payload de rota com hash de chunk velho → ChunkLoadError após deploy.
 */
self.addEventListener("activate", (event: ExtendableEvent) => {
  event.waitUntil(
    Promise.all([
      caches.delete("apis"),
      caches.delete("pages-rsc"),
      caches.delete("pages-rsc-prefetch"),
    ]),
  );
});

// ─────────────────────────────────────────────────────────────────
// PUSH NOTIFICATIONS
// ─────────────────────────────────────────────────────────────────

interface PushPayload {
  title: string;
  body: string;
  /** Caminho relativo a abrir ao clicar — ex: "/inbox?conv=abc". */
  url?: string;
  /** ID unico pra agregar notificacoes da mesma conversa. */
  tag?: string;
  /** Forca exibicao mesmo se outra com mesma tag existe. */
  renotify?: boolean;
  /** URL da imagem grande (preview de midia). */
  image?: string;
  /** Icone customizado por payload (default = icone do app). */
  icon?: string;
  /** Vibration pattern em ms — [vibrate, pause, vibrate, ...]. */
  vibrate?: number[];
  /** Dados arbitrarios pra notificationclick. */
  data?: Record<string, unknown>;
}

/**
 * Primeiro segmento das rotas do layout `(app)` — onde `InboxMessageAlerts`
 * mostra o toast. Lista de propósito (não "tudo menos o público"): rota
 * nova fora da lista só perde a supressão e mostra o push em dobro, em
 * vez de engolir o aviso numa tela sem toast (onboarding, admin, dev).
 */
const APP_SHELL_SEGMENTS = new Set([
  "activities", "ai-agents", "ai-agents-v2", "analytics", "automations",
  "bwipo-chat", "bwipo-keeps", "calls", "campaigns", "companies", "contacts",
  "dashboard", "demands", "developers", "ds-showcase", "email", "fluxo",
  "grupos-whatsapp", "inbox", "job-openings", "logs", "nova-interface", "orbita", "pipeline",
  "rely", "reports", "saleshub", "settings", "showcase", "tarefas",
  "team-chat", "v2-permissions", "widgets",
]);

function isAppShellUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.origin !== self.location.origin) return false;
    return APP_SHELL_SEGMENTS.has(u.pathname.split("/")[1] ?? "");
  } catch {
    return false;
  }
}

/**
 * Push de conversa (`tag` `conv:<id>`) com uma janela do CRM em foco: o
 * toast in-page já avisou. Só `focused` — aba visível atrás de outra
 * janela ainda recebe a notificação. Aba oculta usa a mesma tag no
 * `showNotification` da página, e o SO substitui.
 */
async function inboxToastCoversPush(tag: string | undefined): Promise<boolean> {
  if (!tag?.startsWith("conv:")) return false;
  const windows = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  return windows.some(
    (c) => (c as WindowClient).focused === true && isAppShellUrl(c.url),
  );
}

self.addEventListener("push", (event: PushEvent) => {
  if (!event.data) return;

  let payload: PushPayload;
  try {
    payload = event.data.json() as PushPayload;
  } catch {
    // Fallback: trata como texto puro.
    payload = { title: "Bwipo", body: event.data.text() };
  }

  const {
    title,
    body,
    url = "/inbox",
    tag,
    renotify = false,
    image,
    icon = "/icon.svg",
    vibrate,
    data,
  } = payload;

  const options: NotificationOptions & {
    vibrate?: number[];
    image?: string;
    renotify?: boolean;
  } = {
    body,
    icon,
    badge: "/icon.svg",
    tag,
    renotify,
    image,
    vibrate: vibrate ?? [80, 40, 80],
    data: { url, ...(data ?? {}) },
    requireInteraction: false,
  };

  event.waitUntil(
    (async () => {
      if (await inboxToastCoversPush(tag)) return;
      await self.registration.showNotification(title, options);
    })(),
  );
});

self.addEventListener("notificationclick", (event: NotificationEvent) => {
  event.notification.close();
  const data = (event.notification.data ?? {}) as { url?: string };
  const targetUrl = data.url ?? "/inbox";

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      // Tenta focar uma janela ja aberta do app — economiza memoria
      // e mantem estado do React (queries em cache, scroll position).
      for (const client of allClients) {
        const clientUrl = new URL(client.url);
        const targetFull = new URL(targetUrl, self.location.origin);
        if (clientUrl.origin === targetFull.origin) {
          await client.focus();
          if ("navigate" in client) {
            try {
              await (client as WindowClient).navigate(targetFull.href);
            } catch {
              // Fallback: postMessage pro app fazer router.push.
              (client as WindowClient).postMessage({
                type: "PUSH_NAVIGATE",
                url: targetUrl,
              });
            }
          }
          return;
        }
      }

      await self.clients.openWindow(targetUrl);
    })(),
  );
});

// ─────────────────────────────────────────────────────────────────
// PUSH SUBSCRIPTION CHANGE — re-subscreve automaticamente quando o
// browser invalida a subscription (rotacao de chaves do navegador).
// ─────────────────────────────────────────────────────────────────
// `apiUrl()` de `@/lib/api` não pode ser importado aqui: o minificador do
// build de produção elimina as guardas `typeof window === "undefined"` do
// módulo, o worker avalia `window` e o registro falha inteiro. Caminho
// relativo já vai pro backend pelo rewrite `/api/:path*` do next.config.
self.addEventListener("pushsubscriptionchange", (event: any) => {
  event.waitUntil(
    (async () => {
      try {
        const res = await fetch("/api/push/vapid-public");
        if (!res.ok) return;
        const { publicKey } = (await res.json()) as { publicKey: string };
        const newSub = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
        });
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newSub.toJSON()),
        });
      } catch (err) {
        // eslint-disable-next-line no-console -- service worker: bundle próprio, não importa módulos de @/lib (ver nota acima sobre apiUrl)
        console.error("[sw] pushsubscriptionchange failed:", err);
      }
    })(),
  );
});

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) output[i] = rawData.charCodeAt(i);
  return output;
}

export {};
