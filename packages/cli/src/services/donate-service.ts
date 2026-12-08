/**
 * @fileoverview SDK wrapper for donate operations
 * @author Development Team
 * @since 11.6.0
 */

import { PolyVClient } from 'polyv-live-api-sdk';
import { AuthConfig } from '../types/auth';
import { PolyVError, PolyVValidationError } from '../utils/errors';
import {
  DonateServiceConfig,
  GetDonateConfigParams,
  UpdateDonateConfigParams,
  ListRewardGiftParams,
  ListRewardLikeParams,
  DonateGiftInput,
  DonateRecordApiResponse,
  DonateUpdateApiResponse,
} from '../types/donate';

const DEFAULT_DONATE_GIFT_IMAGE = '//s1.videocc.net/default-img/donate/666.png';

type GiftDonate = NonNullable<UpdateDonateConfigParams['giftDonate']>;
type GiftPayItem = NonNullable<GiftDonate['cashPays']>[number];

/**
 * SDK wrapper for donate operations
 * Encapsulates V4ChannelService donate methods and reward gift API
 */
export class DonateServiceSdk {
  private readonly client: PolyVClient;
  private readonly v4Channel: PolyVClient['v4Channel'];

  /**
   * Creates a new DonateServiceSdk instance
   * @param authConfig Authentication configuration
   * @param _serviceConfig Service configuration (currently unused but required for consistency)
   */
  constructor(authConfig: AuthConfig, _serviceConfig?: DonateServiceConfig) {
    this.client = new PolyVClient(authConfig);
    this.v4Channel = this.client.v4Channel;
  }

  /**
   * Get donate configuration using V4 API
   * @param params Get donate config parameters
   * @returns API response with donate configuration
   */
  async getDonateConfig(params: GetDonateConfigParams): Promise<any> {
    try {
      const result = await this.v4Channel.getDonate(params);
      return result;
    } catch (error) {
      throw this.wrapError(error, 'getDonateConfig');
    }
  }

  /**
   * Update donate configuration using V4 API
   * @param params Update donate config parameters
   * @returns API response
   */
  async updateDonateConfig(params: UpdateDonateConfigParams): Promise<DonateUpdateApiResponse> {
    try {
      // The API needs the switch on every call. It is not defaulted to Y any more: that turned
      // gift donate on in a call that only meant to change the gifts.
      if (params.donateGiftEnabled === undefined) {
        throw new PolyVValidationError(
          'donateGiftEnabled is required: Y turns gift donate on, N keeps it off',
          'donateGiftEnabled',
          params.donateGiftEnabled,
          'required'
        );
      }
      const donateGiftEnabled = params.donateGiftEnabled;
      const giftDonate = this.normalizeGiftDonateConfig(
        params.giftDonate ?? this.buildGiftDonateConfig(params)
      );

      await this.v4Channel.updateDonateGift({
        channelId: params.channelId,
        donateGiftEnabled,
        ...(giftDonate ? { giftDonate } : {}),
      });
      return {
        code: 200,
        status: 'success',
        data: {},
      };
    } catch (error) {
      throw this.wrapError(error, 'updateDonateConfig');
    }
  }

  /**
   * List reward gift records using V4 API
   * @param params List reward gift parameters
   * @returns API response with reward gift records
   */
  async listRewardGift(params: ListRewardGiftParams): Promise<DonateRecordApiResponse> {
    try {
      const response = await this.v4Channel.listRewardGifts({
        channelId: params.channelId,
        start: params.start,
        end: params.end,
        pageNumber: params.pageNumber ?? 1,
        pageSize: params.pageSize ?? 10,
      });
      return response as unknown as DonateRecordApiResponse;
    } catch (error) {
      throw this.wrapError(error, 'listRewardGift');
    }
  }

  /**
   * List like reward records using V4 API
   * @param params List reward like parameters
   * @returns API response with reward like records
   */
  async listRewardLikes(params: ListRewardLikeParams): Promise<any> {
    try {
      const response = await this.v4Channel.listRewardLikes({
        channelId: params.channelId,
        pageNumber: params.pageNumber ?? 1,
        pageSize: params.pageSize ?? 10,
        ...(params.start !== undefined ? { start: params.start } : {}),
        ...(params.end !== undefined ? { end: params.end } : {}),
      });
      return response;
    } catch (error) {
      throw this.wrapError(error, 'listRewardLikes');
    }
  }

  /**
   * Builds the gift settings for a call that changes them. The API replaces the whole giftDonate
   * object: a list or the point unit the call does not give comes back empty, and the pay way in
   * use needs at least one gift. The settings are not read first on purpose: for a minute or two
   * after a write the read answer can still be an older version, and merging with it would write
   * that older version back. So the call sends what its options say, nothing else.
   * @param params The update parameters
   * @returns The gift settings to send, or undefined when the call changes none of them
   */
  private buildGiftDonateConfig(params: UpdateDonateConfigParams): GiftDonate | undefined {
    const changesGift =
      params.donateAmounts !== undefined ||
      params.donateGifts !== undefined ||
      params.donatePayWay !== undefined ||
      params.donatePointUnit !== undefined ||
      params.donatePointAmounts !== undefined ||
      params.donatePointGifts !== undefined;
    if (!changesGift) {
      return undefined;
    }

    const payWay = params.donatePayWay ?? 'CASH';
    const cashPays =
      params.donateGifts !== undefined
        ? this.buildGiftItems(params.donateGifts)
        : params.donateAmounts?.length
          ? this.buildPayItems(params.donateAmounts, params.donateEnabled ?? 'Y')
          : [];
    const pointPays =
      params.donatePointGifts !== undefined
        ? this.buildGiftItems(params.donatePointGifts)
        : params.donatePointAmounts?.length
          ? this.buildPayItems(params.donatePointAmounts, 'Y')
          : [];
    const pointUnit = params.donatePointUnit;

    const point = payWay === 'POINT';
    if ((point ? pointPays : cashPays).length === 0) {
      const kind = point ? 'point' : 'cash';
      const options = point ? '--point-amounts or --point-gifts' : '--amounts or --gifts';
      throw new PolyVValidationError(
        `--pay-way ${payWay} needs at least one ${kind} gift: a call that gives a gift option replaces the whole gift settings, so pass ${options} with the ${kind} gifts to keep (--pay-way ${payWay} 时${point ? '积分' : '现金'}礼物至少 1 个：带礼物选项的调用会整份替换礼物设置，要保留的${point ? '积分' : '现金'}礼物用 ${options} 一起带上)`,
        'giftDonate',
        payWay,
        'validation_failed'
      );
    }

    return this.normalizeGiftDonateConfig({
      payWay,
      ...(pointUnit !== undefined ? { pointUnit } : {}),
      cashPays,
      pointPays,
    });
  }

  private buildPayItems(
    amounts: number[],
    enabled: NonNullable<UpdateDonateConfigParams['donateEnabled']>
  ): GiftPayItem[] {
    return amounts.map((amount) => ({
      name: String(amount),
      enabled,
      imgType: 'STATIC',
      img: DEFAULT_DONATE_GIFT_IMAGE,
      price: amount,
    }));
  }

  /**
   * Builds the gifts of --gifts or --point-gifts as the console's gift form sends them: the
   * fields the call left out get the form's defaults (the gift is on, it is static), and the
   * fields the other gift type needs are left empty. The API numbers the gifts itself, in the
   * order of the array.
   */
  private buildGiftItems(gifts: DonateGiftInput[]): GiftPayItem[] {
    return gifts.map((gift) => {
      const dynamic =
        typeof gift.imgType === 'string' && gift.imgType.trim().toUpperCase() === 'DYNAMIC';
      return {
        name: String(gift.name).trim(),
        img: dynamic ? '' : String(gift.img).trim(),
        price: typeof gift.price === 'number' ? gift.price : Number(gift.price),
        enabled: String(gift.enabled ?? 'Y').trim().toUpperCase() === 'N' ? 'N' : 'Y',
        dynamicFile: dynamic ? String(gift.dynamicFile).trim() : '',
        dynamicImg: dynamic ? String(gift.dynamicImg).trim() : '',
        imgType: dynamic ? 'DYNAMIC' : 'STATIC',
      };
    });
  }

  private normalizeGiftDonateConfig(
    giftDonate?: UpdateDonateConfigParams['giftDonate']
  ): UpdateDonateConfigParams['giftDonate'] | undefined {
    if (!giftDonate) {
      return undefined;
    }

    type DonatePayItem = NonNullable<NonNullable<UpdateDonateConfigParams['giftDonate']>['cashPays']>[number];
    const normalizePayItem = (item: DonatePayItem): DonatePayItem => {
      if (item.img || item.imgType === 'DYNAMIC') {
        return item;
      }

      return {
        ...item,
        imgType: item.imgType ?? 'STATIC',
        img: DEFAULT_DONATE_GIFT_IMAGE,
      };
    };

    const normalized: UpdateDonateConfigParams['giftDonate'] = {
      ...giftDonate,
    };

    if (giftDonate.cashPays) {
      normalized.cashPays = giftDonate.cashPays.map(normalizePayItem);
    }
    if (giftDonate.pointPays) {
      normalized.pointPays = giftDonate.pointPays.map(normalizePayItem);
    }

    return normalized;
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
      'DONATE_API_ERROR',
      1,
      { originalError: error }
    );
  }
}
