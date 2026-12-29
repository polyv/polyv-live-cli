/**
 * @fileoverview Channel command handler for CLI operations
 * @author Development Team
 * @since 2.1.0
 */

import { Blob } from 'buffer';
import { existsSync, readFileSync, statSync } from 'fs';
import { extname, resolve } from 'path';
import { BaseHandler, OutputFormat } from './base.handler';
import { ChannelServiceSdk } from '../services/channel.service.sdk';
import {
  ChannelCreateOptions,
  ChannelCreateRequest,
  ChannelModel,
  ChannelServiceConfig,
  ChannelListOptions,
  ChannelListOrderBy,
  ChannelListWatchStatus,
  ChannelListRequest,
  ChannelListItem,
  ChannelGetOptions,
  ChannelDetailRequest,
  ChannelDetailModel,
  ChannelUpdateOptions,
  ChannelUpdateRequest,
  ChannelDeleteOptions,
  ChannelBatchDeleteRequest,
  BasicSetting
} from '../types/channel';
import { AuthConfig } from '../types/auth';
import { PolyVValidationError, PolyVError } from '../utils/errors';
import { apiParams, confirmWrite } from '../utils/api-command';
import { validateChannelPassword } from '../utils/channel-password';

/** The scenes the V4 create API takes */
const validCreateScenes = ['topclass', 'alone', 'seminar', 'train', 'double', 'guide', 'smallclass'] as const;

/** The largest viewer limit a channel takes; the console's edit box stops here too */
const MAX_VIEWER_LIMIT = 100000;

/**
 * The pages the console opens to start a live stream from the desktop client and
 * from the mobile app. No API returns them: the console assembles the first from
 * the channel ID alone and the second from the channel ID and the channel password.
 */
const CLIENT_START_URL = 'https://console.polyv.net/live/start-client.html';
const MOBILE_APP_DOWNLOAD_URL = 'https://m.polyv.net/download/live';

/** The mobile app link, in the form the console's start-link dialog builds it */
export function buildMobileAppStartUrl(channelId: string, password: string): string {
  const params = Buffer.from(JSON.stringify({ channel: channelId, nick: '主讲', pwd: password }), 'utf8').toString('base64');
  return `${MOBILE_APP_DOWNLOAD_URL}?appScheme=${encodeURIComponent(`plvapp://live.polyv.net/streamer?param=${params}`)}`;
}

/**
 * How the create output shows a seminar password: masked when the API stored what was sent,
 * the API's own value when it stored another one, and `not stored` when it kept none.
 * No query returns these passwords, so this echo is the only read-back.
 */
function echoedPassword(sent: string, stored: string | null | undefined): string {
  if (stored === null || stored === undefined) {
    return 'not stored';
  }
  return stored === sent ? '***' : stored;
}

/**
 * Handler for channel-related CLI commands
 */
export class ChannelHandler extends BaseHandler {
  private readonly channelService: ChannelServiceSdk;

  /**
   * Creates a new ChannelHandler instance
   * @param authConfig Authentication configuration
   * @param serviceConfig Service configuration
   */
  constructor(authConfig: AuthConfig, serviceConfig: ChannelServiceConfig) {
    super();
    // Use SDK-based service
    this.channelService = new ChannelServiceSdk(authConfig, serviceConfig);
  }

  /**
   * Creates a new live streaming channel
   * @param options Channel creation options from CLI
   * @returns Promise that resolves when channel is created
   * 
   * @throws {PolyVValidationError} When channel options are invalid
   * @throws {PolyVError} When channel creation fails
   * 
   * @example
   * ```typescript
   * await channelHandler.create({
   *   name: 'My Live Stream',
   *   description: 'Test channel',
   *   output: 'table'
   * });
   * ```
   */
  async create(options: ChannelCreateOptions): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      // Validate input options
      this.validateCreateOptions(options);

      // Transform CLI options to API request
      const request = this.transformToCreateRequest(options);

      // Create channel via service
      const channel = await this.channelService.createChannel(request);

      // The create API has no viewer limit field: a new channel takes the limit of
      // the account's default template. Set the asked limit right after, with the
      // call that also switches the limit on.
      if (options.maxViewers !== undefined) {
        await this.applyViewerLimit(channel, options.maxViewers);
      }

      // Display success result
      this.displayChannelCreated(channel, options);

    }, 'channel.create');
  }

  /**
   * Applies the viewer limit asked on creation
   *
   * The channel exists by now, so a failure here must not read as if nothing was
   * created: the error carries the channel ID and the command that finishes the job.
   *
   * @param channel The channel that was just created
   * @param maxViewers The limit; 0 switches the limit off
   * @throws {PolyVError} When the limit could not be set
   */
  private async applyViewerLimit(channel: ChannelModel, maxViewers: number): Promise<void> {
    try {
      await this.channelService.setMaxViewer(channel.channelId, channel.userId, maxViewers);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new PolyVError(
        `Channel ${channel.channelId} was created, but its viewer limit was not set: ${reason}. `
          + `Finish it with: polyv-live-cli channel max-viewer-set --channel-id ${channel.channelId} `
          + `--user-id ${channel.userId} --max-viewer ${maxViewers} --force`,
        'MAX_VIEWER_NOT_SET',
        1,
        { channelId: channel.channelId, maxViewers }
      );
    }
  }

  /**
   * Lists live streaming channels with pagination
   * @param options Channel list options from CLI
   * @returns Promise that resolves when channels are listed
   * 
   * @throws {PolyVValidationError} When channel options are invalid
   * @throws {PolyVError} When channel listing fails
   * 
   * @example
   * ```typescript
   * await channelHandler.listChannels({
   *   page: 1,
   *   limit: 20,
   *   output: 'table'
   * });
   * ```
   */
  async listChannels(options: ChannelListOptions = {}): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      // Validate input options
      this.validateListOptions(options);

      // Transform CLI options to API request
      const request = this.transformToListRequest(options);

      // List channels via service
      const channels = await this.channelService.listChannels(request);

      // Display results
      this.displayChannelsList(channels, request, options.output);

    }, 'channel.list');
  }

  /**
   * Gets detailed information for a specific channel
   * @param options Channel get options from CLI
   * @returns Promise that resolves when channel detail is displayed
   * 
   * @throws {PolyVValidationError} When channel options are invalid
   * @throws {PolyVError} When channel detail retrieval fails
   * 
   * @example
   * ```typescript
   * await channelHandler.getChannelDetail({
   *   channelId: '3151318',
   *   output: 'table'
   * });
   * ```
   */
  async getChannelDetail(options: ChannelGetOptions): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      // Validate input options
      this.validateGetOptions(options);

      // Transform CLI options to API request
      const request = this.transformToDetailRequest(options);

      // Get channel detail via service
      const channelDetail = await this.channelService.getChannelDetail(request);

      // Display results
      this.displayChannelDetail(channelDetail, options.output);

    }, 'channel.get');
  }

  /**
   * Updates an existing live streaming channel
   * @param options Channel update options from CLI
   * @returns Promise that resolves when channel is updated
   * 
   * @throws {PolyVValidationError} When channel options are invalid
   * @throws {PolyVError} When channel update fails
   * 
   * @example
   * ```typescript
   * await channelHandler.updateChannel({
   *   channelId: '3151318',
   *   name: 'Updated Channel Name',
   *   publisher: 'New Publisher',
   *   output: 'table'
   * });
   * ```
   */
  async updateChannel(options: ChannelUpdateOptions): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      // Validate input options
      this.validateUpdateOptions(options);

      // Transform CLI options to API request
      const request = this.transformToUpdateRequest(options);

      // Update channel via service
      await this.channelService.updateChannel(request);

      // Display success result
      this.displayChannelUpdated(options);

    }, 'channel.update');
  }

  /**
   * Deletes a single live streaming channel with confirmation
   * @param options Channel delete options from CLI
   * @returns Promise that resolves when channel is deleted
   * 
   * @throws {PolyVValidationError} When channel options are invalid
   * @throws {PolyVError} When channel deletion fails
   * 
   * @example
   * ```typescript
   * await channelHandler.deleteChannel({
   *   channelId: '3151318',
   *   force: false,
   *   output: 'table'
   * });
   * ```
   */
  async deleteChannel(options: ChannelDeleteOptions): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      // Validate input options
      this.validateSingleDeleteOptions(options);

      // Check for confirmation unless force flag is used
      if (!options.force) {
        const { confirmDeletion } = await import('../utils/confirmation');
        const confirmed = await confirmDeletion(
          `Are you sure you want to delete channel '${options.channelId}'? This action cannot be undone.`,
          'yes'
        );
        
        if (!confirmed) {
          this.displayInfo('Channel deletion cancelled by user');
          return;
        }
      }

      // Delete channel via service
      await this.channelService.deleteChannel(options.channelId);

      // Display success result
      this.displayChannelDeleted(options);

    }, 'channel.delete');
  }

  /**
   * Deletes multiple live streaming channels
   * @param options Channel delete options from CLI (with multiple channelIds)
   * @returns Promise that resolves when channels are deleted
   * 
   * @throws {PolyVValidationError} When channel options are invalid
   * @throws {PolyVError} When channel deletion fails
   * 
   * @example
   * ```typescript
   * await channelHandler.deleteChannels({
   *   channelIds: ['3151318', '3151319'],
   *   force: false,
   *   output: 'table'
   * });
   * ```
   */
  async deleteChannels(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      // Validate input options
      this.validateDeleteOptions(options);

      // Transform CLI options to API request
      const request = this.transformToDeleteRequest(options);

      // Delete channels via service
      await this.channelService.batchDeleteChannels(request);

      // Display success result
      this.displayChannelsDeleted(options);

    }, 'channel.delete');
  }

  async listChannelViewerGroups(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      const result = await this.channelService.listChannelViewerGroups(
        this.buildChannelViewerParams(options)
      );
      this.displayChannelViewerResult('Channel viewer groups', result, options.output);
    }, 'channel.viewer.group.list');
  }

  async createChannelViewerGroup(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      const result = await this.channelService.createChannelViewerGroup(
        this.buildChannelViewerParams(options)
      );
      this.displayChannelViewerResult('Channel viewer group created', result, options.output);
    }, 'channel.viewer.group.create');
  }

  async updateChannelViewerGroup(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      await this.channelService.updateChannelViewerGroup(
        this.buildChannelViewerParams(options)
      );
      this.displayChannelViewerResult('Channel viewer group updated', { success: true }, options.output);
    }, 'channel.viewer.group.update');
  }

  async deleteChannelViewerGroup(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      await this.channelService.deleteChannelViewerGroup(
        this.buildChannelViewerParams(options)
      );
      this.displayChannelViewerResult('Channel viewer group deleted', { success: true }, options.output);
    }, 'channel.viewer.group.delete');
  }

  async getChannelViewerGroupSetting(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      const result = await this.channelService.getChannelViewerGroupSetting(
        this.buildChannelViewerParams(options)
      );
      this.displayChannelViewerResult('Channel viewer group setting', result, options.output);
    }, 'channel.viewer.group-setting.get');
  }

  async updateChannelViewerGroupSetting(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      if (options.channelViewerGroupEnabled === undefined && options.notInGroupWatchEnabled === undefined) {
        throw new PolyVValidationError(
          'At least one group setting field must be provided',
          'options',
          options,
          'validation_failed'
        );
      }

      await this.channelService.updateChannelViewerGroupSetting(
        this.buildChannelViewerParams(options)
      );
      this.displayChannelViewerResult('Channel viewer group setting updated', { success: true }, options.output);
    }, 'channel.viewer.group-setting.update');
  }

  async listChannelViewers(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      const result = await this.channelService.listChannelViewers(
        this.buildChannelViewerParams(options)
      );
      this.displayChannelViewerResult('Channel viewers', result, options.output);
    }, 'channel.viewer.list');
  }

  async exportChannelViewers(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      const result = await this.channelService.exportChannelViewers(
        this.buildChannelViewerParams(options)
      );
      this.displayChannelViewerResult('Channel viewer export', { exportUrl: result }, options.output);
    }, 'channel.viewer.export');
  }

  async addChannelViewers(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      await this.channelService.addChannelViewers(
        this.buildChannelViewerParams(options)
      );
      this.displayChannelViewerResult('Channel viewers added', {
        success: true,
        viewerIds: this.requireStringList(options.viewerIds, 'viewerIds')
      }, options.output);
    }, 'channel.viewer.add');
  }

  async deleteChannelViewers(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      await this.channelService.deleteChannelViewers(
        this.buildChannelViewerParams(options)
      );
      this.displayChannelViewerResult('Channel viewers deleted', {
        success: true,
        viewerIds: this.requireStringList(options.viewerIds, 'viewerIds')
      }, options.output);
    }, 'channel.viewer.delete');
  }

  async transferChannelViewers(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      await this.channelService.transferChannelViewers(
        this.buildChannelViewerParams(options)
      );
      this.displayChannelViewerResult('Channel viewers transferred', {
        success: true,
        viewerIds: this.requireStringList(options.viewerIds, 'viewerIds'),
        targetGroupId: options.targetGroupId ?? null
      }, options.output);
    }, 'channel.viewer.transfer');
  }

  async importChannelViewers(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      const importFile = this.readChannelViewerImportFile(options.file);
      const result = await this.channelService.importChannelViewers({
        ...this.buildChannelViewerParams(options),
        file: importFile.file
      });
      this.displayChannelViewerResult('Channel viewers imported', {
        ...result,
        filePath: importFile.path,
        fileSize: importFile.size
      }, options.output);
    }, 'channel.viewer.import');
  }

  async listUnrelatedChannelViewers(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      const result = await this.channelService.listUnrelatedChannelViewers(
        this.buildChannelViewerParams(options)
      );
      this.displayChannelViewerResult('Unrelated channel viewers', result, options.output);
    }, 'channel.viewer.unrelated-list');
  }

  async getRoleAccount(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'account']);
      const result = await this.channelService.getAccount(options.channelId, options.account);
      this.displayHistoricalResult(result, options.output);
    }, 'channel.role.get');
  }

  async listRoleAccounts(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const result = await this.channelService.getAccounts(options.channelId);
      this.displayHistoricalResult(result, options.output);
    }, 'channel.role.list');
  }

  async deleteRoleAccount(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'account']);
      await this.ensureRoleAccountExists(options.channelId, options.account);
      await confirmWrite(options.force, `Delete role account ${options.account} from channel ${options.channelId}?`);
      const result = await this.channelService.deleteAccount(options.channelId, options.account);
      if (result !== true) {
        throw new Error(
          `Role account ${options.account} was not deleted: the API returned ${JSON.stringify(result)}`
        );
      }
      this.displayHistoricalResult({ success: true, result }, options.output, 'Role account deleted successfully');
    }, 'channel.role.delete');
  }

  /**
   * The batch-create endpoint takes no permission, so the "chat when banned" switch of the console's
   * batch guest form is applied to each guest the batch created, with one account update per guest.
   */
  async batchCreateRoleAccounts(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'accounts']);
      await confirmWrite(options.force, `Create ${options.accounts.length} role account(s) in channel ${options.channelId}?`);
      const result = await this.channelService.batchCreateAccounts(options.channelId, options.accounts);
      const appliedTo = options.chatWhenBannedEnabled === undefined
        ? []
        : await this.setChatWhenBanned(options.channelId, result, options.chatWhenBannedEnabled);
      const summary = appliedTo.length > 0
        ? `; chatWhenBannedEnabled=${options.chatWhenBannedEnabled} set on ${appliedTo.length} guest(s)`
        : '';
      this.displayHistoricalResult(result, options.output, `Role accounts created successfully${summary}`);
    }, 'channel.role.batch-create');
  }

  /**
   * Sets "chat when banned" on every guest of a batch-create answer and returns their accounts.
   * A guest's `chatWhenBannedEnabled` in the answer becomes the value its update returned.
   * A failed update names every account the batch created, because they exist from here on.
   */
  private async setChatWhenBanned(channelId: string, answer: unknown, enabled: string): Promise<string[]> {
    const accounts = (Array.isArray(answer) ? answer : [])
      .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && typeof item.account === 'string');
    const appliedTo: string[] = [];
    for (const account of accounts) {
      const accountId = account.account as string;
      if (String(account.role ?? '').toLowerCase() !== 'guest') {
        continue;
      }
      try {
        const updated = await this.channelService.updateAccountInfo({
          channelId,
          account: accountId,
          purviewList: [{ code: 'chatWhenBannedEnabled', enabled }]
        });
        account.chatWhenBannedEnabled = typeof updated?.chatWhenBannedEnabled === 'string' ? updated.chatWhenBannedEnabled : enabled;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(
          `Role accounts ${accounts.map((item) => String(item.account)).join(', ')} were created, but chatWhenBannedEnabled=${enabled} ` +
            `was not set on guest ${accountId} (${message}). Set it with channel role account-update.`
        );
      }
      appliedTo.push(accountId);
    }
    return appliedTo;
  }

  async getChannelAdverts(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const result = await this.channelService.getChannelAdverts(options.channelId);
      this.displayHistoricalResult(result, options.output);
    }, 'channel.advert.list');
  }

  async getCallbackSetting(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const result = await this.channelService.getCallbackSetting(options.channelId);
      this.displayHistoricalResult(result, options.output);
    }, 'channel.callback.get');
  }

  async updateCallbackSetting(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      await confirmWrite(options.force, `Update callback settings for channel ${options.channelId}?`);
      const payload = this.compactHistoricalOptions(options, ['channelId', 'output', 'force']);
      const result = await this.channelService.updateCallbackSetting(options.channelId, payload);
      this.displayHistoricalResult(result ?? { success: true }, options.output, 'Callback settings updated successfully');
    }, 'channel.callback.update');
  }

  async getBookingSetting(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const result = await this.channelService.getBookingSetting(options.channelId);
      this.displayHistoricalResult(result, options.output);
    }, 'channel.booking.get');
  }

  async getEnrollRecord(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'viewerId']);
      const result = await this.channelService.getEnrollRecord(options.channelId, options.viewerId);
      this.displayHistoricalResult(result, options.output);
    }, 'channel.enroll-record.get');
  }

  async getEnrollSetting(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const result = await this.channelService.getEnrollSetting(options.channelId);
      this.displayHistoricalResult(result, options.output);
    }, 'channel.enroll-setting.get');
  }

  async getBookingStats(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const result = await this.channelService.getBookingStats(options.channelId);
      this.displayHistoricalResult(result, options.output);
    }, 'channel.booking.stats');
  }

  async listRecordFiles(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const result = await this.channelService.listRecordFiles({
        channelId: options.channelId,
        page: options.page,
        pageSize: options.pageSize,
      });
      this.displayHistoricalResult(result, options.output);
    }, 'channel.record-file.list');
  }

  async listRecordFileOutlines(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const result = await this.channelService.listRecordFileOutlines({
        channelId: options.channelId,
        fileId: options.fileId,
        page: options.page,
        pageSize: options.pageSize,
      });
      this.displayHistoricalResult(result, options.output);
    }, 'channel.record-file.outline.list');
  }

  async updateBookingSetting(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const given = apiParams(options) as Record<string, unknown>;
      const switchKeys = [
        'bookingEnabled',
        'smsRemindEnabled',
        'smsRemindSendTimePoint',
        'bookingTips',
        'displayBookingNumberEnabled',
        'customBookingEnabled',
        'customBookingCallbackUrl'
      ];
      if (!switchKeys.some((key) => given[key] !== undefined)) {
        throw new PolyVValidationError(
          'At least one booking switch option is required: --booking-enabled, --sms-remind-enabled, --sms-remind-send-time-point, --booking-tips, --display-booking-number-enabled, --custom-booking-enabled, --custom-booking-callback-url',
          'options',
          options,
          'validation_failed'
        );
      }
      await confirmWrite(options.force, `Update booking settings for channel ${options.channelId}?`);
      // The live API rejects an update that leaves bookingEnabled or smsRemindEnabled
      // out, and reports one missing field at a time. Send the stored value for every
      // switch the caller did not set.
      const current = await this.channelService.getBookingSetting(options.channelId);
      // A blank value is left out for bookingTips and for the callback URL alike. The
      // API answers 签名错误 to a request that carries an empty parameter, so a channel
      // whose booking tips were never set could not be updated at all.
      const payload: Record<string, unknown> = {
        channelId: options.channelId,
        bookingEnabled: current.bookingEnabled,
        smsRemindEnabled: current.smsRemindEnabled,
        smsRemindSendTimePoint: current.smsRemindSendTimePoint,
        ...(current.bookingTips ? { bookingTips: current.bookingTips } : {}),
        displayBookingNumberEnabled: current.displayBookingNumberEnabled,
        customBookingEnabled: current.customBookingEnabled,
        ...(current.customBookingCallbackUrl ? { customBookingCallbackUrl: current.customBookingCallbackUrl } : {}),
        ...given
      };
      // The API stores custom remind as on with no callback URL. The console refuses
      // that with 请输入正确的回调地址, so refuse it here before the request. A channel
      // that is already in that state keeps its other switches changeable.
      if (given.customBookingEnabled === 'Y' && !payload.customBookingCallbackUrl) {
        throw new PolyVValidationError(
          '--custom-booking-callback-url is required when --custom-booking-enabled is Y',
          'customBookingCallbackUrl',
          options,
          'validation_failed'
        );
      }
      const result = await this.channelService.updateBookingSetting(payload);
      this.displayHistoricalResult(result ?? { success: true }, options.output, 'Booking settings updated successfully');
    }, 'channel.booking.update');
  }

  async getSeminarRecordSetting(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const result = await this.channelService.getSeminarRecordSetting(options.channelId);
      this.displayHistoricalResult(result, options.output);
    }, 'channel.seminar-record.get');
  }

  async updateSeminarRecordSetting(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      // The API takes the switch and the mode together; name both when one is missing
      const missing: string[] = [];
      if (options.enabled === undefined) missing.push('--enabled');
      if (options.recordMode === undefined) missing.push('--record-mode');
      if (missing.length > 0) {
        throw new PolyVValidationError(
          `channel seminar-record update is missing required options: ${missing.join(', ')}.`,
          'options',
          missing,
          'required'
        );
      }
      await confirmWrite(options.force, `Update the seminar recording of channel ${options.channelId}?`);
      await this.channelService.updateSeminarRecordSetting(options.channelId, options.enabled, options.recordMode);
      // The API answers with a bare true; show what was asked for instead
      this.displayHistoricalResult(
        { channelId: options.channelId, enabled: options.enabled, recordMode: options.recordMode },
        options.output,
        'Seminar recording updated successfully'
      );
    }, 'channel.seminar-record.update');
  }

  async getPptRecordSetting(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const result = await this.channelService.getPptRecordSetting(options.channelId);
      this.displayHistoricalResult(result, options.output);
    }, 'channel.ppt-record.setting-get');
  }

  async listPptRecordTasks(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const result = await this.channelService.listPptRecordTasks(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output);
    }, 'channel.ppt-record.list');
  }

  async addPptRecordTask(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'videoId']);
      await confirmWrite(options.force, `Create PPT record task for video ${options.videoId}?`);
      const result = await this.channelService.addPptRecordTask(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output, 'PPT record task created successfully');
    }, 'channel.ppt-record.add-task');
  }

  async updatePptRecordSetting(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      await confirmWrite(options.force, `Update PPT record settings for channel ${options.channelId}?`);
      const result = await this.channelService.updatePptRecordSetting(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output, 'PPT record settings updated successfully');
    }, 'channel.ppt-record.setting-update');
  }

  async deletePptRecord(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'taskIds']);
      await confirmWrite(options.force, `Delete PPT record task(s) ${options.taskIds}?`);
      const result = await this.channelService.deletePptRecord(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output, 'PPT record task(s) deleted successfully');
    }, 'channel.ppt-record.delete');
  }

  async copyChannel(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      await confirmWrite(options.force, `Copy channel ${options.channelId}?`);
      const payload = this.compactHistoricalOptions(options, ['channelId', 'output', 'force']);
      const result = await this.channelService.copyChannel(options.channelId, payload);
      this.displayHistoricalResult({ channelId: result }, options.output, 'Channel copied successfully');
    }, 'channel.copy');
  }

  async getUserChildrenChannels(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['childUserId', 'pageNumber', 'pageSize']);
      const result = await this.channelService.getUserChildrenChannels(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output);
    }, 'channel.children.list');
  }

  async getWatchApiToken(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'viewerId']);
      const result = await this.channelService.getWatchApiToken(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output);
    }, 'channel.token.watch-api');
  }

  async getApiToken(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'viewerId']);
      const result = await this.channelService.getApiToken(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output);
    }, 'channel.token.api');
  }

  async getTokenLoginUrl(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const result = await this.channelService.getTokenLoginUrl(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output);
    }, 'channel.token.login-url');
  }

  /**
   * Prints the start links of the desktop client and the mobile app, assembled here after one read of the channel,
   * or of a role account when `accountId` is given: the console's guest login dialog builds the mobile app link
   * from the guest account and its password, and keeps the desktop client link the channel's.
   */
  async getStartUrl(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId']);
      const channelId = String(options.channelId);
      const accountId = options.accountId === undefined ? undefined : String(options.accountId);
      if (options.password !== undefined && accountId === undefined) {
        throw new PolyVValidationError(
          '--password is only used together with --account-id, the role account the mobile app link is for',
          'password',
          '(not shown)',
          'validation_failed'
        );
      }
      const linkAccountId = accountId ?? channelId;
      const password = accountId !== undefined && options.password !== undefined
        ? String(options.password)
        : await this.readStartLinkPassword(channelId, accountId);
      const clientStartUrl = `${CLIENT_START_URL}?channelId=${channelId}`;
      const mobileAppStartUrl = buildMobileAppStartUrl(linkAccountId, password);
      this.displayHistoricalResult(
        { channelId, ...(accountId !== undefined && { accountId }), clientStartUrl, mobileAppStartUrl },
        options.output
      );
    }, 'channel.start-url');
  }

  /**
   * The mobile app link carries a password: the channel's, or the role account's for the link of that account.
   * The account API answers for an account of any channel, so the account's own channel is what ties it to the request.
   */
  private async readStartLinkPassword(channelId: string, accountId: string | undefined): Promise<string> {
    if (accountId === undefined) {
      return this.readChannelPassword(channelId);
    }
    const roleAccount = await this.ensureRoleAccountExists(channelId, accountId);
    const ownerChannel = roleAccount.channelId;
    if (ownerChannel !== undefined && ownerChannel !== null && String(ownerChannel) !== channelId) {
      throw new PolyVValidationError(
        `角色账号不属于这个频道: ${accountId} (属于频道 ${String(ownerChannel)})`,
        'accountId',
        accountId,
        'validation_failed'
      );
    }
    return typeof roleAccount.passwd === 'string' ? roleAccount.passwd : '';
  }

  /** The mobile app link carries the channel password, which the basic list returns as channelPasswd */
  private async readChannelPassword(channelId: string): Promise<string> {
    const result = await this.channelService.listAllChannelBasic({ channelIds: channelId });
    const contents = Array.isArray(result?.contents) ? result.contents : [];
    const row = contents.find((item: { channelId?: unknown }) => String(item?.channelId) === channelId);
    if (!row) {
      throw new PolyVValidationError(`找不到频道: ${channelId}`, 'channelId', channelId, 'not_found');
    }
    return typeof row.channelPasswd === 'string' ? row.channelPasswd : '';
  }

  async getChatToken(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'userId', 'role']);
      const result = await this.channelService.getChatToken(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output);
    }, 'channel.token.chat');
  }

  async listChannelsFollow(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelIds']);
      const result = await this.channelService.listChannelsFollow({ channelIds: options.channelIds });
      this.displayHistoricalResult(result, options.output);
    }, 'channel.follow.list');
  }

  async updateChannelsFollow(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelIds', 'qrCodeUrl']);
      this.validateFollowTexts(options);
      await confirmWrite(options.force, `Update follow settings for channel(s) ${options.channelIds}?`);
      const result = await this.channelService.updateChannelsFollow(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result ?? { success: true }, options.output, 'Follow settings updated successfully');
    }, 'channel.follow.update');
  }

  /**
   * Refuses an empty entry text or popup text before the request. The console requires all three
   * (请输入入口文案 / 请输入弹窗提示文案) and the API reads an empty one as "leave the stored text
   * unchanged", so without this check the command would answer success and change nothing.
   * Omit the option to keep the stored text.
   */
  private validateFollowTexts(
    options: { entranceText?: string; tips?: string; pcFollowTips?: string }
  ): void {
    const fields = [
      ['entranceText', '--entrance-text', '入口文案'],
      ['tips', '--tips', '移动端-弹窗文案'],
      ['pcFollowTips', '--pc-follow-tips', 'PC-弹窗文案'],
    ] as const;
    for (const [field, flag, label] of fields) {
      const value = options[field];
      if (value !== undefined && value.trim() === '') {
        throw new PolyVValidationError(
          `${flag} cannot be empty; leave ${flag} out to keep the current one (${label}不能为空，不改${label}时不要带 ${flag})`,
          field,
          value,
          'invalid_value'
        );
      }
    }
  }

  async batchAddSubmeeting(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'subChannels']);
      await confirmWrite(options.force, `Save ${options.subChannels.length} submeeting channel(s) for ${options.channelId}?`);
      const result = await this.channelService.batchAddSubmeeting(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output, 'Submeeting channels saved successfully');
    }, 'channel.submeeting.batch-add');
  }

  async stopQuestionnaires(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelIds']);
      await confirmWrite(options.force, `Stop questionnaire(s) for channel(s) ${options.channelIds}?`);
      const result = await this.channelService.channelsStopQuestionnaire({ channelIds: options.channelIds });
      this.displayHistoricalResult(result, options.output, 'Questionnaire(s) stopped successfully');
    }, 'channel.questionnaire.stop');
  }

  async batchUpdateDanmu(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelIds', 'closeDanmu', 'showDanmuInfoEnabled']);
      await confirmWrite(options.force, `Update danmu settings for channel(s) ${options.channelIds}?`);
      const result = await this.channelService.batchUpdateDanmu(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output, 'Danmu settings updated successfully');
    }, 'channel.danmu.batch-update');
  }

  async setChannelToken(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'token']);
      await confirmWrite(options.force, `Set one-time login token for channel ${options.channelId}?`);
      const result = await this.channelService.setChannelToken(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output, 'Channel token set successfully');
    }, 'channel.token.set');
  }

  async setAccountToken(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'token']);
      await confirmWrite(options.force, `Set sub-channel account token for channel ${options.channelId}?`);
      const result = await this.channelService.setAccountToken(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output, 'Account token set successfully');
    }, 'channel.token.set-account');
  }

  async setMaxViewer(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'userId', 'maxViewer']);
      this.validateViewerLimit(options.maxViewer, 'maxViewer');
      await confirmWrite(options.force, `Set max viewer count for channel ${options.channelId}?`);
      const result = await this.channelService.setMaxViewer(options.channelId, options.userId, options.maxViewer);
      this.displayHistoricalResult(result, options.output, 'Max viewer count updated successfully');
    }, 'channel.max-viewer.set');
  }

  async updateChannelPassword(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['userId', 'passwd']);
      validateChannelPassword(options.passwd);
      await confirmWrite(options.force, options.channelId ? `Update password for channel ${options.channelId}?` : 'Update password for all channels?');
      const result = await this.channelService.updateChannelPassword(options.userId, options.passwd, options.channelId);
      this.displayHistoricalResult(result, options.output, 'Channel password updated successfully');
    }, 'channel.password.update');
  }

  async setDiyUrlMarquee(options: any): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.requireFields(options, ['channelId', 'marqueeRestrict']);
      await confirmWrite(options.force, `Update marquee URL settings for channel ${options.channelId}?`);
      const result = await this.channelService.setDiyUrlMarquee(this.compactHistoricalOptions(options, ['output', 'force']));
      this.displayHistoricalResult(result, options.output, 'Marquee URL settings updated successfully');
    }, 'channel.marquee-url.set');
  }

  /**
   * Validates channel creation options from CLI
   * @param options Options to validate
   * @throws {PolyVValidationError} When validation fails
   */
  private validateCreateOptions(options: ChannelCreateOptions): void {
    const errors: string[] = [];

    // Validate required fields
    if (!options.name || typeof options.name !== 'string') {
      errors.push('Channel name is required and must be a string');
    } else if (options.name.trim().length === 0) {
      errors.push('Channel name cannot be empty');
    } else if (options.name.length > 100) {
      errors.push('Channel name cannot exceed 100 characters');
    }

    // Validate optional fields
    if (options.description !== undefined) {
      if (typeof options.description !== 'string') {
        errors.push('Description must be a string');
      } else if (options.description.length > 500) {
        errors.push('Description cannot exceed 500 characters');
      }
    }

    if (options.maxViewers !== undefined) {
      if (typeof options.maxViewers !== 'number' || !Number.isInteger(options.maxViewers) || options.maxViewers < 0) {
        errors.push('Max viewers must be a whole number of 0 or more');
      } else if (options.maxViewers > MAX_VIEWER_LIMIT) {
        errors.push('Max viewers cannot exceed 100,000');
      }
    }

    if (options.autoRecord) {
      errors.push(
        '--auto-record has no effect and is not supported. Use --record-mode <auto|manual> with --scene seminar, '
          + 'or --is-record <Y|N> with --scene smallclass. The other scenes have no recording setting when a channel is created'
      );
    }

    if (options.output !== undefined && !['table', 'json'].includes(options.output)) {
      errors.push('Output format must be either "table" or "json"');
    }

    // Each recording setting belongs to one scene; the API drops it on every other scene
    const scene = options.scene ?? 'topclass';
    if (!(validCreateScenes as readonly string[]).includes(scene)) {
      errors.push(`Scene must be one of: ${validCreateScenes.join(', ')}`);
    }
    if (options.recordMode !== undefined && scene !== 'seminar') {
      errors.push('--record-mode applies only to --scene seminar');
    }
    if (scene === 'smallclass') {
      if (options.smallClassSizeLimit === undefined || ![1, 6, 12].includes(options.smallClassSizeLimit)) {
        errors.push('--small-class-size-limit is required for --scene smallclass and must be 1, 6 or 12');
      }
    } else if (options.smallClassSizeLimit !== undefined) {
      errors.push('--small-class-size-limit applies only to --scene smallclass');
    }
    if (options.isRecord !== undefined) {
      if (scene !== 'smallclass') {
        errors.push('--is-record applies only to --scene smallclass');
      } else if (options.isRecord !== 'Y' && options.isRecord !== 'N') {
        errors.push('Is-record must be Y or N');
      }
    }
    if (options.newSessionEnabled !== undefined && options.newSessionEnabled !== 'Y' && options.newSessionEnabled !== 'N') {
      errors.push('New-session-enabled must be Y or N');
    }
    if (options.linkMicLimit !== undefined) {
      if (typeof options.linkMicLimit !== 'number' || !Number.isInteger(options.linkMicLimit) || options.linkMicLimit < 0 || options.linkMicLimit > 16) {
        errors.push('Link mic limit must be an integer between 0 and 16');
      }
    }
    if (options.splashImg !== undefined) {
      if (typeof options.splashImg !== 'string' || options.splashImg.trim().length === 0) {
        errors.push('Splash image URL cannot be empty');
      }
    }
    if (options.h5LowLatencyFlvEnabled !== undefined && options.h5LowLatencyFlvEnabled !== 'Y' && options.h5LowLatencyFlvEnabled !== 'N') {
      errors.push('H5-low-latency-flv-enabled must be Y or N');
    }
    // The console shows the 参会者摄像头显示 checkbox for the seminar scene only and drops it on every other scene
    if (options.seminarPushPhotoStreamEnabled !== undefined) {
      if (scene !== 'seminar') {
        errors.push('--seminar-push-photo-stream-enabled applies only to --scene seminar');
      } else if (options.seminarPushPhotoStreamEnabled !== 'Y' && options.seminarPushPhotoStreamEnabled !== 'N') {
        errors.push('Seminar-push-photo-stream-enabled must be Y or N');
      }
    }
    // The proactive latency switch is stored as given for every scene (the console form is what forces N on a seminar)
    if (options.highLatencyEnabled !== undefined && options.highLatencyEnabled !== 'Y' && options.highLatencyEnabled !== 'N') {
      errors.push('High-latency-enabled must be Y or N');
    }
    // The create API drops the seminar passwords on every other scene without a word
    if (options.seminarHostPassword !== undefined && scene !== 'seminar') {
      errors.push('--seminar-host-password applies only to --scene seminar');
    }
    if (options.seminarAttendeePassword !== undefined && scene !== 'seminar') {
      errors.push('--seminar-attendee-password applies only to --scene seminar');
    }
    if (options.seminarHostPassword !== undefined && options.seminarHostPassword.trim().length === 0) {
      errors.push('Seminar host password cannot be empty');
    }
    if (options.seminarAttendeePassword !== undefined && options.seminarAttendeePassword.trim().length === 0) {
      errors.push('Seminar attendee password cannot be empty');
    }

    if (options.template !== undefined) {
      const validTemplates = ['ppt', 'portrait_ppt', 'alone', 'portrait_alone', 'topclass', 'portrait_topclass', 'seminar'];
      if (!validTemplates.includes(options.template)) {
        errors.push(`Template must be one of: ${validTemplates.join(', ')}`);
      }
    }

    if (options.password !== undefined) {
      if (typeof options.password !== 'string') {
        errors.push('Password must be a string');
      } else if (options.password.length < 6 || options.password.length > 16) {
        errors.push('Password must be 6-16 characters long');
      } else if (!/^[a-zA-Z0-9]+$/.test(options.password)) {
        errors.push('Password must contain only alphanumeric characters');
      }
    }

    if (errors.length > 0) {
      throw new PolyVValidationError(
        `Channel creation options validation failed: ${errors.join(', ')}`,
        'options',
        options,
        'validation_failed'
      );
    }
  }

  /**
   * Transforms CLI options to API request format
   * @param options CLI options
   * @returns API request object
   */
  private transformToCreateRequest(options: ChannelCreateOptions): ChannelCreateRequest {
    const request: ChannelCreateRequest = {
      name: options.name.trim(),
      newScene: options.scene || 'topclass', // Default scene
      template: options.template || 'ppt' // Default template
    };

    // Add optional parameters
    if (options.password) {
      request.channelPasswd = options.password;
    }

    if (options.description !== undefined && options.description.trim()) {
      request.description = options.description;
    }

    // The recording settings reach the API only for the scene they belong to, which
    // validateCreateOptions has checked
    if (options.recordMode !== undefined) {
      request.recordMode = options.recordMode;
    }
    if (options.smallClassSizeLimit !== undefined) {
      request.smallClassSizeLimit = options.smallClassSizeLimit;
    }
    if (options.isRecord !== undefined) {
      request.isRecord = options.isRecord;
    }
    if (options.newSessionEnabled !== undefined) {
      request.newSessionEnabled = options.newSessionEnabled;
    }
    if (options.linkMicLimit !== undefined) {
      request.linkMicLimit = options.linkMicLimit;
    }
    if (options.splashImg !== undefined && options.splashImg.trim()) {
      request.splashImg = options.splashImg.trim();
    }
    if (options.h5LowLatencyFlvEnabled !== undefined) {
      request.h5LowLatencyFlvEnabled = options.h5LowLatencyFlvEnabled;
    }
    if (options.seminarPushPhotoStreamEnabled !== undefined) {
      request.seminarPushPhotoStreamEnabled = options.seminarPushPhotoStreamEnabled;
    }
    if (options.highLatencyEnabled !== undefined) {
      request.highLatencyEnabled = options.highLatencyEnabled;
    }
    if (options.seminarHostPassword !== undefined) {
      request.seminarHostPassword = options.seminarHostPassword;
    }
    if (options.seminarAttendeePassword !== undefined) {
      request.seminarAttendeePassword = options.seminarAttendeePassword;
    }

    // maxViewers is not part of the create request: see applyViewerLimit

    return request;
  }

  /**
   * Displays the created channel information
   * @param channel Created channel model
   * @param options The options the channel was created with
   */
  private displayChannelCreated(channel: ChannelModel, options: ChannelCreateOptions): void {
    const format = options.output ?? 'table';
    const displayData = {
      channelId: channel.channelId,
      name: channel.name,
      userId: channel.userId,
      password: channel.channelPasswd ? '***' : '-', // Mask password for security
      scene: channel.newScene,
      template: channel.template,
      status: channel.status || 'waiting',
      created: channel.createdAt ? channel.createdAt.toLocaleString() : 'Just now',
      // Shown only when they were asked for, so the output of a plain create stays as it was
      ...(channel.description ? { description: channel.description } : {}),
      ...(options.maxViewers !== undefined ? { maxViewers: options.maxViewers } : {}),
      ...(options.recordMode !== undefined ? { recordMode: options.recordMode } : {}),
      ...(options.isRecord !== undefined ? { isRecord: options.isRecord } : {}),
      ...(options.newSessionEnabled !== undefined ? { newSessionEnabled: options.newSessionEnabled } : {}),
      ...(options.seminarPushPhotoStreamEnabled !== undefined ? { seminarPushPhotoStreamEnabled: options.seminarPushPhotoStreamEnabled } : {}),
      ...(options.highLatencyEnabled !== undefined ? { highLatencyEnabled: options.highLatencyEnabled } : {}),
      ...(options.seminarHostPassword !== undefined
        ? { seminarHostPassword: echoedPassword(options.seminarHostPassword, channel.seminarHostPassword) }
        : {}),
      ...(options.seminarAttendeePassword !== undefined
        ? { seminarAttendeePassword: echoedPassword(options.seminarAttendeePassword, channel.seminarAttendeePassword) }
        : {})
    };

    this.displaySuccess('Channel created successfully', displayData, format);

    // Show additional information in table mode
    if (format === 'table') {
      this.displayInfo('Channel is ready for streaming configuration');
      
      if (channel.channelPasswd) {
        this.displayWarning('Channel password has been set - remember to provide it to viewers');
      }
    }
  }

  /**
   * Validates channel list options from CLI
   * @param options Options to validate
   * @throws {PolyVValidationError} When validation fails
   */
  private validateListOptions(options: ChannelListOptions): void {
    const errors: string[] = [];

    // Validate page parameter
    if (options.page !== undefined) {
      if (typeof options.page !== 'number' || !Number.isInteger(options.page) || options.page < 1) {
        errors.push('Page must be a positive integer (minimum 1)');
      }
    }

    // Validate limit parameter
    if (options.limit !== undefined) {
      if (typeof options.limit !== 'number' || !Number.isInteger(options.limit) || options.limit < 1 || options.limit > 100) {
        errors.push('Limit must be an integer between 1 and 100');
      }
    }

    // Validate output format
    if (options.output !== undefined && !['table', 'json'].includes(options.output)) {
      errors.push('Output format must be either "table" or "json"');
    }

    // Validate optional string parameters
    if (options.categoryId !== undefined && (typeof options.categoryId !== 'string' || options.categoryId.trim().length === 0)) {
      errors.push('Category ID must be a non-empty string');
    }

    if (options.keyword !== undefined && (typeof options.keyword !== 'string' || options.keyword.trim().length === 0)) {
      errors.push('Keyword must be a non-empty string');
    }

    // Validate watch status filter
    const validWatchStatuses: ChannelListWatchStatus[] = ['live', 'playback', 'end', 'waiting', 'unStart'];
    if (options.watchStatus !== undefined && !validWatchStatuses.includes(options.watchStatus)) {
      errors.push(`Watch status must be one of: ${validWatchStatuses.join(', ')}`);
    }

    // Validate sort order
    const validOrderByValues: ChannelListOrderBy[] = ['startTimeDesc', 'startTimeAsc', 'channelCreatedTimeDesc'];
    if (options.orderBy !== undefined && !validOrderByValues.includes(options.orderBy)) {
      errors.push(`Order by must be one of: ${validOrderByValues.join(', ')}`);
    }

    if (errors.length > 0) {
      throw new PolyVValidationError(
        `Channel list options validation failed: ${errors.join(', ')}`,
        'options',
        options,
        'validation_failed'
      );
    }
  }

  /**
   * Validates channel get options from CLI
   * @param options Options to validate
   * @throws {PolyVValidationError} When validation fails
   */
  private validateGetOptions(options: ChannelGetOptions): void {
    const errors: string[] = [];

    // Validate required channelId parameter
    if (!options.channelId) {
      errors.push('Channel ID is required');
    } else if (typeof options.channelId !== 'string') {
      errors.push('Channel ID must be a string');
    } else if (options.channelId.trim().length === 0) {
      errors.push('Channel ID cannot be empty');
    }

    // Validate output format
    if (options.output !== undefined && !['table', 'json'].includes(options.output)) {
      errors.push('Output format must be either "table" or "json"');
    }

    if (errors.length > 0) {
      throw new PolyVValidationError(
        `Channel get options validation failed: ${errors.join(', ')}`,
        'options',
        options,
        'validation_failed'
      );
    }
  }

  /**
   * Validates channel update options from CLI
   * @param options Options to validate
   * @throws {PolyVValidationError} When validation fails
   */
  private validateUpdateOptions(options: ChannelUpdateOptions): void {
    const errors: string[] = [];

    // Validate required channelId parameter
    if (!options.channelId) {
      errors.push('Channel ID is required');
    } else if (typeof options.channelId !== 'string') {
      errors.push('Channel ID must be a string');
    } else if (options.channelId.trim().length === 0) {
      errors.push('Channel ID cannot be empty');
    }

    // Ensure at least one update field is provided
    const updateFields = [
      'name', 'description', 'publisher', 'password', 'maxViewers',
      'startTime', 'endTime', 'resetEndTime', 'authSettings', 'pageView', 'likes',
      'coverImg', 'splashImg', 'categoryId'
    ];
    const hasUpdateField = updateFields.some(field => options[field as keyof ChannelUpdateOptions] !== undefined);
    
    if (!hasUpdateField) {
      errors.push('At least one update parameter must be provided');
    }

    if (options.resetEndTime === 'Y' && options.endTime !== undefined) {
      errors.push('--reset-end-time Y clears the end time, so --end-time must be left out');
    }

    // Validate optional fields
    if (options.name !== undefined) {
      if (typeof options.name !== 'string') {
        errors.push('Channel name must be a string');
      } else if (options.name.trim().length === 0) {
        errors.push('Channel name cannot be empty');
      } else if (options.name.length > 100) {
        errors.push('Channel name cannot exceed 100 characters');
      }
    }

    if (options.description !== undefined) {
      if (typeof options.description !== 'string') {
        errors.push('Description must be a string');
      } else if (options.description.length > 500) {
        errors.push('Description cannot exceed 500 characters');
      }
    }

    if (options.publisher !== undefined) {
      if (typeof options.publisher !== 'string') {
        errors.push('Publisher must be a string');
      }
    }

    if (options.password !== undefined) {
      if (typeof options.password !== 'string') {
        errors.push('Password must be a string');
      } else if (options.password.length < 6 || options.password.length > 16) {
        errors.push('Password must be 6-16 characters long');
      } else if (!/^[a-zA-Z0-9]+$/.test(options.password)) {
        errors.push('Password must contain only alphanumeric characters');
      }
    }

    if (options.maxViewers !== undefined) {
      if (typeof options.maxViewers !== 'number' || options.maxViewers <= 0) {
        errors.push('Max viewers must be a positive number');
      } else if (options.maxViewers > MAX_VIEWER_LIMIT) {
        errors.push('Max viewers cannot exceed 100,000');
      }
    }

    if (options.startTime !== undefined) {
      if (typeof options.startTime !== 'number' || options.startTime < 0) {
        errors.push('Start time must be a non-negative timestamp');
      }
    }

    if (options.endTime !== undefined) {
      if (typeof options.endTime !== 'number' || options.endTime < 0) {
        errors.push('End time must be a non-negative timestamp');
      }
      if (options.startTime !== undefined && options.endTime <= options.startTime) {
        errors.push('End time must be greater than start time');
      }
    }

    if (options.pageView !== undefined) {
      if (typeof options.pageView !== 'number' || options.pageView < 0) {
        errors.push('Page view count must be a non-negative number');
      }
    }

    if (options.likes !== undefined) {
      if (typeof options.likes !== 'number' || options.likes < 0) {
        errors.push('Likes count must be a non-negative number');
      }
    }

    if (options.coverImg !== undefined && typeof options.coverImg !== 'string') {
      errors.push('Cover image URL must be a string');
    }

    if (options.splashImg !== undefined && typeof options.splashImg !== 'string') {
      errors.push('Live cover image URL must be a string');
    }

    if (options.categoryId !== undefined) {
      if (typeof options.categoryId !== 'string') {
        errors.push('Category ID must be a string');
      } else if (options.categoryId.trim().length === 0) {
        errors.push('Category ID cannot be empty');
      }
    }

    // Validate output format
    if (options.output !== undefined && !['table', 'json'].includes(options.output)) {
      errors.push('Output format must be either "table" or "json"');
    }

    if (errors.length > 0) {
      throw new PolyVValidationError(
        `Channel update options validation failed: ${errors.join(', ')}`,
        'options',
        options,
        'validation_failed'
      );
    }
  }

  /**
   * Transforms CLI update options to API request format
   * @param options CLI options
   * @returns Formatted API request
   */
  private transformToUpdateRequest(options: ChannelUpdateOptions): ChannelUpdateRequest {
    const request: ChannelUpdateRequest = {
      channelId: options.channelId.trim()
    };

    // Build basicSetting object if any basic settings are provided
    const basicSetting: BasicSetting = {};
    let hasBasicSetting = false;

    if (options.name !== undefined) {
      basicSetting.name = options.name.trim();
      hasBasicSetting = true;
    }

    if (options.description !== undefined) {
      basicSetting.desc = options.description;
      hasBasicSetting = true;
    }

    if (options.publisher !== undefined) {
      basicSetting.publisher = options.publisher;
      hasBasicSetting = true;
    }

    if (options.password !== undefined) {
      basicSetting.channelPasswd = options.password;
      hasBasicSetting = true;
    }

    if (options.maxViewers !== undefined) {
      basicSetting.maxViewer = options.maxViewers;
      // The API stores the switch as it is sent and leaves it alone when it is left
      // out, so the number alone would be stored with the limit still off
      basicSetting.maxViewerRestrict = 'Y';
      hasBasicSetting = true;
    }

    if (options.startTime !== undefined) {
      basicSetting.startTime = options.startTime;
      hasBasicSetting = true;
    }

    if (options.endTime !== undefined) {
      basicSetting.endTime = options.endTime;
      hasBasicSetting = true;
    }

    if (options.resetEndTime !== undefined) {
      basicSetting.resetEndTime = options.resetEndTime;
      hasBasicSetting = true;
    }

    if (options.pageView !== undefined) {
      basicSetting.pageView = options.pageView;
      hasBasicSetting = true;
    }

    if (options.likes !== undefined) {
      basicSetting.likes = options.likes;
      hasBasicSetting = true;
    }

    if (options.coverImg !== undefined) {
      basicSetting.coverImg = options.coverImg;
      hasBasicSetting = true;
    }

    if (options.splashImg !== undefined) {
      basicSetting.splashImg = options.splashImg;
      hasBasicSetting = true;
    }

    if (options.categoryId !== undefined) {
      basicSetting.categoryId = options.categoryId.trim();
      hasBasicSetting = true;
    }

    if (hasBasicSetting) {
      request.basicSetting = basicSetting;
    }

    if (options.authSettings !== undefined) {
      request.authSettings = options.authSettings;
    }

    return request;
  }

  /**
   * Displays channel update success message
   * @param options Original CLI options
   */
  private displayChannelUpdated(options: ChannelUpdateOptions): void {
    const updateSummary: string[] = [];
    
    if (options.name !== undefined) updateSummary.push(`Name: ${options.name}`);
    if (options.description !== undefined) updateSummary.push(`Description: ${options.description}`);
    if (options.publisher !== undefined) updateSummary.push(`Publisher: ${options.publisher}`);
    if (options.password !== undefined) updateSummary.push('Password: ***');
    if (options.maxViewers !== undefined) updateSummary.push(`Max Viewers: ${options.maxViewers}`);
    if (options.startTime !== undefined) updateSummary.push(`Start Time: ${new Date(options.startTime).toLocaleString()}`);
    if (options.endTime !== undefined) updateSummary.push(`End Time: ${new Date(options.endTime).toLocaleString()}`);
    if (options.resetEndTime === 'Y') updateSummary.push('End Time: cleared');
    if (options.authSettings !== undefined) updateSummary.push(`Watch conditions: ${options.authSettings.length} rank(s)`);
    if (options.pageView !== undefined) updateSummary.push(`Page Views: ${options.pageView}`);
    if (options.likes !== undefined) updateSummary.push(`Likes: ${options.likes}`);
    if (options.coverImg !== undefined) updateSummary.push(`Live Room Icon: ${options.coverImg}`);
    if (options.splashImg !== undefined) updateSummary.push(`Live Cover Image: ${options.splashImg}`);
    if (options.categoryId !== undefined) updateSummary.push(`Category ID: ${options.categoryId}`);

    this.displaySuccess(`Channel ${options.channelId} updated successfully`);
    
    if (updateSummary.length > 0) {
      this.displayInfo('Updated fields:');
      updateSummary.forEach(summary => this.displayInfo(`  • ${summary}`));
    }

    if (options.password) {
      this.displayWarning('Channel password has been updated - remember to provide it to viewers');
    }
  }

  /**
   * Validates single channel delete options from CLI
   * @param options Options to validate
   * @throws {PolyVValidationError} When validation fails
   */
  private validateSingleDeleteOptions(options: ChannelDeleteOptions): void {
    const errors: string[] = [];

    // Validate required channelId parameter
    if (!options.channelId) {
      errors.push('Channel ID is required');
    } else if (typeof options.channelId !== 'string') {
      errors.push('Channel ID must be a string');
    } else if (options.channelId.trim().length === 0) {
      errors.push('Channel ID cannot be empty');
    }

    // Validate force flag
    if (options.force !== undefined && typeof options.force !== 'boolean') {
      errors.push('Force flag must be a boolean value');
    }

    // Validate output format
    if (options.output !== undefined && !['table', 'json'].includes(options.output)) {
      errors.push('Output format must be either "table" or "json"');
    }

    if (errors.length > 0) {
      throw new PolyVValidationError(
        `Channel delete options validation failed: ${errors.join(', ')}`,
        'options',
        options,
        'validation_failed'
      );
    }
  }

  /**
   * Validates channel delete options from CLI (for multiple channels)
   * @param options Options to validate
   * @throws {PolyVValidationError} When validation fails
   */
  private validateDeleteOptions(options: any): void {
    const errors: string[] = [];

    // Validate channelIds parameter
    if (!options.channelIds) {
      errors.push('Channel IDs are required');
    } else if (!Array.isArray(options.channelIds)) {
      errors.push('Channel IDs must be an array');
    } else if (options.channelIds.length === 0) {
      errors.push('At least one channel ID must be provided');
    } else if (options.channelIds.length > 100) {
      errors.push('Cannot delete more than 100 channels at once');
    } else {
      // Validate each channel ID
      for (let i = 0; i < options.channelIds.length; i++) {
        const channelId = options.channelIds[i];
        if (typeof channelId !== 'string') {
          errors.push(`Channel ID at position ${i + 1} must be a string`);
        } else if (channelId.trim().length === 0) {
          errors.push(`Channel ID at position ${i + 1} cannot be empty`);
        }
      }
    }

    // Validate output format
    if (options.output !== undefined && !['table', 'json'].includes(options.output)) {
      errors.push('Output format must be either "table" or "json"');
    }

    if (errors.length > 0) {
      throw new PolyVValidationError(
        `Channel delete options validation failed: ${errors.join(', ')}`,
        'options',
        options,
        'validation_failed'
      );
    }
  }

  /**
   * Transforms CLI delete options to API request format (legacy multiple channels)
   * @param options CLI options with channelIds array
   * @returns API request object
   */
  private transformToDeleteRequest(options: any): ChannelBatchDeleteRequest {
    return {
      channelIds: options.channelIds.map((id: string) => id.trim())
    };
  }

  /**
   * Displays the result of channel deletion (legacy multiple channels)
   * @param options Original delete options with channelIds array
   */
  private displayChannelsDeleted(options: any): void {
    const channelCount = options.channelIds.length;
    const channelText = channelCount === 1 ? 'channel' : 'channels';
    
    this.displaySuccess(`Successfully deleted ${channelCount} ${channelText}`);
    
    if (options.output === 'json') {
      const jsonData = {
        deleted: true,
        channelIds: options.channelIds,
        count: channelCount
      };
      this.displayData(jsonData, 'json');
    } else {
      this.displayInfo('Deleted channels:');
      options.channelIds.forEach((channelId: string) => {
        this.displayInfo(`  • Channel ${channelId}`);
      });
    }
  }

  /**
   * Displays the result of single channel deletion
   * @param options Original delete options
   */
  private displayChannelDeleted(options: ChannelDeleteOptions): void {
    this.displaySuccess(`Successfully deleted channel ${options.channelId}`);
    
    if (options.output === 'json') {
      const jsonData = {
        deleted: true,
        channelId: options.channelId,
        timestamp: new Date().toISOString()
      };
      this.displayData(jsonData, 'json');
    } else {
      this.displayInfo(`Channel ${options.channelId} has been permanently deleted`);
      this.displayWarning('This action cannot be undone');
    }
  }

  /**
   * Transforms CLI options to API request format
   * @param options CLI options
   * @returns API request object
   */
  private transformToListRequest(options: ChannelListOptions): ChannelListRequest {
    const request: ChannelListRequest = {};

    // Add pagination parameters with defaults
    if (options.page !== undefined) {
      request.page = options.page;
    }
    if (options.limit !== undefined) {
      request.limit = options.limit;
    }

    // Add optional filters (applied server-side by the API)
    if (options.categoryId) {
      request.categoryId = options.categoryId.trim();
    }
    if (options.keyword) {
      request.keyword = options.keyword.trim();
    }
    if (options.watchStatus) {
      request.watchStatus = options.watchStatus;
    }

    // Sort order; the service defaults to channel creation time descending
    if (options.orderBy) {
      request.orderBy = options.orderBy;
    }

    return request;
  }

  /**
   * Transforms CLI options to API request format for channel detail
   * @param options CLI options
   * @returns API request object
   */
  private transformToDetailRequest(options: ChannelGetOptions): ChannelDetailRequest {
    return {
      channelId: options.channelId.trim()
    };
  }

  /**
   * Displays the channels list information
   * @param channels Array of channel list items
   * @param request Original request for context
   * @param format Output format
   */
  private displayChannelsList(
    channels: ChannelListItem[],
    request: ChannelListRequest,
    format: OutputFormat = 'table'
  ): void {
    // Handle empty results
    if (channels.length === 0) {
      this.displayInfo('No channels found');
      return;
    }

    if (format === 'json') {
      // Display as JSON
      const jsonData = {
        channels: channels.map(channel => ({
          channelId: channel.channelId,
          name: channel.name,
          status: channel.status,
          scene: channel.scene,
          template: channel.template,
          startTime: channel.startTime ? channel.startTime.toISOString() : null,
          description: channel.description,
          maxViewers: channel.maxViewers
        })),
        pagination: {
          page: request.page ?? 1,
          limit: request.limit ?? 20,
          total: channels.length
        }
      };
      this.displayData(jsonData, 'json');
    } else {
      // Display as table
      const tableData = channels.map(channel => ({
        'Channel ID': channel.channelId,
        'Name': channel.name,
        'Status': channel.status,
        'Scene': channel.scene,
        'Template': channel.template,
        'Start Time': channel.startTime ? channel.startTime.toLocaleDateString() : '-'
      }));

      this.displaySuccess(`Found ${channels.length} channels`, tableData, 'table');
      
      // Show pagination info
      const page = request.page ?? 1;
      const limit = request.limit ?? 20;
      this.displayInfo(`Page ${page}, showing up to ${limit} channels per page`);
    }
  }

  /**
   * Displays detailed information for a specific channel
   * @param channelDetail Channel detail model
   * @param format Output format
   */
  private displayChannelDetail(channelDetail: ChannelDetailModel, format: OutputFormat = 'table'): void {
    if (format === 'json') {
      // Display as JSON with all available data
      const jsonData = {
        channelId: channelDetail.channelId,
        name: channelDetail.name,
        scene: channelDetail.scene,
        newScene: channelDetail.newScene,
        template: channelDetail.template,
        channelPasswd: channelDetail.channelPasswd ? '***masked***' : null,
        publisher: channelDetail.publisher,
        startTime: channelDetail.startTime,
        endTime: channelDetail.endTime,
        pureRtcEnabled: channelDetail.pureRtcEnabled,
        pageView: channelDetail.pageView,
        likes: channelDetail.likes,
        coverImg: channelDetail.coverImg,
        splashImg: channelDetail.splashImg,
        splashEnabled: channelDetail.splashEnabled,
        bgImg: channelDetail.bgImg,
        desc: channelDetail.desc,
        consultingMenuEnabled: channelDetail.consultingMenuEnabled,
        maxViewerRestrict: channelDetail.maxViewerRestrict,
        maxViewer: channelDetail.maxViewer,
        watchStatus: channelDetail.watchStatus,
        watchStatusText: channelDetail.watchStatusText,
        userCategory: channelDetail.userCategory,
        authSettings: channelDetail.authSettings,
        linkMicLimit: channelDetail.linkMicLimit,
        createdAccountId: channelDetail.createdAccountId,
        createdAccountEmail: channelDetail.createdAccountEmail,
        createdTime: channelDetail.createdTime,
        labelData: channelDetail.labelData,
        clientAloneTemplateBackgroundUrl: channelDetail.clientAloneTemplateBackgroundUrl,
        liveCdnBackgroundUrl: channelDetail.liveCdnBackgroundUrl,
        pushUrl: channelDetail.pushUrl ? '***masked***' : null,
        pushSecret: channelDetail.pushSecret ? '***masked***' : null,
        streamType: channelDetail.streamType,
        onlyOutEnabled: channelDetail.onlyOutEnabled,
        newSessionEnabled: channelDetail.newSessionEnabled
      };
      this.displayData(jsonData, 'json');
    } else {
      // Display as grouped tables for better readability
      this.displaySuccess(`Channel Details: ${channelDetail.name}`, null, 'table');
      
      // Basic Information
      const basicInfo = {
        'Channel ID': channelDetail.channelId.toString(),
        'Name': channelDetail.name,
        'Publisher': channelDetail.publisher || '-',
        'Description': channelDetail.desc || '-',
        'Status': `${channelDetail.watchStatus} (${channelDetail.watchStatusText})`,
        'Scene': channelDetail.newScene !== 'undefined' ? channelDetail.newScene : channelDetail.scene,
        'Template': channelDetail.template !== 'undefined' ? channelDetail.template : '-'
      };
      this.displayInfo('📋 Basic Information');
      this.displayData(basicInfo, 'table');

      // Configuration Settings
      const configInfo = {
        'Channel Password': channelDetail.channelPasswd ? 'Set (***masked***)' : 'Not set',
        'Pure RTC': channelDetail.pureRtcEnabled === 'Y' ? 'Enabled' : 'Disabled',
        'Max Viewer Restrict': channelDetail.maxViewerRestrict === 'Y' ? 'Enabled' : 'Disabled',
        'Max Viewers': channelDetail.maxViewer > 0 ? channelDetail.maxViewer.toString() : 'Unlimited',
        'Link Mic Limit': channelDetail.linkMicLimit.toString(),
        'Consulting Menu': channelDetail.consultingMenuEnabled === 'Y' ? 'Enabled' : 'Disabled',
        'Splash Page': channelDetail.splashEnabled === 'Y' ? 'Enabled' : 'Disabled',
        'Series Live': channelDetail.newSessionEnabled === 'Y' ? 'Enabled' : 'Disabled'
      };
      this.displayInfo('⚙️ Configuration');
      this.displayData(configInfo, 'table');

      // Statistics and Timing
      const statsInfo = {
        'Page Views': channelDetail.pageView.toString(),
        'Likes': channelDetail.likes.toString(),
        'Start Time': channelDetail.startTime > 0 ? new Date(channelDetail.startTime).toLocaleString() : 'Not set',
        'End Time': channelDetail.endTime > 0 ? new Date(channelDetail.endTime).toLocaleString() : 'Not set',
        'Created Time': new Date(channelDetail.createdTime).toLocaleString(),
        'Created By': channelDetail.createdAccountEmail || channelDetail.createdAccountId
      };
      this.displayInfo('📊 Statistics & Timing');
      this.displayData(statsInfo, 'table');

      // Category and Labels
      if (channelDetail.userCategory) {
        const categoryInfo = {
          'Category ID': channelDetail.userCategory.categoryId.toString(),
          'Category Name': channelDetail.userCategory.categoryName,
          'Rank': channelDetail.userCategory.rank.toString()
        };
        this.displayInfo('📁 Category Information');
        this.displayData(categoryInfo, 'table');
      }

      // Authentication Settings Summary
      if (channelDetail.authSettings && channelDetail.authSettings.length > 0) {
        const authSummary = channelDetail.authSettings.map((auth) => ({
          'Rank': auth.rank.toString(),
          'Type': auth.authType,
          'Enabled': auth.enabled,
          'Global Setting': auth.globalSettingEnabled
        }));
        this.displayInfo('🔐 Authentication Settings');
        this.displayData(authSummary, 'table');
      }

      // Labels
      if (channelDetail.labelData && channelDetail.labelData.length > 0) {
        this.displayInfo(`Labels: ${channelDetail.labelData.join(', ')}`);
      }

      // Additional URLs (if available)
      const urls: string[] = [];
      if (channelDetail.coverImg) urls.push(`Live Room Icon: ${channelDetail.coverImg}`);
      if (channelDetail.splashImg) urls.push(`Live Cover Image: ${channelDetail.splashImg}`);
      if (channelDetail.bgImg) urls.push(`Background Image: ${channelDetail.bgImg}`);
      if (urls.length > 0) {
        this.displayInfo('Images:\n' + urls.join('\n'));
      }
    }
  }

  private requireFields(options: Record<string, unknown>, fields: string[]): void {
    const missing = fields.filter((field) => {
      const value = options[field];
      return value === undefined || value === null || value === '';
    });

    if (missing.length > 0) {
      throw new PolyVValidationError(
        `Missing required option(s): ${missing.join(', ')}`,
        'options',
        options,
        'validation_failed'
      );
    }
  }

  /**
   * The delete endpoint answers success for an account that is already gone, so
   * read the account first and refuse when the server says it does not exist.
   * Returns the account it read.
   */
  private async ensureRoleAccountExists(channelId: string, account: string): Promise<{ passwd?: unknown; channelId?: unknown }> {
    let roleAccount: unknown;
    try {
      roleAccount = await this.channelService.getAccount(channelId, account);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/account does not exist|账号不存在/i.test(message)) {
        throw new PolyVValidationError(
          `角色账号不存在: ${account} (${message})`,
          'accountId',
          account,
          'not_found'
        );
      }
      throw error;
    }
    if (!roleAccount || typeof roleAccount !== 'object') {
      throw new PolyVValidationError(
        `角色账号不存在: ${account}`,
        'accountId',
        account,
        'not_found'
      );
    }
    return roleAccount as { passwd?: unknown; channelId?: unknown };
  }

  /** A viewer limit is a whole number from 0 (no limit) up to MAX_VIEWER_LIMIT */
  private validateViewerLimit(value: unknown, field: string): void {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MAX_VIEWER_LIMIT) {
      throw new PolyVValidationError(
        `${field} must be a whole number between 0 (no limit) and 100,000`,
        field,
        value,
        'validation_failed'
      );
    }
  }

  private compactHistoricalOptions(options: Record<string, unknown>, skip: string[] = []): Record<string, unknown> {
    const skipped = new Set(skip);
    return Object.fromEntries(
      Object.entries(options).filter(([key, value]) => !skipped.has(key) && value !== undefined && value !== '')
    );
  }

  private displayHistoricalResult(result: unknown, format: OutputFormat = 'table', successMessage?: string): void {
    if (successMessage && format !== 'json') {
      this.displaySuccess(successMessage);
    }

    if (result !== undefined) {
      this.displayData(result, format);
    } else if (format === 'json') {
      this.displayData({ success: true }, 'json');
    }
  }

  private buildChannelViewerParams(options: any): Record<string, unknown> {
    const params: Record<string, unknown> = {};
    const source = options ?? {};
    const skipped = new Set(['output', 'force', 'file', 'page', 'size', 'viewerIds', 'labelIds']);

    Object.entries(source).forEach(([key, value]) => {
      if (!skipped.has(key) && value !== undefined && value !== '') {
        params[key] = value;
      }
    });

    if (source.scope !== undefined) {
      params['scope'] = this.normalizeChannelViewerScope(source.scope);
    }

    if (source.page !== undefined) {
      params['pageNumber'] = source.page;
    }

    if (source.size !== undefined) {
      params['pageSize'] = source.size;
    }

    if (source.viewerIds !== undefined) {
      params['viewerIds'] = this.requireStringList(source.viewerIds, 'viewerIds');
    }

    if (source.labelIds !== undefined) {
      params['labelIds'] = this.requireStringList(source.labelIds, 'labelIds');
    }

    return params;
  }

  private normalizeChannelViewerScope(scope: unknown): 'user' | 'teacher' {
    if (scope === 'user' || scope === 'teacher') {
      return scope;
    }

    throw new PolyVValidationError(
      'scope must be user or teacher',
      'scope',
      scope,
      'validation_failed'
    );
  }

  private requireStringList(value: unknown, field: string): string[] {
    const list = this.normalizeStringList(value);
    if (list.length === 0) {
      throw new PolyVValidationError(
        `${field} must contain at least one value`,
        field,
        value,
        'validation_failed'
      );
    }
    return list;
  }

  private normalizeStringList(value: unknown): string[] {
    if (value === undefined || value === null) {
      return [];
    }

    const items = Array.isArray(value) ? value : String(value).split(',');
    return items.map((item) => String(item).trim()).filter(Boolean);
  }

  private readChannelViewerImportFile(filePath: unknown): { file: any; path: string; size: number } {
    if (typeof filePath !== 'string' || filePath.trim().length === 0) {
      throw new PolyVValidationError(
        'file path is required',
        'file',
        filePath,
        'validation_failed'
      );
    }

    const resolvedPath = resolve(filePath);
    if (!existsSync(resolvedPath)) {
      throw new PolyVValidationError(
        `file does not exist: ${resolvedPath}`,
        'file',
        filePath,
        'validation_failed'
      );
    }

    const stats = statSync(resolvedPath);
    if (!stats.isFile()) {
      throw new PolyVValidationError(
        `file path must point to a file: ${resolvedPath}`,
        'file',
        filePath,
        'validation_failed'
      );
    }

    if (stats.size <= 0) {
      throw new PolyVValidationError(
        `file must not be empty: ${resolvedPath}`,
        'file',
        filePath,
        'validation_failed'
      );
    }

    const allowedExtensions = new Set(['.xls', '.xlsx', '.csv']);
    const extension = extname(resolvedPath).toLowerCase();
    if (!allowedExtensions.has(extension)) {
      throw new PolyVValidationError(
        'file must be an .xls, .xlsx, or .csv file',
        'file',
        filePath,
        'validation_failed'
      );
    }

    const buffer = readFileSync(resolvedPath);
    return {
      file: new Blob([buffer]) as any,
      path: resolvedPath,
      size: stats.size
    };
  }

  private displayChannelViewerResult(
    message: string,
    result: any,
    format: OutputFormat = 'table'
  ): void {
    if (format === 'json') {
      this.displayData(result ?? { success: true }, 'json');
      return;
    }

    this.displaySuccess(message, result ?? { success: true }, 'table');
  }

}
