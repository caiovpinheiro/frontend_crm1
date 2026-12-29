/** @vitest-environment jsdom */
/**
 * Celular, nova interface: com a conversa aberta no Bwipo Chat ou em Grupos, a barra de baixo some.
 * Produção (9d527c29): team-chat-app.tsx:122 `useMobileChatChrome(!!selected)` e
 * grupos-whatsapp/client-page.tsx:111 `useMobileChatChrome(connected && mobileThread)`.
 */
import { act, cleanup, render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const got = vi.hoisted(() => ({ props: {} as Record<string, (arg?: string) => void>, connected: true }));

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "me" } }, status: "authenticated" }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/bwipo-chat",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/layout/nav-message-alerts", () => ({ useNavMessageAlerts: () => ({ setActiveTeamChatRoom: () => {} }) }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));

const room = { id: "r1", kind: "GROUP", name: "comercial", unread: 0, muted: false, peer: null, members: [], memberCount: 2, lastMessageAt: null };
vi.mock("@/features/team-chat/hooks", () => {
  const mut = { mutate: () => {} };
  return {
    markRoomReadInCache: () => {},
    patchRoomWorkItem: () => {},
    removeRoomWorkItem: () => {},
    usePingTeamChatTyping: () => () => {},
    useOrbitaArchived: () => ({ archived: [], toggleArchived: () => {} }),
    useOrbitaFavorites: () => ({ favorites: [], toggleFavorite: () => {} }),
    useRoomWorkItems: () => ({ data: { items: [] } }),
    useTeamChatColleagues: () => ({ data: { colleagues: [] } }),
    useLoadOlderTeamChatMessages: () => ({}),
    useTeamChatMessages: () => ({ data: { messages: [] } }),
    useTeamChatMutations: () => ({ createRoom: mut, setRoomMuted: mut, leaveRoom: mut, removeRoom: mut }),
    useTeamChatNotes: () => ({ data: { notes: [] } }),
    useTeamChatRealtime: () => {},
    useTeamChatRooms: () => ({ data: { rooms: [room] } }),
    useTeamChatTyping: () => ({}),
  };
});
// Só o que liga a tela à barra interessa: a página entrega "abrir" e "voltar" ao desenho da D4.
vi.mock("@/features/team-chat/team-chat-d4", () => ({
  ChatAsideD4: () => null,
  ChatHeadD4: () => null,
  TeamChatD4: (p: { onSelectRoom: (id: string) => void; conv: { props: { onBack: () => void } } | null }) => {
    got.props = { open: () => p.onSelectRoom("r1"), back: () => p.conv?.props.onBack() };
    return null;
  },
}));
vi.mock("@/features/team-chat/compose-dialogs", () => ({ AddMembersDialog: () => null, ComposeDialog: () => null }));
vi.mock("@/features/whatsapp-groups/hooks", () => ({
  useWhatsAppGroups: () => ({ data: { connected: got.connected, groups: [{ id: "g1", name: "Rede" }], channel: null }, isLoading: false }),
  useWhatsAppGroup: () => ({ data: undefined, isLoading: false, isError: false }),
  useWhatsAppGroupMutations: () => ({ sync: { mutate: () => {}, isPending: false } }),
}));
vi.mock("@/app/(app)/grupos-whatsapp/grupos-whatsapp-d4", () => ({
  GruposWhatsAppD4: (p: { onSelect: (id: string) => void; onBack: () => void }) => {
    got.props = { open: () => p.onSelect("g1"), back: p.onBack };
    return null;
  },
}));

import GruposWhatsAppClientPage from "@/app/(app)/grupos-whatsapp/client-page";
import { TeamChatApp } from "@/features/team-chat/team-chat-app";

const phone = (matches: boolean) =>
  vi.stubGlobal("matchMedia", () => ({ matches, addEventListener: () => {}, removeEventListener: () => {} }));
const hidden = () => document.documentElement.dataset.mobileChatOpen === "1";
const ui = (node: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);

beforeEach(() => {
  localStorage.clear();
  got.connected = true;
  phone(true);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe.each([
  ["Bwipo Chat", () => <TeamChatApp />],
  ["Grupos WhatsApp", () => <GruposWhatsAppClientPage />],
])("%s no celular", (_nome, tela) => {
  it("lista: barra à vista; conversa aberta: some; Voltar ou sair da tela: volta", () => {
    const { unmount } = ui(tela());
    expect(hidden()).toBe(false);
    act(() => got.props.open());
    expect(hidden()).toBe(true);
    act(() => got.props.back());
    expect(hidden()).toBe(false);
    act(() => got.props.open());
    unmount();
    expect(hidden()).toBe(false);
  });

  it("no computador nada muda", () => {
    phone(false);
    ui(tela());
    act(() => got.props.open());
    expect(hidden()).toBe(false);
  });
});

it("Grupos sem WhatsApp conectado: a barra fica", () => {
  got.connected = false;
  ui(<GruposWhatsAppClientPage />);
  act(() => got.props.open());
  expect(hidden()).toBe(false);
});
