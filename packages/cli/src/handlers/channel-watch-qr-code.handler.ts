/**
 * @fileoverview Watch link QR code (观看链接二维码) command handler for CLI operations
 */

import { mkdirSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { BaseHandler } from './base.handler';
import type { AuthConfig } from '../types/auth';
import type { ChannelServiceConfig } from '../types/channel';
import type { ChannelWatchQrCodeOptions } from '../types/channel-watch-qr-code';
import type { ApiServiceConfig } from '../utils/api-command';
import { PolyVValidationError } from '../utils/errors';
import { encodeQrCode, renderQrCodePng } from '../utils/qr-code';
import { ChannelServiceSdk } from '../services/channel.service.sdk';

export class ChannelWatchQrCodeHandler extends BaseHandler {
  private readonly channelService: ChannelServiceSdk;

  constructor(authConfig: AuthConfig, serviceConfig: ApiServiceConfig) {
    super();
    const channelConfig: ChannelServiceConfig = {
      baseUrl: serviceConfig.baseUrl,
      timeout: serviceConfig.timeout ?? 30000,
      maxRetries: serviceConfig.maxRetries ?? 3,
      debug: serviceConfig.debug ?? false,
    };
    this.channelService = new ChannelServiceSdk(authConfig, channelConfig);
  }

  /** Writes the QR code of the channel's watch link as a PNG file; no image is fetched from the server */
  async createWatchQrCode(options: ChannelWatchQrCodeOptions): Promise<void> {
    if (!/^\d+$/.test(options.channelId) || Number(options.channelId) <= 0) {
      throw new PolyVValidationError(
        'channelId must be a positive integer',
        'channelId',
        options.channelId,
        'validation_failed'
      );
    }
    if (!options.outputFile || options.outputFile.trim() === '') {
      throw new PolyVValidationError('outputFile is required', 'outputFile', options.outputFile, 'validation_failed');
    }

    const watchUrl = await this.readWatchUrl(options.channelId);
    const outputFile = resolve(options.outputFile);
    mkdirSync(dirname(outputFile), { recursive: true });
    writeFileSync(outputFile, renderQrCodePng(encodeQrCode(watchUrl).modules));
    this.displayData({ channelId: options.channelId, watchUrl, outputFile }, options.output || 'table');
  }

  /** The watch link is the server's `watchUrl`, so an account with its own watch domain gets the right one */
  private async readWatchUrl(channelId: string): Promise<string> {
    const result = await this.channelService.listAllChannelBasic({ channelIds: channelId });
    const contents = Array.isArray(result?.contents) ? result.contents : [];
    const row = contents.find((item: { channelId?: unknown }) => String(item?.channelId) === channelId) ?? contents[0];
    if (!row) {
      throw new PolyVValidationError(`找不到频道: ${channelId}`, 'channelId', channelId, 'not_found');
    }
    if (typeof row.watchUrl !== 'string' || row.watchUrl === '') {
      throw new PolyVValidationError(`频道没有观看链接: ${channelId}`, 'channelId', channelId, 'not_found');
    }
    return row.watchUrl;
  }
}
