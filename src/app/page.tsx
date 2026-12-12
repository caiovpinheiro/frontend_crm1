import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { NativeRootGate } from "@/components/layout/native-root-gate";
import { auth } from "@/lib/auth-public";
import { isPublicSiteHost, publicSiteOrigin } from "@/lib/public-site";
import { LANDING_FAQ } from "./landing-faq";
import { LandingClient } from "./landing-client";

const LANDING_TITLE = "Bwipo — CRM com WhatsApp oficial, IA e automações de vendas";
const LANDING_DESCRIPTION =
  "CRM omnichannel com integração oficial à WhatsApp Business Platform (Meta Tech Provider), agentes de IA, automações, campanhas, pipeline com distribuição de leads, telefonia, dashboards, API, webhooks e MCP.";

/**
 * Metadata por host: no apex público a landing é indexável, com canonical
 * absoluto; em subdomínios de tenant, DEV e preview sai `noindex`.
 */
export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host");
  const origin = publicSiteOrigin();
  const ogImage = { url: `${origin}/icon-512.png`, width: 512, height: 512, alt: "Bwipo" };
  return {
    title: LANDING_TITLE,
    description: LANDING_DESCRIPTION,
    alternates: { canonical: `${origin}/` },
    robots: isPublicSiteHost(host)
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: "Bwipo",
      url: `${origin}/`,
      title: LANDING_TITLE,
      description: LANDING_DESCRIPTION,
      images: [ogImage],
    },
    twitter: {
      card: "summary",
      title: LANDING_TITLE,
      description: LANDING_DESCRIPTION,
      images: [ogImage.url],
    },
  };
}

/**
 * Dados estruturados (Organization, WebSite, SoftwareApplication, FAQPage)
 * renderizados no servidor para buscadores e assistentes de IA.
 */
function buildJsonLd(origin: string): string {
  const orgId = `${origin}/#organization`;
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": orgId,
        name: "Bwipo",
        url: `${origin}/`,
        logo: `${origin}/logo-bwipo.png`,
      },
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        name: "Bwipo",
        url: `${origin}/`,
        inLanguage: "pt-BR",
        publisher: { "@id": orgId },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${origin}/#software`,
        name: "Bwipo",
        url: `${origin}/`,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web, Android",
        inLanguage: "pt-BR",
        description: LANDING_DESCRIPTION,
        publisher: { "@id": orgId },
        featureList: [
          "Integração oficial com a WhatsApp Business Platform (Cloud API)",
          "Inbox omnichannel: WhatsApp, Instagram, Messenger, e-mail e webchat",
          "Agentes de inteligência artificial",
          "Automações e fluxos comerciais",
          "Campanhas e WhatsApp Flows",
          "Pipeline com distribuição automática de leads",
          "Gestão de equipes e telefonia",
          "Dashboards e indicadores comerciais",
          "API REST, webhooks e servidor MCP",
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${origin}/#faq`,
        mainEntity: LANDING_FAQ.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  }).replace(/</g, "\\u003c");
}

function LandingJsonLd() {
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: buildJsonLd(publicSiteOrigin()) }}
    />
  );
}

/**
 * Raiz pública. No frontend separado decidimos só com a session (JWT):
 *  - Não logado (web): landing com form de signup.
 *  - Não logado (APK): redireciona para /login (NativeRootGate).
 *  - `?cadastro=empresa`: força a landing mesmo no APK (link "cadastre sua empresa").
 *  - Logado com organizationId: vai pro dashboard.
 *  - Logado sem organizationId mas super-admin: painel /admin.
 */
export default async function RootPage({
  searchParams,
}: {
  searchParams?: Promise<{ cadastro?: string }>;
}) {
  const session = await auth();
  if (session?.user) {
    const u = session.user as {
      id: string;
      organizationId?: string | null;
      isSuperAdmin?: boolean;
    };
    if (u.isSuperAdmin && !u.organizationId) {
      redirect("/admin/organizations");
    }
    if (u.organizationId) {
      redirect("/dashboard");
    }
  }

  const sp = (await searchParams) ?? {};
  if (sp.cadastro === "empresa") {
    return (
      <>
        <LandingJsonLd />
        <LandingClient />
      </>
    );
  }

  return (
    <>
      <LandingJsonLd />
      <NativeRootGate />
    </>
  );
}
