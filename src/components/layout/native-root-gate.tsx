"use client";

/**
 * No APK (Capacitor), `/` não deve mostrar a landing de signup —
 * o app é só para quem já tem conta. Redireciona para `/login`.
 *
 * Web: a landing sai renderizada no servidor (SEO e crawlers de IA que não
 * executam JavaScript). No APK, o script inline do `layout.tsx` marca o
 * `<html>` com `.plt-native` antes do primeiro paint: a landing fica oculta
 * por CSS e só o fundo do splash aparece até o redirect.
 */

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { LandingClient } from "@/app/landing-client";
import { isNativePlatform } from "@/lib/native/capacitor";

export function NativeRootGate() {
  const router = useRouter();

  useEffect(() => {
    if (isNativePlatform()) {
      router.replace("/login");
    }
  }, [router]);

  return (
    <>
      <div
        className="hidden min-h-dvh items-center justify-center [.plt-native_&]:flex"
        style={{ background: "#0d1b3e" }}
        aria-busy="true"
        aria-label="Carregando"
      />
      <div className="[.plt-native_&]:hidden">
        <LandingClient />
      </div>
    </>
  );
}
