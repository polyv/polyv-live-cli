/**
 * V4 Chat Types
 *
 * Type definitions for V4 Chat APIs.
 *
 * @module types/v4-chat
 */

// ============================================
// Common Types
// ============================================

/**
 * Watch type enum for message targeting
 * - 1: All roles
 * - 2: Viewers only
 * - 3: Special roles (teacher, guest, assistant, admin)
 * - 4: Teacher
 * - 5: Guest
 * - 6: Assistant
 * - 7: Admin
 * Multiple values can be combined with comma (e.g., "4,5")
 */
export type WatchType = string;

// ============================================
// Message Types
// ============================================

/**
 * Parameters for sending a custom message
 */
export interface SendCustomMessageParams {
  /** Channel ID */
  channelId: string;
  /** Message content (required if imgUrl is not provided, max 1000 chars) */
  content?: string;
  /** Image URL (required if content is not provided) */
  imgUrl?: string;
  /** Whether to join history list */
  joinHistoryList?: boolean;
  /** Target audience type (see WatchType) */
  watchType?: WatchType;
  /** Whether message is important */
  important?: boolean;
}

/**
 * Parameters for sending an encoded custom message
 */
export interface SendCustomMessageEncodeParams {
  /** Channel ID */
  channelId: string;
  /** URL-safe base64 encoded message content (required if imgUrl is not provided, max 1500 chars) */
  content?: string;
  /** Image URL (required if content is not provided) */
  imgUrl?: string;
  /** Whether to join history list */
  joinHistoryList?: 0 | 1;
  /** Target audience type (see WatchType) */
  watchType?: WatchType;
}

// ============================================
// Notice/Bulletin Types
// ============================================

/**
 * Bulletin/Notice entity
 */
export interface Bulletin {
  /** Bulletin ID */
  id: string;
  /** Bulletin content */
  content: string;
  /** Whether pinned to top */
  isTop: boolean;
  /** Whether popup enabled */
  isPop: boolean;
  /** Whether can be closed */
  canClose: boolean;
  /** Creation timestamp (milliseconds) */
  createTime: number;
  /** Nickname of creator */
  nick: string;
  /** Profile picture URL */
  pic: string;
}

/**
 * Parameters for listing bulletins
 */
export interface ListBulletinsParams {
  /** Channel ID */
  channelId: string;
  /** Page number (>= 1) */
  pageNumber: number;
  /** Page size (1-1000) */
  pageSize: number;
  /** Sort order (e.g., "createTime:asc" or "createTime:desc") */
  sort?: string;
}

/**
 * Response for listing bulletins
 */
export interface ListBulletinsResponse {
  /** Current page number */
  pageNumber: number;
  /** Page size */
  pageSize: number;
  /** Total pages */
  totalPages: number;
  /** Total items */
  totalItems: number;
  /** Bulletin list */
  contents: Bulletin[];
}

/**
 * Parameters for adding a bulletin/notice
 */
export interface AddBulletinParams {
  /** Channel ID */
  channelId: string;
  /** Bulletin content */
  content: string;
  /** Whether pinned to top */
  isTop?: 'Y' | 'N';
  /** Whether popup enabled */
  isPop?: 'Y' | 'N';
}

/**
 * Parameters for cleaning notices
 */
export interface CleanNoticesParams {
  /** Channel ID */
  channelId: string;
}

// ============================================
// Q&A Types
// ============================================

/**
 * Q&A answer entity
 */
export interface QaAnswer {
  /** Answer ID */
  id: string;
  /** Answer content */
  content: string;
  /** Creation timestamp */
  createTime: number;
  /** Answerer nickname */
  nick: string;
}

/**
 * Q&A entity
 */
export interface Qa {
  /** Q&A ID */
  id: string;
  /** Session ID */
  sessionId: string;
  /** Viewer ID */
  viewerId: string;
  /** Status (0: unanswered, 1: answered) */
  status: number;
  /** Question content */
  content: string;
  /** List of answers */
  answers: QaAnswer[];
  /** Creation timestamp (milliseconds) */
  createTime: number;
}

/**
 * Parameters for listing Q&A
 */
export interface ListQaParams {
  /** Channel ID */
  channelId: string;
  /** Page number (>= 1) */
  pageNumber: number;
  /** Page size (1-1000) */
  pageSize: number;
}

/**
 * Response for listing Q&A
 */
export interface ListQaResponse {
  /** Current page number */
  pageNumber: number;
  /** Page size */
  pageSize: number;
  /** Total pages */
  totalPages: number;
  /** Total items */
  totalItems: number;
  /** Q&A list */
  contents: Qa[];
}

// ============================================
// Check-in Types
// ============================================

/**
 * Check-in item for batch operation
 */
export interface BatchCheckinItem {
  /** Channel ID */
  channelId: string;
  /** Limit time in seconds */
  limitTime?: number;
  /** Delay time in seconds */
  delayTime?: number;
  /** Check-in message */
  message?: string;
  /** Whether force check-in is enabled (Y/N) */
  forceCheckInEnabled?: 'Y' | 'N';
}

/**
 * Parameters for batch check-in
 */
export interface BatchCheckinParams {
  /** Check-in items (max 1000) */
  items: BatchCheckinItem[];
}

/**
 * Parameters for the speakers and the messages of one session
 */
export interface GetSessionSpeakSummaryParams {
  /** Channel ID */
  roomId: string;
  /** Session ID; the session going on now when omitted */
  sessionId?: string;
}

/**
 * Speakers and messages of one session; the chat front keeps them for 24 hours
 */
export interface SessionSpeakSummary {
  /** Viewers who spoke, counted once each */
  uv: number;
  /** Messages spoken */
  pv: number;
}

/**
 * Parameters for the true speak count of one session
 */
export interface GetSessionSpeakTimesParams {
  /** Channel ID */
  channelId: string;
  /** Session ID */
  sessionId: string;
}

/**
 * True speak count of one session
 */
export interface SessionSpeakTimes {
  /** Channel ID */
  channelId: number;
  /** Session ID */
  sessionId: string;
  /** True messages spoken so far */
  speakTimes: number;
}

/**
 * Parameters for getting display online user count of a channel
 */
export interface GetDisplayOnlineUserCountParams {
  /** Channel ID */
  roomId: string;
}

/**
 * Display online user count breakdown (consistent with monitor and watch page)
 */
export interface DisplayOnlineUserCount {
  /** Display online user count (list users + virtual factor) */
  displayCount: number;
  /** Virtual users in the online list */
  dummyCount: number;
  /** Real online users */
  realCount: number;
}

/**
 * Parameters for updating the chat AI censor switch of a channel.
 * The body is not signed: only appId, timestamp and sign go in the query.
 */
export interface UpdateAiCensorEnabledParams {
  /** Channel ID; the channel must belong to the calling account */
  channelId: string | number;
  /** Chat AI censor switch: Y on, N off */
  enabled: 'Y' | 'N';
}

/**
 * Chat AI censor switch set by the request
 */
export interface UpdateAiCensorEnabledResponse {
  /** The switch value this request set, Y or N */
  enabled: 'Y' | 'N';
}
