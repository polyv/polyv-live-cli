/**
 * @fileoverview Platform types for CLI commands
 * @author Development Team
 * @since 13.1.0
 */

/**
 * Output format options for platform commands
 */
export type OutputFormat = 'table' | 'json';

/**
 * Options for platform get command
 */
export interface PlatformGetOptions {
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Options for platform switch get command
 */
export interface PlatformSwitchGetOptions {
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Valid enabled values for switch update
 */
export type EnabledValue = 'Y' | 'N';

/**
 * Options for platform switch update command
 */
export interface PlatformSwitchUpdateOptions {
  /** Configuration parameter name to update */
  param: string;
  /** Enable status (Y or N) */
  enabled: EnabledValue;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Service configuration for platform handler
 */
export interface PlatformServiceConfig {
  /** Base URL for PolyV API */
  baseUrl: string;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Debug mode flag */
  debug?: boolean;
}

/**
 * Valid switch parameter names (the same `type` values returned by `switch get`)
 *
 * These mirror the PolyV switch API vocabulary. Most accept an enabled value of
 * `Y`/`N`; the handler sends the raw `--param` value as the backend `type`.
 */
export const VALID_SWITCH_PARAMS = [
  'isClosePreview',
  'mobileWatch',
  'mobileAudio',
  'autoPlay',
  'booking',
  'redPack',
  'shareBtnEnabled',
  'chat',
  'chatPlayBack',
  'closeChaterList',
  'consultingMenu',
  'closeDanmu',
  'praise',
  'welcome',
  'viewerSendImgEnabled',
  'sendFlowersEnabled',
  'pushSharingEnabled',
  'qaMenuEnabled',
  'filterManagerMsgEnabled',
  'showCustomMessageEnabled',
  'chatOnlineNumberEnable',
  'pvShowEnabled',
  'recordAutoConvertEnabled',
  'rtsEnabled',
] as const;

/**
 * Type for valid switch parameter names
 */
export type ValidSwitchParam = typeof VALID_SWITCH_PARAMS[number];

/**
 * Options for platform callback get command
 */
export interface PlatformCallbackGetOptions {
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Options for platform callback update command
 */
export interface PlatformCallbackUpdateOptions {
  /** Callback URL */
  url?: string;
  /** Clear the configured callback URL (sets it to empty) */
  clearUrl?: boolean;
  /** Enable status (Y or N) */
  enabled?: EnabledValue;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Valid cover image type values
 */
export type ValidCoverImgType = 'contain' | 'cover';

/**
 * Options for platform setting get command
 */
export interface PlatformSettingGetOptions {
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Options for platform setting update command
 */
export interface PlatformSettingUpdateOptions {
  /** Enable status for max concurrent viewers (Y or N) */
  channelConcurrencesEnabled?: EnabledValue;
  /** enable status for auto convert (Y or N) */
  timelyConvertEnabled?: EnabledValue;
  /** enable status for donation (Y or N) */
  donateEnabled?: EnabledValue;
  /** enable status for rebirth auto upload (Y or N) */
  rebirthAutoUploadEnabled?: EnabledValue;
  /** enable status for rebirth auto convert (Y or N) */
  rebirthAutoConvertEnabled?: EnabledValue;
  /** enable status for PPT full screen (Y or N) */
  pptCoveredEnabled?: EnabledValue;
  /** cover image type (contain or cover) */
  coverImgType?: ValidCoverImgType;
  /** enable status for test mode button (Y or N) */
  testModeButtonEnabled?: EnabledValue;
  /** output format (table or json) */
  output?: OutputFormat;
}

export interface PlatformListAnchorsOptions {
  pageNumber?: number;
  pageSize?: number;
  status?: 0 | 1;
  sex?: 'M' | 'W';
  nickname?: string;
  startTime?: number;
  endTime?: number;
  output?: OutputFormat;
}

export interface PlatformAnchorGetOptions {
  anchorId: number;
  output?: OutputFormat;
}

export interface PlatformAnchorWechatBindQrCodeOptions {
  anchorId: number;
  outputFile: string;
  /** The link for rebinding WeChat, which the console offers in place of the first binding */
  rebind?: boolean;
  output?: OutputFormat;
}

export interface PlatformAnchorCreateOptions {
  nickname: string;
  /** Omitted: U (unknown), the console form's default; the API needs a value, so the handler sends it */
  sex?: 'U' | 'M' | 'W';
  /** Omitted: the PolyV system avatar is used, as the console form pre-fills it */
  avatar?: string;
  description?: string;
  addChannelIds?: number[];
  /** 头衔 */
  actor?: string;
  /** 主讲微信二维码，an image URL */
  wxQrCode?: string;
  /** 主讲手机 */
  mobile?: string;
  /** 企业微信二维码，an image URL */
  wxWorkQrCode?: string;
  /** 主讲形象图片，image URLs, at most 6 */
  profilePhotoList?: string[];
  force?: boolean;
  output?: OutputFormat;
}

export interface PlatformAnchorUpdateOptions {
  anchorId: number;
  nickname?: string;
  /** Omitted: the stored sex is kept */
  sex?: 'U' | 'M' | 'W';
  avatar?: string;
  description?: string;
  addChannelIds?: number[];
  delChannelIds?: number[];
  /** 头衔；an empty string clears it */
  actor?: string;
  /** 主讲微信二维码，an image URL; an empty string clears it */
  wxQrCode?: string;
  /** 主讲手机；an empty string clears it */
  mobile?: string;
  /** 企业微信二维码，an image URL; an empty string clears it */
  wxWorkQrCode?: string;
  /** 主讲形象图片，image URLs, at most 6; replaces every stored photo, an empty list clears them */
  profilePhotoList?: string[];
  force?: boolean;
  output?: OutputFormat;
}

export interface PlatformAnchorUpdateStatusOptions {
  anchorId: number;
  status: 0 | 1;
  force?: boolean;
  output?: OutputFormat;
}

/**
 * Sort order of an anchor's relation list: by channel start time, as the
 * `--order-by` values of `platform anchor relation-list` (relation-list only)
 */
export type AnchorRelationOrderBy = 'startTimeAsc' | 'startTimeDesc';

export interface PlatformAnchorRelationOptions {
  anchorId: number;
  pageNumber?: number;
  pageSize?: number;
  orderBy?: AnchorRelationOrderBy;
  output?: OutputFormat;
}

export interface PlatformContentGroupListOptions {
  type: 'script' | 'robot';
  output?: OutputFormat;
}

export interface PlatformCouponViewerListOptions {
  couponId: string;
  pageNumber?: number;
  pageSize?: number;
  keyword?: string;
  receiveSource?: 'CHANNEL' | 'AGGREGATE_PAGE';
  output?: OutputFormat;
}

export interface PlatformCouponUpdateOptions {
  couponId: string;
  config?: Record<string, unknown>;
  force?: boolean;
  output?: OutputFormat;
}

export interface PlatformCouponStatusBatchOptions {
  couponIds: string[];
  force?: boolean;
  output?: OutputFormat;
}
