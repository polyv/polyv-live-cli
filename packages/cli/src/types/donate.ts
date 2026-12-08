/**
 * @fileoverview Type definitions for donate commands
 * @author Development Team
 * @since 11.6.0
 */

import { OutputFormat } from '../handlers/base.handler';

/**
 * Y/N flag type for boolean-like fields
 */
export type YNFlag = 'Y' | 'N';

/**
 * Pay way of gift donate: cash (CASH) or points (POINT)
 */
export type DonatePayWay = 'CASH' | 'POINT';

/**
 * One gift of `donate config update --gifts` / `--point-gifts`, as it is written in the JSON array.
 * The field names are those of the API's gift item.
 */
export interface DonateGiftInput {
  /** Gift name (required) */
  name?: string;
  /** Gift price (required): a number from 0 up, or a numeric string */
  price?: number | string;
  /** Address of the image of a static gift (required unless imgType is DYNAMIC) */
  img?: string;
  /** Whether the gift can be sent: Y (the default when left out) or N */
  enabled?: string;
  /** STATIC (the default when left out) or DYNAMIC */
  imgType?: string | null;
  /** Thumbnail of a dynamic gift, a PNG of 500 x 500 (required for a dynamic gift) */
  dynamicImg?: string | null;
  /** SVGA file of a dynamic gift (required for a dynamic gift) */
  dynamicFile?: string | null;
  /** The other keys of a gift read back with donate config get are ignored */
  [key: string]: unknown;
}

/**
 * What a call that gives a gift option stores, reported in the result of donate config update
 */
export interface DonateGiftSettingsSummary {
  payWay: DonatePayWay;
  cashGifts: number;
  pointGifts: number;
  pointUnit: string | null;
}

/**
 * Options for getting donate configuration
 */
export interface DonateConfigGetOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Options for updating donate configuration
 */
export interface DonateConfigUpdateOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Enabled flag of the cash gift entries generated from --amounts (Y/N) */
  cashEnabled?: YNFlag;
  /** Gift donate switch (Y/N) */
  giftEnabled?: YNFlag;
  /** Cash gift amounts (array or comma-separated string): one cash gift per amount */
  amounts?: number[] | string;
  /** Pay way of gift donate */
  payWay?: DonatePayWay;
  /** Name of the point unit shown with point gifts */
  pointUnit?: string;
  /** Point gift amounts (array or comma-separated string): one point gift per amount */
  pointAmounts?: number[] | string;
  /** Cash gifts with their own name, image, price and switch: the whole cash gift list to store */
  gifts?: DonateGiftInput[] | string;
  /** Point gifts with their own name, image, price and switch: the whole point gift list to store */
  pointGifts?: DonateGiftInput[] | string;
  /** Output format (table or json) */
  output?: OutputFormat;
  /** Skip confirmation prompt */
  force?: boolean;
}

/**
 * Options for listing donate records
 */
export interface DonateListOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Start time (timestamp in milliseconds, required) */
  start: number;
  /** End time (timestamp in milliseconds, required) */
  end: number;
  /** Page number */
  page?: number;
  /** Page size */
  size?: number;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Options for listing like reward records
 */
export interface DonateLikeListOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Optional start time (timestamp in milliseconds) */
  start?: number;
  /** Optional end time (timestamp in milliseconds) */
  end?: number;
  /** Page number */
  page?: number;
  /** Page size */
  size?: number;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Service configuration for donate operations
 */
export interface DonateServiceConfig {
  /** Base URL for API requests */
  baseUrl: string;
  /** Request timeout in milliseconds */
  timeout: number;
  /** Enable debug mode */
  debug: boolean;
}

/**
 * Donate configuration response
 */
export interface DonateConfigResponse {
  /** Global setting enabled flag */
  globalSettingEnabled: YNFlag;
  /** Cash donate enabled flag */
  donateCashEnabled: YNFlag;
  /** Good donate enabled flag */
  donateGoodEnabled: YNFlag;
  /** Donate tips text */
  donateTips: string;
  /** Minimum cash amount */
  cashMin: number;
  /** Available cash amounts */
  cashes: number[];
  /** Point donate enabled flag */
  donatePointEnabled: YNFlag;
  /** Point unit */
  pointUnit: string | null;
  /** Goods list */
  goods: DonateGoodItem[];
}

/**
 * Donate good item
 */
export interface DonateGoodItem {
  /** Good name */
  goodName: string;
  /** Good image URL */
  goodImg: string;
  /** Good price */
  goodPrice: number;
  /** Good enabled flag */
  goodEnabled: YNFlag;
}

/**
 * Donate record response
 */
export interface DonateRecordResponse {
  /** Current page number */
  pageNumber: number;
  /** Page size */
  pageSize: number;
  /** Total pages */
  totalPages: number;
  /** Total items */
  totalItems: number;
  /** Contents list */
  contents: DonateRecordItem[];
}

/**
 * Donate record item
 */
export interface DonateRecordItem {
  /** User ID */
  userId: string;
  /** User nickname */
  nickName: string;
  /** Timestamp */
  timestamp: number;
  /** Donate name (cash or gift name) */
  name: string;
  /** Donate type (1=props/points, 2=cash) */
  type: '1' | '2';
  /** Donate amount */
  amount: number;
  /** Session ID */
  sessionId: string;
}

/**
 * API response wrapper for donate config
 */
export interface DonateConfigApiResponse {
  code: number;
  status: string;
  data: DonateConfigResponse;
}

/**
 * API response wrapper for donate records
 */
export interface DonateRecordApiResponse {
  code: number;
  status: string;
  data: DonateRecordResponse;
}

/**
 * API response wrapper for update result
 */
export interface DonateUpdateApiResponse {
  code: number;
  status: string;
  data: Record<string, unknown>;
}

/**
 * Parameters for getting donate config via SDK
 */
export interface GetDonateConfigParams {
  channelId: string;
}

/**
 * Parameters for updating donate config via SDK
 */
export interface UpdateDonateConfigParams {
  channelId: string;
  donateEnabled?: YNFlag;
  donateGiftEnabled?: YNFlag;
  donateAmounts?: number[];
  /** Pay way of gift donate; left out keeps the stored one */
  donatePayWay?: DonatePayWay;
  /** Name of the point unit; left out keeps the stored one */
  donatePointUnit?: string;
  /** Amounts of the point gifts generated from them */
  donatePointAmounts?: number[];
  /** The whole cash gift list to store, given with --gifts */
  donateGifts?: DonateGiftInput[];
  /** The whole point gift list to store, given with --point-gifts */
  donatePointGifts?: DonateGiftInput[];
  giftDonate?: {
    payWay?: 'CASH' | 'POINT' | string;
    pointUnit?: string;
    cashPays?: DonateGiftItem[];
    pointPays?: DonateGiftItem[];
  };
}

/**
 * A gift as it is sent to the API
 */
export interface DonateGiftItem {
  name?: string;
  enabled?: YNFlag;
  imgType?: 'STATIC' | 'DYNAMIC' | string;
  img?: string;
  dynamicImg?: string;
  dynamicFile?: string;
  price?: number | string;
}

/**
 * Parameters for listing reward gift records via SDK
 */
export interface ListRewardGiftParams {
  channelId: string;
  start: number;
  end: number;
  pageNumber?: number;
  pageSize?: number;
}

/**
 * Parameters for listing like reward records via SDK
 */
export interface ListRewardLikeParams {
  channelId: string;
  start?: number;
  end?: number;
  pageNumber?: number;
  pageSize?: number;
}
