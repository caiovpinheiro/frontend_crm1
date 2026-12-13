"use client";

import { apiUrl } from "@/lib/api";
import Link from "next/link";
import * as React from "react";
import { motion } from "framer-motion";
import { IconArrowRight as ArrowRight, IconCircleCheck as CheckCircle2, IconLayoutKanban as KanbanSquare, IconLoader2 as Loader2, IconMessageCircle as MessageCircle, IconSparkles as Sparkles, IconUsers as Users } from "@tabler/icons-react";

import {
  TURNSTILE_SITE_KEY,
  TurnstileWidget,
  type TurnstileHandle,
} from "@/components/auth/turnstile-widget";
import { AUTH_CARD_CLASS } from "@/components/ui/auth-surface";
import { Button } from "@/components/ui/button";
import { HeroGeometric } from "@/components/ui/hero-geometric";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  buildTenantUrl,
  getTenantBaseDomain,
  tenantHostPreview,
} from "@/lib/tenant-url";
import { cn } from "@/lib/utils";

import { LandingSections, SIGNUP_ANCHOR_ID } from "./landing-sections";

/**
 * Landing publica. Hero + features + form de signup na mesma tela.
 * Ao submeter, chama POST /api/signup (cria Org + User ADMIN em
 * transacao). O admin confirma o e-mail em `{tenantUrl}/verify-email`
 * antes de entrar no wizard.
 */
export function LandingClient() {
  return (
    <HeroGeometric color1="#3B82F6" color2="#F0F9FF" speed={1} fixedBackground>
    <main className="min-h-dvh text-white">
      <Header />
      <section className="relative mx-auto max-w-6xl px-6 py-12 md:py-20">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div className="flex flex-col justify-center">
            <div className="mb-5 flex items-center gap-2">
              <Sparkles className="size-4 shrink-0 text-[var(--color-sky-muted)]" />
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-sky-muted)]">
                Feito para vender mais
              </p>
            </div>
            <motion.h1
              className="font-heading text-4xl font-bold leading-[1.05] tracking-tight text-white md:text-5xl lg:text-6xl"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
            >
              Seu CRM, seu funil,<br />seu time — em um lugar só.
            </motion.h1>
            <motion.p
              className="mt-5 max-w-xl text-base text-white md:text-lg"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.12, ease: [0.25, 0.46, 0.45, 0.94] }}
            >
              Cadastre sua empresa em 30 segundos e comece a centralizar
              conversas de WhatsApp, pipeline de vendas e equipe no mesmo
              dashboard.
            </motion.p>
            <div
              className="mt-8 overflow-hidden rounded-xl border border-white/[0.06]"
              style={{ backgroundColor: "rgba(10, 18, 34, 0.88)" }}
            >
              <motion.ul
                className="px-3.5"
                initial="hidden"
                animate="show"
                variants={featureListVariants}
              >
                <Feature
                  icon={MessageCircle}
                  label="Inbox unificado"
                  desc="WhatsApp, Instagram, e-mail e webchat no mesmo lugar."
                />
                <Feature
                  icon={KanbanSquare}
                  label="Kanban de vendas"
                  desc="Funil customizável com automações e metas."
                />
                <Feature
                  icon={Users}
                  label="Time colaborativo"
                  desc="Convide gestores e atendentes, defina permissões."
                />
                <Feature
                  icon={CheckCircle2}
                  label="Zero setup"
                  desc="Crie sua conta e já entra no wizard guiado."
                />
              </motion.ul>
            </div>
          </div>

          <SignupCard />
        </div>
      </section>

      <LandingSections />

      <footer className="border-t border-[var(--glass-border-subtle)] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-6 text-center text-sm text-white md:flex-row md:justify-between md:text-left">
          <span>© {new Date().getFullYear()} Bwipo. Todos os direitos reservados.</span>
          <span className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 md:justify-end">
            <Link
              href="/politica-de-privacidade"
              className="font-semibold text-white hover:underline"
            >
              Política de privacidade
            </Link>
            <span>
              Já tem conta?{" "}
              <Link href="/login" className="font-semibold text-white hover:underline">
                Entrar
              </Link>
            </span>
          </span>
        </div>
      </footer>
    </main>
    </HeroGeometric>
  );
}

function Header() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
      <div className="flex items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-bwipo-white.png"
          alt="Bwipo"
          className="h-11 w-auto max-w-[180px] object-contain"
        />
      </div>
      <Link
        href="/login"
        className="text-base font-semibold text-white hover:underline"
      >
        Entrar →
      </Link>
    </header>
  );
}

const featureListVariants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.06, delayChildren: 0.2 },
  },
};

const featureItemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
};

function Feature({
  icon: Icon,
  label,
  desc,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  desc: string;
}) {
  return (
    <motion.li
      className="flex gap-3 border-b border-white/[0.06] py-2.5 last:border-b-0"
      variants={featureItemVariants}
    >
      <div
        className="flex size-9 shrink-0 items-center justify-center rounded-md text-white"
        style={{ backgroundColor: "rgba(255, 255, 255, 0.06)" }}
      >
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <div className="text-[17px] font-semibold leading-snug text-white">
          {label}
        </div>
        <div
          className="mt-0.5 text-[14px] leading-[1.45]"
          style={{ color: "rgba(255, 255, 255, 0.72)" }}
        >
          {desc}
        </div>
      </div>
    </motion.li>
  );
}

function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function SignupCard() {
  const [organizationName, setOrganizationName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [adminName, setAdminName] = React.useState("");
  const [adminEmail, setAdminEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = React.useState<string | null>(null);
  const captchaRef = React.useRef<TurnstileHandle>(null);
  // Etapa 2.1: o super-admin pode fechar o cadastro público. `null` = ainda
  // não sabemos (ou a consulta falhou): o formulário segue e o POST decide.
  const [signupsOpen, setSignupsOpen] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch(apiUrl("/api/signup"), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { open?: unknown } | null) => {
        if (!cancelled && d && typeof d.open === "boolean") setSignupsOpen(d.open);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-gera slug do nome da empresa enquanto user nao editar slug.
  React.useEffect(() => {
    if (!slugTouched) setSlug(slugify(organizationName));
  }, [organizationName, slugTouched]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (organizationName.trim().length < 2) {
      setError("Informe o nome da empresa.");
      return;
    }
    if (slug.length < 2) {
      setError("Slug inválido.");
      return;
    }
    if (adminName.trim().length < 2) {
      setError("Informe seu nome.");
      return;
    }
    if (password.length < 8) {
      setError("Senha precisa ter no mínimo 8 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("As senhas não coincidem.");
      return;
    }
    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setError("Conclua a verificação anti-robô.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(apiUrl("/api/signup"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName: organizationName.trim(),
          slug,
          adminName: adminName.trim(),
          adminEmail: adminEmail.trim().toLowerCase(),
          password,
          ...(captchaToken ? { captchaToken } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        slug?: string;
        tenantUrl?: string;
        organizationSlug?: string;
      };
      if (!res.ok) {
        if (res.status === 403) setSignupsOpen(false);
        // Token do captcha é de uso único: qualquer falha pede um novo.
        captchaRef.current?.reset();
        throw new Error(data?.message ?? "Erro ao criar conta.");
      }

      const resolvedSlug =
        data.slug ?? data.organizationSlug ?? slug;
      const destinationBase =
        (typeof data.tenantUrl === "string" && data.tenantUrl) ||
        buildTenantUrl(resolvedSlug);

      window.location.assign(
        `${destinationBase.replace(/\/$/, "")}/verify-email?email=${encodeURIComponent(adminEmail.trim().toLowerCase())}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div
      id={SIGNUP_ANCHOR_ID}
      className="relative scroll-mt-6"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.08, ease: [0.25, 0.46, 0.45, 0.94] }}
    >
      <div className="absolute -inset-2 rounded-3xl bg-linear-to-br from-primary/20 via-primary/5 to-transparent blur-2xl" />
      <form onSubmit={submit} className={AUTH_CARD_CLASS}>
        <div>
          <h2 className="text-xl font-bold text-foreground">Crie sua conta grátis</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Você vira o admin da organização. Sem cartão de crédito.
          </p>
        </div>

        {error ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        <div>
          <Label htmlFor="org-name">Nome da empresa *</Label>
          <Input
            id="org-name"
            required
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
            placeholder="Acme Ltda"
            autoComplete="organization"
          />
        </div>

        <div>
          <Label htmlFor="slug">
            URL da sua conta
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              (subdomínio do workspace)
            </span>
          </Label>
          <div className="flex items-center gap-2 rounded-lg border border-input bg-transparent px-3 focus-within:ring-2 focus-within:ring-ring">
            <input
              id="slug"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9-]/g, "")
                    .slice(0, 40),
                );
              }}
              className={cn(
                "min-w-0 flex-1 bg-transparent py-2 text-sm outline-none",
              )}
              placeholder="acme"
              autoComplete="off"
            />
            <span className="shrink-0 text-xs text-muted-foreground">
              .{getTenantBaseDomain()}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Seu CRM ficará em{" "}
            <span className="font-medium text-foreground">
              {tenantHostPreview(slug)}
            </span>
          </p>
        </div>

        <div>
          <Label htmlFor="admin-name">Seu nome *</Label>
          <Input
            id="admin-name"
            required
            value={adminName}
            onChange={(e) => setAdminName(e.target.value)}
            placeholder="Marcelo Silva"
            autoComplete="name"
          />
        </div>

        <div>
          <Label htmlFor="admin-email">Email *</Label>
          <Input
            id="admin-email"
            required
            type="email"
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            placeholder="voce@empresa.com"
            autoComplete="email"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="password">Senha *</Label>
            <Input
              id="password"
              required
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          <div>
            <Label htmlFor="confirm">Confirmar *</Label>
            <Input
              id="confirm"
              required
              type="password"
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
            />
          </div>
        </div>

        <TurnstileWidget ref={captchaRef} onToken={setCaptchaToken} className="mt-1" />

        {signupsOpen === false ? (
          <p className="rounded-md border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
            Novos cadastros estão temporariamente fechados. Fale com o suporte da Bwipo para criar
            sua conta.
          </p>
        ) : null}

        <Button type="submit" disabled={loading || signupsOpen === false} className="mt-2">
          {loading ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <ArrowRight className="ml-0 mr-2 size-4" />
          )}
          Criar empresa e continuar
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          Ao criar, você concorda com os termos de uso da Bwipo.
        </p>
      </form>
    </motion.div>
  );
}
