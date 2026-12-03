/**
 * @fileoverview Watch link QR code (观看链接二维码) types for CLI commands
 */

import type { OutputFormat } from './platform';

export interface ChannelWatchQrCodeOptions {
  channelId: string;
  outputFile: string;
  output?: OutputFormat;
}
