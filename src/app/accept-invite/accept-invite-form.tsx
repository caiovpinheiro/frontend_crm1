"use client";

import { apiUrl } from "@/lib/api";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { IconLoader2 as Loader2, IconLogin as LogIn } from "@tabler/icons-react";

import { AuthErrorD4, AuthScreenD4 } from "@/components/ui/auth-screen-d4";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { isNetworkFailure, NETWORK_FAILURE_TEXT } from "@/lib/network-failure";

type Props = {
  token: string;
  invite: {
    email: string;
    role: "ADMIN" | "MANAGER" | "MEMBER";
    inviteeName?: string | null;
  };
  organization: {
    name: string;
    slug?: string | null;
    primaryColor: string | null;
    logoUrl: string | null;
  };
};

const ROLE_LABEL: Record<Props["invite"]["role"], string> = {
  ADMIN: "Administrador",
  MANAGER: "Gestor",
  MEMBER: "Membro",
};

export default function AcceptInviteForm({
  token,
  invite,
  organization,
}: Props) {
  const router = useRouter();
  const d4 = useUiD4Active();
  const [name, setName] = useState(invite.inviteeName?.trim() ?? "");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const bg = organization.primaryColor ?? "#1e3a8a";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError("Informe seu nome.");
      return;
    }
    if (password.length < 8) {
      setError("Senha precisa ter no mínimo 8 caracteres.");
      return;
    }
    if (password !== passwordConfirm) {
      setError("As senhas não coincidem.");
      return;
    }
    setSubmitting(true);
    /** Frase que o servidor mandou para a pessoa (convite vencido etc.); o resto é texto técnico. */
    let serverText: string | null = null;
    try {
      const res = await fetch(apiUrl("/api/invites/accept"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, name, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status < 500 && typeof data?.message === "string") serverText = data.message.trim() || null;
        throw new Error(data?.message ?? "Erro ao aceitar convite.");
      }

      const signInRes = await signIn("credentials", {
        email: invite.email,
        password,
        organizationSlug: organization.slug ?? undefined,
        redirect: false,
      });
      if (!signInRes || signInRes.error) {
        router.push("/login");
        return;
      }
      router.push("/");
      router.refresh();
    } catch (err) {
      if (d4) setError(serverText ?? (isNetworkFailure(err) ? NETWORK_FAILURE_TEXT : "Não foi possível aceitar o convite. Tente de novo."));
      else setError(err instanceof Error ? err.message : "Erro inesperado.");
      setSubmitting(false);
    }
  }

  if (d4) {
    // Nova interface: o desenho da tela Entrar, com os mesmos campos e regras da clássica.
    const field = "mt-1.5 h-11 text-base sm:h-10 sm:text-sm";
    return (
      <AuthScreenD4>
        <div className="flex items-center gap-3">
          <span
            className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg font-bold text-white"
            style={{ backgroundColor: bg }}
            aria-hidden
          >
            {organization.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={organization.logoUrl} alt="" className="size-10 object-contain p-1" />
            ) : (
              organization.name.slice(0, 2).toUpperCase()
            )}
          </span>
          <h1 className="min-w-0 break-words text-xl font-bold text-foreground">Convite para {organization.name}</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Você foi convidado como <strong>{ROLE_LABEL[invite.role]}</strong>. Crie sua senha para entrar no CRM.
        </p>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error ? <AuthErrorD4>{error}</AuthErrorD4> : null}
          <div>
            <Label htmlFor="name">Nome completo</Label>
            <Input
              id="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Seu nome"
              className={field}
            />
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" readOnly value={invite.email} className={field} />
          </div>
          <div>
            <Label htmlFor="pass">Senha</Label>
            <Input
              id="pass"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={field}
            />
          </div>
          <div>
            <Label htmlFor="pass2">Confirmar senha</Label>
            <Input
              id="pass2"
              type="password"
              required
              minLength={8}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              className={field}
            />
          </div>
          <Button type="submit" disabled={submitting} className="h-auto min-h-11 w-full whitespace-normal sm:min-h-10">
            {submitting ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
            Entrar no {organization.name}
          </Button>
        </form>
      </AuthScreenD4>
    );
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4 py-10 dark:bg-zinc-950">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
        <div
          className="flex items-center gap-3 p-6 text-white"
          style={{ backgroundColor: bg }}
        >
          {organization.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={organization.logoUrl}
              alt=""
              className="h-10 w-10 rounded-lg bg-[var(--glass-bg-subtle)] object-contain p-1"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--glass-bg-subtle)] font-bold">
              {organization.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <div className="text-xs uppercase tracking-wider opacity-80">
              Convite para
            </div>
            <div className="text-lg font-semibold">{organization.name}</div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-6">
          <p className="text-sm text-muted-foreground">
            Você foi convidado como{" "}
            <strong>{ROLE_LABEL[invite.role]}</strong>. Crie sua senha para
            entrar no CRM.
          </p>

          {error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          ) : null}

          <div>
            <Label htmlFor="name">Nome completo</Label>
            <Input
              id="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Seu nome"
            />
          </div>

          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" readOnly value={invite.email} />
          </div>

          <div>
            <Label htmlFor="pass">Senha</Label>
            <Input
              id="pass"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="pass2">Confirmar senha</Label>
            <Input
              id="pass2"
              type="password"
              required
              minLength={8}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
            />
          </div>

          <Button type="submit" disabled={submitting}>
            {submitting ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            Entrar no {organization.name}
          </Button>
        </form>
      </div>
    </div>
  );
}
