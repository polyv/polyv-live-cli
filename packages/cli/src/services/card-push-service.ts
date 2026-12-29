/**
 * @fileoverview Card-push service SDK wrapper
 * @author Development Team
 * @since 14.2.0
 */

import { PolyVClient } from 'polyv-live-api-sdk';
import { AuthConfig } from '../types/auth';
import {
  CardPushServiceConfig,
  CardPush,
  CreatedCardPush,
  CardPushCreateParams,
  CardPushUpdateParams,
  CardPushPushParams,
  CardPushCancelParams,
  CardPushDeleteParams,
  CardPushShareUpdateOptions,
} from '../types/card-push';

/**
 * SDK wrapper for card-push operations
 */
export class CardPushServiceSdk {
  private readonly client: PolyVClient;
  private readonly v4Channel: PolyVClient['v4Channel'];

  /**
   * Creates a new CardPushServiceSdk instance
   * @param authConfig Authentication configuration
   * @param config Optional service configuration (defaults to standard PolyV API settings)
   */
  constructor(authConfig: AuthConfig, config?: CardPushServiceConfig) {
    this.client = new PolyVClient({
      appId: authConfig.appId,
      appSecret: authConfig.appSecret,
      baseUrl: config?.baseUrl || 'https://api.polyv.net',
    });
    this.v4Channel = this.client.v4Channel;
  }

  /**
   * Lists all card-pushes for a channel
   * @param channelId Channel ID
   * @returns Promise that resolves with card-push list
   */
  async listCardPushes(channelId: string): Promise<CardPush[]> {
    if (!channelId || channelId.trim() === '') {
      throw new Error('Channel ID is required (频道ID是必需的)');
    }

    const result = await this.v4Channel.listCardPushes({ channelId });
    const data = this.unwrapData<{ contents?: CardPush[] } | CardPush[]>(result);
    return Array.isArray(data) ? data : (data?.contents ?? []);
  }

  /**
   * Creates a new card-push
   * @param params Create parameters
   * @returns Promise that resolves with created card-push
   */
  async createCardPush(params: CardPushCreateParams): Promise<CreatedCardPush> {
    if (!params.channelId || params.channelId.trim() === '') {
      throw new Error('Channel ID is required (频道ID是必需的)');
    }
    if (!params.imageType || params.imageType.trim() === '') {
      throw new Error('Image type is required (图片类型是必需的)');
    }
    if (!params.title || params.title.trim() === '') {
      throw new Error('Title is required (卡片标题是必需的)');
    }
    // The console's QR code card has no jump link: its form hides 跳转外链 and submits an
    // empty link with hrefType multiplatform, the only form the API takes without a link.
    // Every other card still needs one.
    const isQrCodeCard = params.cardType === 'qrCode';
    if (!isQrCodeCard && (!params.link || params.link.trim() === '')) {
      throw new Error('Link is required unless cardType is qrCode (二维码卡片以外的卡片必须带卡片链接)');
    }
    if (params.duration === undefined || params.duration === null) {
      throw new Error('Duration is required (卡片倒计时时长是必需的)');
    }
    if (!params.showCondition || params.showCondition.trim() === '') {
      throw new Error('Show condition is required (弹出方式是必需的)');
    }

    // Build request params
    const requestParams: Record<string, unknown> = {
      channelId: parseInt(params.channelId, 10),
      imageType: params.imageType,
      title: params.title,
      duration: params.duration,
      showCondition: params.showCondition,
    };

    // Add optional parameters
    if (params.cardType) requestParams.cardType = params.cardType;
    if (params.link) {
      requestParams.link = params.link;
    } else if (isQrCodeCard) {
      requestParams.hrefType = 'multiplatform';
    }
    if (params.durationPosition) requestParams.durationPosition = params.durationPosition;
    if (params.conditionValue !== undefined) requestParams.conditionValue = params.conditionValue;
    if (params.conditionUnit) requestParams.conditionUnit = params.conditionUnit;
    if (params.countdownMsg) requestParams.countdownMsg = params.countdownMsg;
    if (params.enterEnabled) requestParams.enterEnabled = params.enterEnabled;
    if (params.linkEnabled) requestParams.linkEnabled = params.linkEnabled;
    if (params.redirectType) requestParams.redirectType = params.redirectType;
    if (params.qrCodeImage) requestParams.qrCodeImage = params.qrCodeImage;
    if (params.weixinWordQrCodeId) requestParams.weixinWordQrCodeId = params.weixinWordQrCodeId;

    const result = await this.v4Channel.cardPushCreate(
      requestParams as unknown as Parameters<PolyVClient['v4Channel']['cardPushCreate']>[0]
    );
    return this.unwrapData<CreatedCardPush>(result) as CreatedCardPush;
  }

  /**
   * Updates an existing card-push
   * @param params Update parameters
   * @returns Promise that resolves with updated card-push data
   */
  async updateCardPush(params: CardPushUpdateParams): Promise<{ id: number; [key: string]: unknown }> {
    if (!params.channelId || params.channelId.trim() === '') {
      throw new Error('Channel ID is required (频道ID是必需的)');
    }
    if (!params.cardPushId || params.cardPushId.trim() === '') {
      throw new Error('Card-push ID is required (卡片推送ID是必需的)');
    }

    // Build request body - all parameters go in body
    const requestBody: Record<string, unknown> = {
      channelId: parseInt(params.channelId, 10),
      cardPushId: parseInt(params.cardPushId, 10),
    };

    if (params.cardType) requestBody.cardType = params.cardType;
    if (params.imageType) requestBody.imageType = params.imageType;
    if (params.title) requestBody.title = params.title;
    if (params.link) requestBody.link = params.link;
    if (params.duration !== undefined) requestBody.duration = params.duration;
    if (params.durationPosition) requestBody.durationPosition = params.durationPosition;
    if (params.showCondition) requestBody.showCondition = params.showCondition;
    if (params.conditionValue !== undefined) requestBody.conditionValue = params.conditionValue;
    if (params.conditionUnit) requestBody.conditionUnit = params.conditionUnit;
    if (params.countdownMsg) requestBody.countdownMsg = params.countdownMsg;
    if (params.enterEnabled) requestBody.enterEnabled = params.enterEnabled;
    if (params.linkEnabled) requestBody.linkEnabled = params.linkEnabled;
    if (params.redirectType) requestBody.redirectType = params.redirectType;
    if (params.qrCodeImage) requestBody.qrCodeImage = params.qrCodeImage;
    if (params.weixinWordQrCodeId) {
      requestBody.weixinWordQrCodeId = params.weixinWordQrCodeId;
    } else if (params.qrCodeImage) {
      // The console clears the channel code id when a custom QR image is chosen (the two
      // are its 扫码类型 choices). Left in place, the id makes the API read the code's
      // image back instead of the image just set.
      requestBody.weixinWordQrCodeId = '';
    }

    const result = await this.v4Channel.cardPushUpdate(
      requestBody as unknown as Parameters<PolyVClient['v4Channel']['cardPushUpdate']>[0]
    );
    return this.unwrapData<{ id: number; [key: string]: unknown }>(result) || { id: parseInt(params.cardPushId, 10) };
  }

  /**
   * Pushes a card to viewers
   * @param params Push parameters
   * @returns Promise that resolves when push is complete
   */
  async pushCard(params: CardPushPushParams): Promise<void> {
    if (!params.channelId || params.channelId.trim() === '') {
      throw new Error('Channel ID is required (频道ID是必需的)');
    }
    if (!params.cardPushId || params.cardPushId.trim() === '') {
      throw new Error('Card-push ID is required (卡片推送ID是必需的)');
    }

    await this.v4Channel.cardPushPush({
      channelId: parseInt(params.channelId, 10),
      cardPushId: parseInt(params.cardPushId, 10),
    });
  }

  /**
   * Cancels a pushing card
   * @param params Cancel parameters
   * @returns Promise that resolves when cancel is complete
   */
  async cancelPush(params: CardPushCancelParams): Promise<void> {
    if (!params.channelId || params.channelId.trim() === '') {
      throw new Error('Channel ID is required (频道ID是必需的)');
    }
    if (!params.cardPushId || params.cardPushId.trim() === '') {
      throw new Error('Card-push ID is required (卡片推送ID是必需的)');
    }

    await this.v4Channel.cardPushCancelPush({
      channelId: parseInt(params.channelId, 10),
      cardPushId: parseInt(params.cardPushId, 10),
    });
  }

  /**
   * Deletes a card-push
   * @param params Delete parameters
   * @returns Promise that resolves when delete is complete
   */
  async deleteCardPush(params: CardPushDeleteParams): Promise<void> {
    if (!params.channelId || params.channelId.trim() === '') {
      throw new Error('Channel ID is required (频道ID是必需的)');
    }
    if (!params.cardPushId || params.cardPushId.trim() === '') {
      throw new Error('Card-push ID is required (卡片推送ID是必需的)');
    }

    await this.v4Channel.cardPushDelete({
      channelId: parseInt(params.channelId, 10),
      cardPushId: parseInt(params.cardPushId, 10),
    });
  }

  async getShare(channelId: string): Promise<Record<string, unknown>> {
    if (!channelId || channelId.trim() === '') {
      throw new Error('Channel ID is required (频道ID是必需的)');
    }

    const result = await this.v4Channel.shareGet({ channelId });
    return this.unwrapData<Record<string, unknown>>(result) || {};
  }

  async updateShare(params: CardPushShareUpdateOptions): Promise<Record<string, unknown>> {
    if (!params.channelId || params.channelId.trim() === '') {
      throw new Error('Channel ID is required (频道ID是必需的)');
    }
    if (params.shareBtnEnable !== 'Y' && params.shareBtnEnable !== 'N') {
      throw new Error('shareBtnEnable must be Y or N');
    }
    if (!params.titleType || params.titleType.trim() === '') {
      throw new Error('titleType is required');
    }

    const { weixinShareCoverImg, ...share } = params;

    // An empty weixinShareCoverImg clears the icon, so it is added after compactParams,
    // which drops empty values.
    const requestParams = {
      ...this.compactParams({
        channelId: share.channelId,
        shareBtnEnable: share.shareBtnEnable,
        titleType: share.titleType,
        weixinShareTitle: share.weixinShareTitle,
        weixinShareDesc: share.weixinShareDesc,
        weixinShareCustomUrl: share.weixinShareCustomUrl,
        webShareCustomUrl: share.webShareCustomUrl,
        weixinShareCustomUrlWithParamEnabled: share.weixinShareCustomUrlWithParamEnabled,
        webShareCustomUrlWithParamEnabled: share.webShareCustomUrlWithParamEnabled,
      }),
      ...(weixinShareCoverImg === undefined ? {} : { weixinShareCoverImg }),
    };

    const result = await this.v4Channel.shareUpdate(
      requestParams as Parameters<PolyVClient['v4Channel']['shareUpdate']>[0]
    );
    return this.unwrapData<Record<string, unknown>>(result) || { success: true };
  }

  private unwrapData<T>(value: unknown): T | undefined {
    if (value && typeof value === 'object' && 'data' in value) {
      return (value as { data: T }).data;
    }
    return value as T;
  }

  private compactParams<T extends Record<string, unknown>>(params: T): Partial<T> {
    return Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
    ) as Partial<T>;
  }
}
