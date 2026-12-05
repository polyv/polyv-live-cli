/**
 * @fileoverview Promotion types for CLI commands
 * @author Development Team
 * @since 14.1.0
 */

import { OutputFormat } from './platform';

/**
 * Service configuration for promotion handler
 */
export interface PromotionServiceConfig {
  /** Base URL for PolyV API */
  baseUrl: string;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Debug mode flag */
  debug?: boolean;
}

/** Page that promotion list reads when --page is omitted */
export const PROMOTION_DEFAULT_PAGE = 1;

/** Page size that promotion list reads when --page-size is omitted: one call returns the whole list */
export const PROMOTION_DEFAULT_PAGE_SIZE = 500;

/** Largest page size the API accepts */
export const PROMOTION_MAX_PAGE_SIZE = 1000;

/**
 * Paging of one promotion list request
 */
export interface PromotionPaging {
  /** Page number, 1-based; default 1 */
  pageNumber?: number | undefined;
  /** Page size; default 500 */
  pageSize?: number | undefined;
}

/**
 * Options for promotion list command
 */
export interface PromotionListOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Page number, 1-based (default 1) */
  page?: number;
  /** Items per page, 1-1000 (default 500) */
  pageSize?: number;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Options for promotion create command
 */
export interface PromotionCreateOptions {
  /** Channel ID (required) */
  channelId: string;
  /** Promotion channel names (required) */
  names: string[];
  /** Skip confirmation prompt for non-interactive use */
  force?: boolean;
  /** Output format (table or json) */
  output?: OutputFormat;
}

/**
 * Promotion channel info from API
 */
export interface PromotionChannel {
  /** Promotion ID */
  promoteId: string;
  /** Promotion channel name */
  popularizationName: string;
  /** Total visit count */
  visitsNum: number;
  /** Reservation count */
  reservationNum: number;
  /** Watch count */
  watchNum: number;
  /** Viewer count */
  viewerNum: number;
  /** Average watch time */
  averageWatchTime: string;
  /** Enrollment count */
  enrollNum: number;
  /** Created time (13-digit millisecond timestamp) */
  createdTime: number;
}

/**
 * Created promotion info from API
 */
export interface CreatedPromotion {
  /** Promotion ID */
  promoteId: string;
  /** Promotion channel name */
  popularizationName: string;
}
