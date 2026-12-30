"use client";

import type { ReactNode } from "react";
import { IconAlertCircle } from "@tabler/icons-react";

import { AuthSurface } from "@/components/ui/auth-surface";
import { HeroGeometric } from "@/components/ui/hero-geometric";

/**
 * Moldura das telas de antes do login que ainda tinham o visual antigo (Cadastro por
 * convite e Aceitar convite) na nova interface: o mesmo fundo, logo, cartão e rodapé
 * da tela Entrar (`login/client-page.tsx`).
 */
export function AuthScreenD4({ children }: { children: ReactNode }) {
  return (
    <HeroGeometric color1="#a78bfa" color2="#f472b6" speed={1}>
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="flex w-full max-w-sm flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-bwipo-white.png" alt="Bwipo" className="mb-8 h-12 w-auto max-w-[220px] object-contain" />
          <AuthSurface>{children}</AuthSurface>
          <p className="mt-6 text-center text-[12px] text-white/75">Acesso restrito · Bwipo</p>
        </div>
      </main>
    </HeroGeometric>
  );
}

/** Título e linha de apoio do cartão, como em "Entrar na sua conta". */
export function AuthHeadingD4({ title, text }: { title: string; text: ReactNode }) {
  return (
    <div>
      <h1 className="text-xl font-bold text-foreground">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

/** Aviso de erro do formulário, como o da tela Entrar. */
export function AuthErrorD4({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
    >
      <IconAlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span className="flex-1">{children}</span>
    </div>
  );
}
