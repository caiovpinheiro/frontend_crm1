/** @vitest-environment jsdom */
/** Canais na nova interface: aviso de canais desconectados e ícone do QR Code. */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import type { ApiChannel } from "@/components/channels/types";
import { toast } from "sonner";
import { ChannelsCardsD4 } from "./channels-d4";

afterEach(cleanup);

const ch = (id: string, name: string, status: string, provider = "META_CLOUD_API", type = "WHATSAPP") =>
  ({ id, name, status, provider, type, phoneNumber: null, createdAt: "2026-01-01T10:00:00Z" }) as unknown as ApiChannel;

function Host({ all, onConnect = vi.fn(), onConfigure = vi.fn() }: { all: ApiChannel[]; onConnect?: (c: ApiChannel) => void; onConfigure?: (c: ApiChannel) => void }) {
  return (
    <ChannelsCardsD4
      all={all}
      channels={all}
      typeLabel={{}}
      typeIcon={{}}
      statusLabel={{}}
      pendingId={null}
      refreshing={false}
      onRefresh={vi.fn()}
      onAdd={vi.fn()}
      onClearFilters={vi.fn()}
      onConnect={onConnect}
      onQr={vi.fn()}
      onConfigure={onConfigure}
      onDisconnect={vi.fn()}
      onDelete={vi.fn()}
    />
  );
}

it("um canal desconectado: diz o nome e Reconectar age nele", () => {
  const onConnect = vi.fn();
  render(<Host all={[ch("1", "Vendas", "DISCONNECTED"), ch("2", "Suporte", "CONNECTED")]} onConnect={onConnect} />);
  expect(screen.getByText("Vendas desconectado")).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: /Reconectar.*Vendas/ })[0]!);
  expect(onConnect).toHaveBeenCalledWith(expect.objectContaining({ id: "1" }));
});

it("dois desconectados: o aviso fala do primeiro, e a lista continua inteira", () => {
  render(<Host all={[ch("1", "Vendas", "DISCONNECTED"), ch("2", "Suporte", "CONNECTED"), ch("3", "Loja", "FAILED")]} />);
  expect(screen.getByText("Vendas desconectado")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /desconectados/ })).toBeNull();
  expect(within(screen.getByRole("list", { name: "Canais" })).getAllByRole("heading")).toHaveLength(3);
});

it("Ver QR em qualquer canal aguardando a leitura ou conectando", () => {
  render(<Host all={[ch("1", "QR", "QR_READY", "BAILEYS_MD"), ch("2", "Oficial", "CONNECTED"), ch("3", "Meta", "CONNECTING")]} />);
  expect(screen.getAllByRole("button", { name: /Ver QR/ }).map((b) => b.textContent)).toEqual(["Ver QR de QR", "Ver QR de Meta"]);
});

it("Instagram desconectado não promete que as mensagens param", () => {
  render(<Host all={[ch("1", "Insta", "DISCONNECTED", "META_CLOUD_API", "INSTAGRAM")]} />);
  expect(screen.queryByText(/não chegam|não recebe/)).toBeNull();
});

it("dados que faltam: selo ao lado do nome e — no valor", () => {
  render(<Host all={[ch("1", "Vendas", "CONNECTED")]} />);
  const dt = [...document.querySelectorAll("dt")].find((e) => e.textContent?.startsWith("Equipe padrão"))!;
  expect(dt.querySelector(".d4-badge")?.textContent).toBe("Dado pendente");
  expect(dt.nextElementSibling?.textContent).toBe("—");
});

it("⋯ do canal: teste desligado, e identificador também quando o cartão não mostra nenhum; Desconectar em vermelho só promete parar onde o servidor para", () => {
  render(<Host all={[ch("1", "Vendas", "CONNECTED"), ch("2", "Insta", "CONNECTED", "META_CLOUD_API", "INSTAGRAM")]} />);
  const open = (name: string) => fireEvent.click(screen.getByRole("button", { name: `Mais ações de ${name}` }));
  open("Vendas");
  for (const n of [/^Enviar mensagem de teste/, /^Copiar identificador/])
    expect((screen.getByRole("menuitem", { name: n }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText("Para de receber mensagens")).toBeTruthy();
  fireEvent.keyDown(screen.getByRole("menuitem", { name: /^Desconectar/ }), { key: "Escape" });
  open("Insta");
  expect(screen.getByRole("menuitem", { name: /^Desconectar/ })).toBeTruthy();
  expect(screen.queryByText("Para de receber mensagens")).toBeNull();
});

it("Saudação automática: no webchat leva ao Configurar daquele canal; nos outros o selo fica", () => {
  const onConfigure = vi.fn();
  render(<Host all={[ch("1", "Vendas", "CONNECTED"), ch("2", "Site", "CONNECTED", "WEBCHAT", "WEBCHAT")]} onConfigure={onConfigure} />);
  const [zap, site] = [...document.querySelectorAll("dt")].filter((e) => e.textContent?.startsWith("Saudação automática"));
  expect(zap!.querySelector(".d4-badge")?.textContent).toBe("Dado pendente");
  expect(zap!.nextElementSibling?.textContent).toBe("—");
  expect(site!.querySelector(".d4-badge")).toBeNull();
  expect(site!.nextElementSibling?.textContent).toBe("Veja em Configurar");
  fireEvent.click(within(site!.nextElementSibling as HTMLElement).getByRole("button", { name: "Configurar" }));
  expect(onConfigure).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: "2" }));
});

it("Copiar identificador: copia o número escrito no cartão, sem ler nenhum campo reservado do canal", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", Object.assign(Object.create(window.navigator), { clipboard: { writeText } }));
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  const success = vi.spyOn(toast, "success");
  const base = { ...ch("1", "Vendas", "CONNECTED"), phoneNumber: "5511999990007" };
  const read: string[] = [];
  const used = ["id", "name", "status", "provider", "type", "phoneNumber"];
  const canal = new Proxy(base, {
    get(target, key, self) {
      if (typeof key === "string" && !used.includes(key)) read.push(key);
      return Reflect.get(target, key, self);
    },
  });
  render(<Host all={[canal]} />);
  fireEvent.click(screen.getByRole("button", { name: "Mais ações de Vendas" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Copiar identificador" }));
  await vi.waitFor(() => expect(success).toHaveBeenCalledWith("Copiado"));
  const copied = writeText.mock.calls[0]![0] as string;
  expect(copied).toContain("99999-0007");
  expect(screen.getByRole("heading", { name: "Vendas" }).nextElementSibling?.textContent).toBe(`WHATSAPP · ${copied}`);
  expect(read).toEqual([]);
  expect(request).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

it("Copiar identificador: webchat com chave e Instagram com usuário ficam desligados, porque o cartão não os mostra", () => {
  const site = { ...ch("1", "Site", "CONNECTED", "WEBCHAT", "WEBCHAT"), publicKey: "chave-de-teste", config: { publicKey: "chave-de-teste" } };
  const insta = { ...ch("2", "Insta", "CONNECTED", "META_CLOUD_API", "INSTAGRAM"), config: { username: "loja" } };
  for (const c of [site, insta]) {
    render(<Host all={[c]} />);
    fireEvent.click(screen.getByRole("button", { name: `Mais ações de ${c.name}` }));
    expect((screen.getByRole("menuitem", { name: "Copiar identificador" }) as HTMLButtonElement).disabled).toBe(true);
    expect(document.body.textContent).not.toMatch(/chave-de-teste|loja/);
    cleanup();
  }
});
