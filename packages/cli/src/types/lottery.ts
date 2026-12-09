/**
 * @fileoverview Type definitions for lottery commands
 * @author Development Team
 * @since 11.5.0
 */

import { OutputFormat } from '../handlers/base.handler';

/**
 * Lottery condition types
 */
export type LotteryCondition = 'none' | 'invite' | 'duration' | 'comment' | 'question';

/**
 * A Y/N setting of a lottery activity
 */
export type LotterySwitch = 'Y' | 'N';

/**
 * Who may enter a lottery (the API's lotteryRange)
 */
export type LotteryRange = 'all' | 'notWinning' | 'customGroup' | 'userLabel';

/**
 * How winners are spread over the custom groups
 */
export type CustomGroupLotteryType = 'average' | 'random' | 'specified';

/**
 * How a winner claims the prize (the API's acceptType)
 */
export type LotteryAcceptType = 'none' | 'form' | 'link' | 'qrCode';

/**
 * The acceptType settings of an activity; create and update both take them
 */
export interface LotteryAcceptOptions {
  /** The claim step (the API's acceptType); `form` for every condition but none when omitted */
  acceptType?: LotteryAcceptType;
  /** Claim link, required with acceptType link */
  prizeUrl?: string;
  /** QR code image URL, required with acceptType qrCode */
  qrCode?: string;
  /** Text shown next to the QR code, optional with acceptType qrCode */
  qrCodeTips?: string;
}

/**
 * How the questions of a question lottery reach the viewer (the API's answerType)
 */
export type LotteryAnswerType = 'pushQuestion' | 'autonomyAnswer';

/**
 * One prize of a question lottery, won by viewers who answer a set number of
 * questions correctly (an entry of the API's prizeInfo)
 */
export interface LotteryPrizeInfo {
  /** Prize grade, at most 20 characters */
  prizeItem: string;
  /** Questions a viewer must answer correctly to win this prize, from 1 */
  correctAnswerCount: number;
  /** Prize name, at most 20 characters */
  prizeName: string;
  /** How the winner claims the prize; form when left out */
  acceptType: Exclude<LotteryAcceptType, 'none'>;
  /** Winners of this prize, 1-10000 */
  amount: number;
  /** Form fields; the form the CLI sends when left out */
  formInfo?: ReceiveInfoItem[];
  /** Claim link, required with acceptType link */
  prizeUrl?: string;
  /** QR code image URL, required with acceptType qrCode */
  qrCode?: string;
  /** Text shown next to the QR code, optional with acceptType qrCode */
  qrCodeTips?: string;
  /** Prize image */
  thumbnail?: string;
  /** Discount price */
  realPrice?: number;
  /** Prize price */
  price?: number;
  /** Whether the winner count of this prize is hidden */
  hiddenWinnerAmount?: LotterySwitch;
}

/**
 * Winners drawn from one custom group when the draw type is specified
 */
export interface CustomGroupLotterySpecified {
  /** Custom group ID, one of customGroupIds */
  customGroupId: number;
  /** Winners drawn from this group, 1-10000 */
  amount: number;
}

/**
 * The lotteryRange settings of an activity; create and update both take them
 */
export interface LotteryRangeOptions {
  /** Who may enter (the API's lotteryRange) */
  lotteryRange?: LotteryRange;
  /** Numeric user label IDs (the ones `platform label list` prints), required with lotteryRange userLabel (up to 10) */
  userLabels?: number[];
  /** Custom group IDs, required with lotteryRange customGroup (up to 10) */
  customGroupIds?: number[];
  /** How winners are spread over the custom groups */
  customGroupLotteryType?: CustomGroupLotteryType;
  /** Winners per group, required with customGroupLotteryType average */
  customGroupLotteryAmount?: number;
  /** Winners per group, required with customGroupLotteryType specified */
  customGroupLotterySpecified?: CustomGroupLotterySpecified[];
}

/**
 * Receive info item for prize collection
 */
export interface ReceiveInfoItem {
  /** Field type: userName, userPhone, custom */
  type: 'userName' | 'userPhone' | 'custom';
  /** Field label */
  field: string;
  /** Placeholder/tip text */
  tips: string;
  /** Whether field is required */
  required: boolean;
}

/**
 * Options for creating a lottery activity
 */
export interface LotteryCreateOptions extends LotteryRangeOptions, LotteryAcceptOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Lottery activity name (required) */
  name: string;
  /** Lottery condition type (required) */
  type: LotteryCondition;
  /** Number of winners (required) */
  amount: number;
  /** Prize name (required) */
  prizeName: string;
  /** Receive info JSON string */
  receiveInfo?: string;
  /** Activity length in minutes, 1-999 (required for invite, duration and comment types) */
  activityDuration?: number;
  /** Watch time in minutes, 2-999 (required for duration type) */
  duration?: number;
  /** Number of invites required (for invite type) */
  inviteNum?: number;
  /** Comment content required for comment type */
  comment?: string;
  /** How the questions reach the viewer (for question type; pushQuestion when left out) */
  answerType?: LotteryAnswerType;
  /** Seconds to answer each question (required for question type) */
  perAnswerDuration?: number;
  /** The prizes by grade (required for question type) */
  prizeInfo?: LotteryPrizeInfo[];
  /** Whether a viewer may win more than once */
  repeatWinEnabled?: LotterySwitch;
  /** Whether winners get a redemption code */
  showWinnerCode?: LotterySwitch;
  /** Whether the winner list is shown */
  showWinners?: LotterySwitch;
  /** Output format (table or json) */
  output?: OutputFormat;
  /** Skip confirmation prompt */
  force?: boolean;
}

/**
 * Options for listing lottery activities
 */
export interface LotteryListOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Page number */
  page?: number;
  /** Page size */
  size?: number;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Options for getting lottery activity details
 */
export interface LotteryGetOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Lottery activity ID (required) */
  id: string;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Options for updating lottery activity
 */
export interface LotteryUpdateOptions extends LotteryRangeOptions, LotteryAcceptOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Lottery activity ID (required) */
  id: string;
  /** New activity name */
  name?: string;
  /** New number of winners */
  amount?: number;
  /** New prize name */
  prizeName?: string;
  /** New participation condition; the one the activity was created with when omitted */
  type?: LotteryCondition;
  /** Comment that enters the lottery, at most 20 characters (requires type comment) */
  comment?: string;
  /** Activity length in minutes, 1-999 (a lottery with a condition other than none needs one) */
  activityDuration?: number;
  /** Number of friends a viewer must invite (requires type invite) */
  inviteNum?: number;
  /** Watch time in minutes, 2-999 (requires type duration) */
  duration?: number;
  /** Whether a viewer may win more than once */
  repeatWinEnabled?: LotterySwitch;
  /** Whether winners get a redemption code */
  showWinnerCode?: LotterySwitch;
  /** Whether the winner list is shown */
  showWinners?: LotterySwitch;
  /** Output format (table or json) */
  output?: OutputFormat;
  /** Skip confirmation prompt */
  force?: boolean;
}

/**
 * Options for deleting lottery activity
 */
export interface LotteryDeleteOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Lottery activity ID (required) */
  id: string;
  /** Output format (table or json) */
  output?: OutputFormat;
  /** Skip confirmation prompt */
  force?: boolean;
}

/**
 * Options for getting winner list
 */
export interface LotteryWinnersOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Lottery ID (required) */
  lotteryId: string;
  /** Viewer ID for V4 viewer-specific winner lookup */
  viewerId?: string;
  /** Page number */
  page?: number;
  /** Items per page */
  limit?: number;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Options for getting lottery records
 */
export interface LotteryRecordsOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Start time (timestamp in milliseconds, required) */
  startTime: number;
  /** End time (timestamp in milliseconds, required) */
  endTime: number;
  /** Session ID filter */
  sessionId?: string;
  /** Page number */
  page?: number;
  /** Items per page */
  limit?: number;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Options for getting legacy lottery records through the LiveInteraction V3 API
 */
export interface LotteryLegacyRecordsOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Start time (timestamp in milliseconds, required) */
  startTime: number;
  /** End time (timestamp in milliseconds, required) */
  endTime: number;
  /** Session ID filter */
  sessionId?: string;
  /** Page number */
  page?: number;
  /** Items per page */
  limit?: number;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Options for listing lottery records across channels
 */
export interface LotteryChannelRecordsOptions {
  /** Channel IDs (required) */
  channelIds: string[];
  /** Start time (timestamp in milliseconds) */
  startTime: number;
  /** End time (timestamp in milliseconds) */
  endTime: number;
  /** Session ID filter */
  sessionId?: string;
  /** Page number */
  page?: number;
  /** Items per page */
  limit?: number;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Options for downloading winner details
 */
export interface LotteryDownloadWinnersOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Lottery ID (required) */
  lotteryId: string;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Options for adding winner receive information
 */
export interface LotteryReceiveInfoOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Lottery ID (required) */
  lotteryId: string;
  /** Winner code (required) */
  winnerCode: string;
  /** Viewer ID (required) */
  viewerId: string;
  /** Receive information JSON */
  receiveInfo?: string | Record<string, unknown> | unknown[];
  /** Skip confirmation prompt */
  force?: boolean;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Service configuration for lottery operations
 */
export interface LotteryServiceConfig {
  /** Base URL for API requests */
  baseUrl: string;
  /** Request timeout in milliseconds */
  timeout: number;
  /** Enable debug mode */
  debug: boolean;
}

/**
 * Parameters for creating lottery activity via SDK (V4 API)
 */
export interface CreateLotteryActivityParams extends LotteryRangeOptions, LotteryAcceptOptions {
  channelId: string;
  activityName: string;
  lotteryCondition: LotteryCondition;
  amount: number;
  prizeName: string;
  receiveEnabled?: string;
  receiveInfo?: string;
  activityDuration?: number;
  duration?: number;
  inviteNum?: number;
  comment?: string;
  answerType?: LotteryAnswerType;
  perAnswerDuration?: number;
  prizeInfo?: LotteryPrizeInfo[];
  /** The channel's question template a question lottery needs; no public API creates one */
  questionGroupId?: number;
  repeatWinEnabled?: LotterySwitch;
  showWinnerCode?: LotterySwitch;
  showWinners?: LotterySwitch;
}

/**
 * Parameters for listing lottery activities via SDK (V4 API)
 */
export interface ListLotteryActivitiesParams {
  channelId: string;
  pageNumber?: number;
  pageSize?: number;
}

/**
 * Parameters for getting lottery activity via SDK (V4 API)
 */
export interface GetLotteryActivityParams {
  channelId: string;
  id: string;
}

/**
 * Parameters for updating lottery activity via SDK (V4 API)
 */
export interface UpdateLotteryActivityParams extends LotteryRangeOptions, LotteryAcceptOptions {
  channelId: string;
  id: string;
  activityName?: string;
  amount?: number;
  prizeName?: string;
  lotteryCondition?: LotteryCondition;
  comment?: string;
  activityDuration?: number;
  inviteNum?: number;
  duration?: number;
  repeatWinEnabled?: LotterySwitch;
  showWinnerCode?: LotterySwitch;
  showWinners?: LotterySwitch;
}

/**
 * Parameters for deleting lottery activity via SDK (V4 API)
 */
export interface DeleteLotteryActivityParams {
  channelId: string;
  id: string;
}

/**
 * Parameters for getting winner detail via SDK (LiveInteraction V2 API)
 */
export interface GetWinnerDetailParams {
  channelId: string;
  lotteryId: string;
  viewerId?: string;
  page?: number;
  limit?: number;
}

/**
 * Parameters for listing lottery records via SDK (LiveInteraction V3 API)
 */
export interface ListLotteryRecordsParams {
  channelId: string;
  startTime: number;
  endTime: number;
  sessionId?: string;
  page?: number;
  limit?: number;
}

/**
 * Parameters for listing lottery records across channels via SDK
 */
export interface ListChannelsLotteryParams {
  channelIds: string[];
  startTime: number;
  endTime: number;
  sessionId?: string;
  page?: number;
  limit?: number;
}

/**
 * Parameters for downloading winner details via SDK
 */
export interface DownloadWinnerDetailParams {
  channelId: string;
  lotteryId: string;
}

/**
 * Parameters for adding winner receive information via SDK
 */
export interface AddReceiveInfoV4Params {
  channelId: string;
  lotteryId: string;
  winnerCode: string;
  viewerId: string;
  receiveInfo?: Record<string, unknown> | unknown[];
}
