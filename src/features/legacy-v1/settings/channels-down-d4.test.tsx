/** @vitest-environment jsdom */
/** Canais na nova interface: aviso de canais desconectados e ícone do QR Code. */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";

import type { ApiChannel } from "@/components/channels/types";
import { ChannelsCardsD4 } from "./channels-d4";

afterEach(cleanup);

const ch = (id: string, name: string, status: string, provider = "META_CLOUD_API", type = "WHATSAPP") =>
  ({ id, name, status, provider, type, phoneNumber: null, createdAt: "2026-01-01T10:00:00Z" }) as unknown as ApiChannel;
const isDown = (c: ApiChannel) => c.status === "DISCONNECTED" || c.status === "FAILED";

function Host({ all, onConnect = vi.fn() }: { all: ApiChannel[]; onConnect?: (c: ApiChannel) => void }) {
  const [only, setOnly] = useState(false);
  return (
    <ChannelsCardsD4
      all={all}
      channels={only ? all.filter(isDown) : all}
      typeLabel={{}}
      typeIcon={{}}
      statusLabel={{}}
      pendingId={null}
      refreshing={false}
      onRefresh={vi.fn()}
      onAdd={vi.fn()}
      onClearFilters={vi.fn()}
      onlyDown={only}
      onOnlyDown={setOnly}
      onConnect={onConnect}
      onQr={vi.fn()}
      onConfigure={vi.fn()}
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

it("dois desconectados: conta, nomes e o botão mostra só eles", () => {
  render(<Host all={[ch("1", "Vendas", "DISCONNECTED"), ch("2", "Suporte", "CONNECTED"), ch("3", "Loja", "FAILED")]} />);
  expect(screen.getByText("2 canais desconectados")).toBeTruthy();
  expect(screen.getByText("Vendas, Loja")).toBeTruthy();
  const list = () => within(screen.getByRole("list", { name: "Canais" })).getAllByRole("heading").map((h) => h.textContent);
  expect(list()).toEqual(["Vendas", "Suporte", "Loja"]);
  fireEvent.click(screen.getByRole("button", { name: "Ver os desconectados" }));
  expect(list()).toEqual(["Vendas", "Loja"]);
  fireEvent.click(screen.getByRole("button", { name: "Ver todos os canais" }));
  expect(list()).toHaveLength(3);
});

it("ícone de QR só no WhatsApp por QR Code", () => {
  const { container } = render(<Host all={[ch("1", "QR", "DISCONNECTED", "BAILEYS_MD"), ch("2", "Oficial", "DISCONNECTED"), ch("3", "Meta", "CONNECTING")]} />);
  expect(container.querySelectorAll(".tabler-icon-qrcode")).toHaveLength(1);
  expect(screen.queryByRole("button", { name: /Ver QR/ })).toBeNull();
});

it("Instagram desconectado não promete que as mensagens param", () => {
  render(<Host all={[ch("1", "Insta", "DISCONNECTED", "META_CLOUD_API", "INSTAGRAM")]} />);
  expect(screen.queryByText(/não chegam|não recebe/)).toBeNull();
});
