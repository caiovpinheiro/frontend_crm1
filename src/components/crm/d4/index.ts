/**
 * Peças canônicas da nova interface (D4). Só têm visual com a chave "Nova
 * interface" ligada (classe `ui-d4` no <html>): o CSS fica em
 * `src/styles/d4-pieces.css`. Vitrine: `/nova-interface/pecas` (build do DEV).
 *
 * Nenhuma tela da interface atual importa daqui; cada tela passa a usar estas
 * peças quando for portada para a D4.
 */
export {
  D4Avatar,
  D4ChannelChip,
  D4ChannelIcon,
  D4_CHANNEL_LABEL,
  d4AvatarColor,
  type D4AvatarSize,
  type D4Channel,
} from "./d4-avatar";
export {
  D4Badge,
  D4DealBadges,
  D4DealTags,
  D4MoreActionsButton,
  D4OwnerPill,
  D4ProductValue,
  D4StagePill,
  D4Tag,
  D4UnreadCount,
  D4_DEAL_MENU_ORDER,
  type D4DealStatus,
  type D4StageTone,
  type D4TagColor,
  type D4TagItem,
  type D4Tone,
} from "./d4-deal-pieces";
export { D4ContextMenu, D4Menu, type D4MenuItem } from "./d4-menu";
export { D4MessagePreview } from "./d4-message-preview";
export { D4State, type D4StateKind } from "./d4-state";
export { D4SettingsCard, D4SortTh, D4Usage } from "./d4-settings";
export { D4Kpi } from "./d4-kpi";
export * from "./format";
