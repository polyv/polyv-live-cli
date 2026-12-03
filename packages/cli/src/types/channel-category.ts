/**
 * @fileoverview Live category (直播分类) types for CLI commands
 */

import type { OutputFormat } from './platform';

export interface ChannelCategoryListOptions {
  output?: OutputFormat;
}

export interface ChannelCategoryCreateOptions {
  name: string;
  force?: boolean;
  output?: OutputFormat;
}

export interface ChannelCategoryDeleteOptions {
  categoryId: number;
  force?: boolean;
  output?: OutputFormat;
}

export interface ChannelCategoryUpdateNameOptions {
  categoryId: number;
  name: string;
  force?: boolean;
  output?: OutputFormat;
}

export interface ChannelCategoryUpdateRankOptions {
  categoryId: number;
  afterCategoryId: number;
  force?: boolean;
  output?: OutputFormat;
}
