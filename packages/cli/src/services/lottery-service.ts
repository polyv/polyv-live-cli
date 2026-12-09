/**
 * @fileoverview SDK wrapper for lottery operations
 * @author Development Team
 * @since 11.5.0
 */

import { PolyVClient } from 'polyv-live-api-sdk';
import { AuthConfig } from '../types/auth';
import { PolyVError, PolyVValidationError } from '../utils/errors';
import { RANGE_KEYS, pickRangeParams } from '../utils/lottery-range';
import { DEFAULT_ACCEPT_FORM_INFO, lotteryAcceptErrors, pickAcceptParams } from '../utils/lottery-accept';
import {
  LotteryServiceConfig,
  CreateLotteryActivityParams,
  ListLotteryActivitiesParams,
  GetLotteryActivityParams,
  UpdateLotteryActivityParams,
  DeleteLotteryActivityParams,
  GetWinnerDetailParams,
  ListLotteryRecordsParams,
  ListChannelsLotteryParams,
  DownloadWinnerDetailParams,
  AddReceiveInfoV4Params,
} from '../types/lottery';

/**
 * SDK wrapper for lottery operations
 * Encapsulates V4ChannelService lottery activity methods and LiveInteractionService lottery methods
 */
export class LotteryServiceSdk {
  private readonly client: PolyVClient;
  private readonly v4Channel: any;
  private readonly liveInteraction: any;

  /**
   * Creates a new LotteryServiceSdk instance
   * @param authConfig Authentication configuration
   * @param _serviceConfig Service configuration (currently unused but required for consistency)
   */
  constructor(authConfig: AuthConfig, _serviceConfig?: LotteryServiceConfig) {
    this.client = new PolyVClient(authConfig);
    this.v4Channel = this.client.v4Channel;
    this.liveInteraction = this.client.liveInteraction;
  }

  /**
   * Create a lottery activity using V4 API
   * @param params Create lottery activity parameters
   * @returns API response
   */
  async createLotteryActivity(params: CreateLotteryActivityParams): Promise<any> {
    try {
      const result = await this.v4Channel.lotteryActivityCreate(
        this.buildLotteryActivityCreate(params)
      );
      return result;
    } catch (error) {
      throw this.wrapError(error, 'createLotteryActivity');
    }
  }

  /**
   * List lottery activities using V4 API
   * @param params List parameters
   * @returns API response with lottery activities list
   */
  async listLotteryActivities(params: ListLotteryActivitiesParams): Promise<any> {
    try {
      const result = await this.v4Channel.lotteryActivityList(params);
      return result;
    } catch (error) {
      throw this.wrapError(error, 'listLotteryActivities');
    }
  }

  /**
   * Get lottery activity details using V4 API
   * @param params Get parameters
   * @returns API response with lottery activity details
   */
  async getLotteryActivity(params: GetLotteryActivityParams): Promise<any> {
    try {
      const result = await this.v4Channel.lotteryActivityGet(params);
      return result;
    } catch (error) {
      throw this.wrapError(error, 'getLotteryActivity');
    }
  }

  /**
   * Update lottery activity using V4 API
   * @param params Update parameters
   * @returns API response
   */
  async updateLotteryActivity(params: UpdateLotteryActivityParams): Promise<any> {
    try {
      const currentResponse = await this.v4Channel.lotteryActivityGet({
        channelId: params.channelId,
        id: params.id,
      });
      const current = this.unwrapData<Record<string, unknown>>(currentResponse) ?? {};
      // --accept-type is checked against the condition the activity will have after the update
      const acceptErrors = lotteryAcceptErrors(
        params,
        String(params.lotteryCondition ?? current['lotteryCondition'])
      );
      if (acceptErrors.length > 0) {
        throw this.optionsError(params, acceptErrors);
      }
      const result = await this.v4Channel.lotteryActivityUpdate(
        this.buildLotteryActivityUpdate(params, current)
      );
      return result ?? this.successResponse();
    } catch (error) {
      throw this.wrapError(error, 'updateLotteryActivity');
    }
  }

  /**
   * Delete lottery activity using V4 API
   * @param params Delete parameters
   * @returns API response
   */
  async deleteLotteryActivity(params: DeleteLotteryActivityParams): Promise<any> {
    try {
      const result = await this.v4Channel.lotteryActivityDelete(params);
      return result ?? this.successResponse();
    } catch (error) {
      throw this.wrapError(error, 'deleteLotteryActivity');
    }
  }

  /**
   * Get winner detail list, or viewer-specific winner detail when viewerId is provided.
   * @param params Winner detail parameters
   * @returns API response with winner list
   */
  async getWinnerDetail(params: GetWinnerDetailParams): Promise<any> {
    try {
      if (params.viewerId) {
        const result = await this.v4Channel.queryWinnerViewer({
          channelId: params.channelId,
          lotteryId: params.lotteryId,
          viewerId: params.viewerId,
          pageNumber: params.page,
          pageSize: params.limit,
        });
        return result;
      }

      const result = await this.liveInteraction.getWinnerDetail({
        channelId: params.channelId,
        lotteryId: params.lotteryId,
        page: params.page,
        limit: params.limit,
      });
      return result;
    } catch (error) {
      throw this.wrapError(error, 'getWinnerDetail');
    }
  }

  /**
   * List lottery records using V4 Channel API
   * @param params List lottery records parameters
   * @returns API response with lottery records
   */
  async listLottery(params: ListLotteryRecordsParams): Promise<any> {
    try {
      const query = this.withDefaultLotteryTimeRange(params);
      const result = await this.v4Channel.listLotteryActivityRecords({
        channelId: query.channelId,
        sessionId: query.sessionId,
        startTimeBegin: query.startTime,
        startTimeEnd: query.endTime,
        pageNumber: query.page,
        pageSize: query.limit,
      });
      return result;
    } catch (error) {
      throw this.wrapError(error, 'listLottery');
    }
  }

  /**
   * List lottery records for a single channel using legacy LiveInteraction V3 API.
   * @param params List lottery records parameters
   * @returns API response with lottery records
   */
  async listLegacyLottery(params: ListLotteryRecordsParams): Promise<any> {
    try {
      const result = await this.liveInteraction.listLottery({
        channelId: params.channelId,
        startTime: params.startTime,
        endTime: params.endTime,
        sessionId: params.sessionId,
        page: params.page,
        limit: params.limit,
      });
      return result;
    } catch (error) {
      throw this.wrapError(error, 'listLegacyLottery');
    }
  }

  /**
   * List lottery records across channels using LiveInteraction V3 API
   * @param params List parameters
   * @returns API response with lottery records
   */
  async listChannelsLottery(params: ListChannelsLotteryParams): Promise<any> {
    try {
      const result = await this.liveInteraction.listChannelsLottery({
        channelIds: params.channelIds,
        startTime: params.startTime,
        endTime: params.endTime,
        sessionId: params.sessionId,
        page: params.page,
        limit: params.limit,
      });
      return result;
    } catch (error) {
      throw this.wrapError(error, 'listChannelsLottery');
    }
  }

  /**
   * Download winner details using LiveInteraction V3 API
   * @param params Download parameters
   * @returns API response with download data
   */
  async downloadWinnerDetail(params: DownloadWinnerDetailParams): Promise<any> {
    try {
      const result = await this.liveInteraction.downloadWinnerDetail({
        channelId: params.channelId,
        lotteryId: params.lotteryId,
      });
      return result;
    } catch (error) {
      throw this.wrapError(error, 'downloadWinnerDetail');
    }
  }

  /**
   * Add winner receive information using LiveInteraction V4 API
   * @param params Receive information parameters
   * @returns API response
   */
  async addReceiveInfoV4(params: AddReceiveInfoV4Params): Promise<any> {
    try {
      const result = await this.liveInteraction.addReceiveInfoV4({
        channelId: params.channelId,
        lotteryId: params.lotteryId,
        winnerCode: params.winnerCode,
        viewerId: params.viewerId,
        receiveInfo: params.receiveInfo,
      });
      return result;
    } catch (error) {
      throw this.wrapError(error, 'addReceiveInfoV4');
    }
  }

  async createConditionWaitLottery(params: Record<string, unknown>): Promise<any> {
    try {
      const result = await this.v4Channel.createConditionWaitLottery(params);
      return result ?? this.successResponse();
    } catch (error) {
      throw this.wrapError(error, 'createConditionWaitLottery');
    }
  }

  async listLotteryViewerGroups(params: Record<string, unknown>): Promise<any> {
    try {
      return await this.v4Channel.listLotteryViewerGroups(params);
    } catch (error) {
      throw this.wrapError(error, 'listLotteryViewerGroups');
    }
  }

  async createLotteryViewerGroup(params: Record<string, unknown>): Promise<any> {
    try {
      return await this.v4Channel.createLotteryViewerGroup(params);
    } catch (error) {
      throw this.wrapError(error, 'createLotteryViewerGroup');
    }
  }

  async updateLotteryViewerGroup(params: Record<string, unknown>): Promise<any> {
    try {
      return await this.v4Channel.updateLotteryViewerGroup(params);
    } catch (error) {
      throw this.wrapError(error, 'updateLotteryViewerGroup');
    }
  }

  async deleteLotteryViewerGroup(params: Record<string, unknown>): Promise<any> {
    try {
      const result = await this.v4Channel.deleteLotteryViewerGroup(params);
      return result ?? this.successResponse();
    } catch (error) {
      throw this.wrapError(error, 'deleteLotteryViewerGroup');
    }
  }

  async listLotteryGroupViewers(params: Record<string, unknown>): Promise<any> {
    try {
      return await this.v4Channel.listLotteryGroupViewers(params);
    } catch (error) {
      throw this.wrapError(error, 'listLotteryGroupViewers');
    }
  }

  async createLotteryGroupViewers(params: Record<string, unknown>): Promise<any> {
    try {
      return await this.v4Channel.createLotteryGroupViewers(params);
    } catch (error) {
      throw this.wrapError(error, 'createLotteryGroupViewers');
    }
  }

  async createLotteryGroupViewerNames(params: Record<string, unknown>): Promise<any> {
    try {
      return await this.v4Channel.createLotteryGroupViewerNames(params);
    } catch (error) {
      throw this.wrapError(error, 'createLotteryGroupViewerNames');
    }
  }

  async deleteLotteryGroupViewers(params: Record<string, unknown>): Promise<any> {
    try {
      const result = await this.v4Channel.deleteLotteryGroupViewers(params);
      return result ?? this.successResponse();
    } catch (error) {
      throw this.wrapError(error, 'deleteLotteryGroupViewers');
    }
  }

  async listLotteryBlacklistViewers(params: Record<string, unknown>): Promise<any> {
    try {
      return await this.v4Channel.listLotteryBlacklistViewers(params);
    } catch (error) {
      throw this.wrapError(error, 'listLotteryBlacklistViewers');
    }
  }

  async createLotteryBlacklistViewers(params: Record<string, unknown>): Promise<any> {
    try {
      return await this.v4Channel.createLotteryBlacklistViewers(params);
    } catch (error) {
      throw this.wrapError(error, 'createLotteryBlacklistViewers');
    }
  }

  async deleteLotteryBlacklistViewers(params: Record<string, unknown>): Promise<any> {
    try {
      const result = await this.v4Channel.deleteLotteryBlacklistViewers(params);
      return result ?? this.successResponse();
    } catch (error) {
      throw this.wrapError(error, 'deleteLotteryBlacklistViewers');
    }
  }

  async listLuckyBagWinners(params: Record<string, unknown>): Promise<any> {
    try {
      return await this.v4Channel.listLuckyBagWinners(params);
    } catch (error) {
      throw this.wrapError(error, 'listLuckyBagWinners');
    }
  }

  private buildLotteryActivityUpdate(
    params: UpdateLotteryActivityParams,
    current: Record<string, unknown>
  ): Record<string, unknown> {
    const currentCondition = String(current['lotteryCondition'] ?? '');
    const condition = String(params.lotteryCondition ?? currentCondition);
    const errors: string[] = [];
    // The API replaces the activity with the body, so the update sends the whole
    // activity as it should be afterwards; a field left out is cleared
    const updateParams: Record<string, unknown> = {
      channelId: params.channelId,
      id: params.id,
      activityName: params.activityName ?? current['activityName'],
      lotteryCondition: condition,
      amount: params.amount ?? current['amount'],
      prizeName: params.prizeName ?? current['prizeName'],
    };

    // Settings that every condition shares
    this.copyDefined(current, updateParams, [
      'hiddenWinnerAmount',
      'hiddenAttendeeNumber',
      'receiveEnabled',
      'receiveInfo',
      'thumbnail',
      'realPrice',
      'price',
      'lotteryOnlineEnabled',
    ]);

    // The three switches the console shows for every condition: Y or N when
    // given, else what the activity has. An activity made without them has
    // none, which the console shows as its defaults
    (['repeatWinEnabled', 'showWinnerCode', 'showWinners'] as const).forEach((key) => {
      if (params[key] !== undefined) {
        updateParams[key] = params[key];
      } else {
        this.copyDefined(current, updateParams, [key]);
      }
    });

    // The range is replaced as a whole: a new userLabel range must not keep
    // the custom groups of the old one, and the other way round
    if (params.lotteryRange !== undefined) {
      Object.assign(updateParams, pickRangeParams(params));
    } else {
      this.copyDefined(current, updateParams, [...RANGE_KEYS]);
    }

    // The settings of the condition the activity changes to
    const switches = condition !== currentCondition;
    const needsClaimStep = condition === 'invite' || condition === 'duration' || condition === 'comment';

    if (condition === 'question' && switches) {
      errors.push(
        '--type question is not supported by lottery update yet: it cannot set the question group, answer type, answer time and prizes the condition needs'
      );
    }
    if (params.comment !== undefined && condition !== 'comment') {
      errors.push('--comment is only valid with --type comment');
    }
    if (params.inviteNum !== undefined && condition !== 'invite') {
      errors.push('--invite-num is only valid with --type invite');
    }
    if (params.duration !== undefined && condition !== 'duration') {
      errors.push('--duration is only valid with --type duration');
    }
    if (params.activityDuration !== undefined && condition === 'none') {
      errors.push('--activity-duration is only valid with a --type other than none');
    }

    if (condition !== 'none') {
      if (needsClaimStep) {
        if (params.activityDuration !== undefined) {
          updateParams['activityDuration'] = params.activityDuration;
          updateParams['activityDurationType'] = 'minute';
        } else if (this.numberAtLeast(current['activityDuration'], 1) === undefined && switches) {
          errors.push('--activity-duration is required with a --type other than none when the activity has no activity length yet');
        } else {
          this.copyDefined(current, updateParams, ['activityDuration', 'activityDurationType']);
        }
      } else {
        this.copyDefined(current, updateParams, ['activityDuration', 'activityDurationType']);
      }

      if (condition === 'invite') {
        // Only an activity that is an invite lottery already carries a number
        // of invites to require and an invite type; another condition may
        // leave old ones behind. The command cannot give the links of an
        // external invite, so a new invite lottery invites through the poster
        if (switches) {
          updateParams['inviteType'] = 'poster';
        } else {
          this.copyDefined(current, updateParams, ['externalListLink', 'externalInviteNumLink']);
          updateParams['inviteType'] = current['inviteType'] ?? 'poster';
        }
        const inviteNum = params.inviteNum ?? (switches ? undefined : this.numberAtLeast(current['inviteNum'], 1));
        if (inviteNum === undefined) {
          errors.push('--invite-num is required with --type invite');
        } else {
          updateParams['inviteNum'] = inviteNum;
        }
      } else if (condition === 'duration') {
        // The same holds for the watch time: a comment lottery made with
        // --duration still holds that number
        const duration = params.duration ?? (switches ? undefined : this.numberAtLeast(current['duration'], 2));
        if (duration === undefined) {
          errors.push('--duration is required with --type duration');
        } else {
          updateParams['duration'] = duration;
          // The console refuses a watch time longer than the activity: nobody
          // could watch long enough to enter
          const length = this.activityLengthInMinutes(
            updateParams['activityDuration'],
            updateParams['activityDurationType']
          );
          if (length !== undefined && duration > length) {
            errors.push('--duration is longer than --activity-duration, so nobody can watch long enough to enter');
          }
        }
      } else if (condition === 'comment') {
        const comment = params.comment ?? this.nonBlankOrUndefined(current['comment']);
        if (comment === undefined && switches) {
          errors.push('--comment is required with --type comment');
        } else if (comment !== undefined) {
          updateParams['comment'] = comment;
        }
      } else {
        this.copyDefined(current, updateParams, ['prizeInfo', 'questionGroupId', 'perAnswerDuration', 'answerType']);
      }

      if (params.acceptType !== undefined) {
        // The claim settings are replaced as a whole, so a step left behind by
        // the old one (a form, a link, a QR code) is not sent with the new one
        Object.assign(updateParams, pickAcceptParams(params));
        if (params.acceptType === 'form') {
          updateParams['formInfo'] = current['formInfo'] ?? DEFAULT_ACCEPT_FORM_INFO;
        }
      } else if (current['acceptType']) {
        this.copyDefined(current, updateParams, ['acceptType', 'formInfo', 'prizeUrl', 'qrCode', 'qrCodeTips']);
      } else if (needsClaimStep) {
        // An activity that had no condition has no claim step yet: it gets the
        // form `lottery create` sends
        updateParams['acceptType'] = 'form';
        updateParams['formInfo'] = DEFAULT_ACCEPT_FORM_INFO;
      }
    }

    if (errors.length > 0) {
      throw this.optionsError(params, errors);
    }

    return updateParams;
  }

  private buildLotteryActivityCreate(params: CreateLotteryActivityParams): Record<string, unknown> {
    // The docs make a question template (questionGroupId) a must for a question
    // lottery. No public API creates one and `lottery create` has no option
    // for its ID, so the request is refused here rather than by the API
    if (params.lotteryCondition === 'question' && params.questionGroupId === undefined) {
      throw new PolyVValidationError(
        'Lottery create options validation failed: --type question needs a question template (questionGroupId); no public API creates one and lottery create has no option for its ID, so a question lottery cannot be created yet',
        'options',
        params,
        'validation_failed'
      );
    }

    const createParams: Record<string, unknown> = { ...params };

    if (params.lotteryCondition !== 'none' && params.activityDuration !== undefined) {
      createParams['activityDuration'] = params.activityDuration;
      createParams['activityDurationType'] = 'minute';
    }

    if (params.lotteryCondition === 'invite' && createParams['inviteType'] === undefined) {
      createParams['inviteType'] = 'poster';
    }

    // The docs require acceptType for every condition but none; form is the
    // step the CLI has always sent, with the name field as its form
    if (params.lotteryCondition !== 'none'
      && (createParams['acceptType'] === undefined || createParams['acceptType'] === 'form')) {
      createParams['acceptType'] = 'form';
      createParams['formInfo'] = DEFAULT_ACCEPT_FORM_INFO;
    }

    // A prize claimed through a form goes without its field list, like the
    // activity's own form: it gets the form the CLI has always sent
    if (params.prizeInfo !== undefined) {
      createParams['prizeInfo'] = params.prizeInfo.map((prize) => (
        prize.acceptType === 'form' && (prize.formInfo === undefined || prize.formInfo.length === 0)
          ? { ...prize, formInfo: DEFAULT_ACCEPT_FORM_INFO }
          : prize
      ));
    }

    return createParams;
  }

  private copyDefined(
    source: Record<string, unknown>,
    target: Record<string, unknown>,
    keys: string[]
  ): void {
    keys.forEach((key) => {
      if (source[key] !== undefined && source[key] !== null) {
        target[key] = source[key];
      }
    });
  }

  private numberOrUndefined(value: unknown): number | undefined {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : undefined;
    }
    return undefined;
  }

  /**
   * The value as a number when it is the given minimum or more, else undefined
   * @param value The value to read
   * @param minimum The smallest value that counts
   * @returns The number, or undefined
   */
  private numberAtLeast(value: unknown, minimum: number): number | undefined {
    const parsed = this.numberOrUndefined(value);
    return parsed !== undefined && parsed >= minimum ? parsed : undefined;
  }

  /**
   * The value as a string when it holds more than blanks, else undefined
   * @param value The value to read
   * @returns The string, or undefined
   */
  private nonBlankOrUndefined(value: unknown): string | undefined {
    return typeof value === 'string' && value.trim() !== '' ? value : undefined;
  }

  /**
   * An activity length in minutes, whatever unit it is stored in; undefined
   * when the length or its unit is missing or unknown
   * @param value The stored or given activity length
   * @param type Its unit: second, minute or hour
   * @returns The length in minutes, or undefined
   */
  private activityLengthInMinutes(value: unknown, type: unknown): number | undefined {
    const length = this.numberAtLeast(value, 1);
    if (length === undefined) {
      return undefined;
    }
    switch (type) {
      case 'minute':
        return length;
      case 'hour':
        return length * 60;
      case 'second':
        return length / 60;
      default:
        return undefined;
    }
  }

  /**
   * The error `lottery update` throws for options that do not go together;
   * the activity is read before they can be checked, so the service raises it
   * @param params The update parameters that were given
   * @param errors The problems found
   * @returns The error to throw
   */
  private optionsError(
    params: UpdateLotteryActivityParams,
    errors: string[]
  ): PolyVValidationError {
    return new PolyVValidationError(
      `Lottery update options validation failed: ${errors.join(', ')}`,
      'options',
      params,
      'validation_failed'
    );
  }

  private withDefaultLotteryTimeRange(
    params: ListLotteryRecordsParams
  ): ListLotteryRecordsParams {
    if (params.startTime !== undefined && params.endTime !== undefined) {
      return params;
    }

    const endTime = params.endTime ?? Date.now();
    const startTime = params.startTime ?? endTime - 7 * 24 * 60 * 60 * 1000;
    return {
      ...params,
      startTime,
      endTime,
    };
  }

  private unwrapData<T>(value: unknown): T | undefined {
    if (value && typeof value === 'object' && 'data' in value) {
      return (value as { data: T }).data;
    }
    return value as T;
  }

  private successResponse(): { code: number; status: string; data: Record<string, unknown> } {
    return {
      code: 200,
      status: 'success',
      data: {},
    };
  }

  /**
   * Wrap SDK errors with PolyVError for consistent error handling
   */
  private wrapError(error: unknown, operation: string): PolyVError {
    if (error instanceof PolyVError) {
      return error;
    }
    const message = error instanceof Error ? error.message : String(error);
    return new PolyVError(
      `${operation} failed: ${message}`,
      'LOTTERY_API_ERROR',
      1,
      { originalError: error }
    );
  }
}
