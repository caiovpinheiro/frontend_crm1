/**
 * Peças canônicas da nova interface (D4). Só têm visual com a chave "Nova
 * interface" ligada (classe `ui-d4` no <html>): o CSS fica em
 * `src/styles/d4-pieces.css`. Vitrine: `/nova-interface/pecas` (build do DEV).
 *
 * Nenhuma tela da interface atual importa daqui; cada tela passa a usar estas
 * peças quando for portada para a D4.
 */
export { D4SaveBar } from "./d4-save-bar";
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
  D4OwnerEmptyPill,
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
export { D4ContextMenu, D4Menu, D4MenuLayer, D4MenuPopup, type D4MenuItem } from "./d4-menu";
export { D4MessagePreview } from "./d4-message-preview";
export { D4State, type D4StateHeadingLevel, type D4StateKind } from "./d4-state";
export { D4Callout, type D4CalloutTone } from "./d4-callout";
export { D4CardSkeleton, D4FormSkeleton, D4ListSkeleton, D4Skeleton } from "./d4-skeleton";
export { D4_UNDO_MS, toastWithUndo } from "./d4-toast";
export { D4Toaster } from "./d4-toaster";
export { D4Notice, type D4NoticeProps, type D4NoticeTone } from "./d4-notice";
export { D4SettingsCard, D4SortTh, D4Usage } from "./d4-settings";
export { D4Kpi } from "./d4-kpi";
export {
  D4Field,
  D4Input,
  D4MoneyInput,
  D4PhoneInput,
  D4Textarea,
  useD4FieldContext,
  type D4FieldProps,
  type D4InputProps,
  type D4MoneyInputProps,
  type D4PhoneInputProps,
  type D4TextareaProps,
} from "./d4-field";
export {
  D4Checkbox,
  D4FileField,
  D4OptionCard,
  D4OptionGroup,
  D4Section,
  D4Switch,
  type D4CheckboxProps,
  type D4FileFieldProps,
  type D4FileItem,
  type D4OptionCardProps,
  type D4OptionGroupProps,
  type D4SectionProps,
  type D4SwitchProps,
} from "./d4-field-controls";
export { formatBrlText, formatPhoneText, parseBrlText } from "./d4-field-format";
export * from "./format";
export {
  D4StepPanel,
  D4Steps,
  D4StepsFooter,
  d4StepsSummary,
  type D4Step,
  type D4StepPanelProps,
  type D4StepsFooterProps,
  type D4StepsProps,
} from "./d4-steps";

export {
  D4OptionList,
  filterOptions,
  foldText,
  optionText,
  selectedText,
  type D4Option,
  type D4OptionListProps,
} from "./d4-option-list";
export {
  D4ChoiceLayer,
  D4MultiSelect,
  D4Select,
  D4SelectTrigger,
  useD4Choice,
  type D4ChoiceLayerProps,
  type D4MultiSelectProps,
  type D4SelectProps,
  type D4SelectTriggerProps,
} from "./d4-select";
export {
  D4_NO_PERSON,
  D4PersonSelect,
  d4PersonOptions,
  d4TeamOptions,
  type D4Person,
  type D4PersonSelectProps,
  type D4Presence,
  type D4TeamChoice,
} from "./d4-person-select";
export {
  D4StageSelect,
  d4StageOptions,
  type D4PipelineChoice,
  type D4StageChoice,
  type D4StageSelectProps,
} from "./d4-stage-select";
export {
  D4Dot,
  D4TagList,
  D4TagSelect,
  d4DotColor,
  d4TagOptions,
  type D4TagChoice,
  type D4TagListProps,
  type D4TagSelectProps,
} from "./d4-tag-select";
export {
  D4Period,
  D4_PERIOD_PRESET_KEYS_90,
  type D4PeriodField,
  type D4PeriodPresetKey,
  type D4PeriodProps,
  type D4PeriodValue,
} from "./d4-period";
export { D4Sheet, useBackCloses } from "./d4-sheet";
export { D4TagPicker, type D4TagPickerProps } from "./d4-tag-picker";
