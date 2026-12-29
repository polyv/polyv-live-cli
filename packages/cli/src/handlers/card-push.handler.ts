/**
 * @fileoverview Card-push command handler for CLI operations
 * @author Development Team
 * @since 14.2.0
 */

import { BaseHandler, OutputFormat } from './base.handler';
import { AuthConfig } from '../types/auth';
import { PolyVValidationError } from '../utils/errors';
import { CardPushServiceSdk } from '../services/card-push-service';
import {
  CardPushListOptions,
  CardPushCreateOptions,
  CardPushUpdateOptions,
  CardPushPushOptions,
  CardPushCancelOptions,
  CardPushDeleteOptions,
  CardPushShareGetOptions,
  CardPushShareUpdateOptions,
  CardPushServiceConfig,
  CardPush,
  CardPushPage,
  CreatedCardPush,
  CARD_PUSH_DEFAULT_PAGE_SIZE,
  CARD_PUSH_MAX_PAGE_SIZE
} from '../types/card-push';
import { confirmWrite } from '../utils/api-command';

export type {
  CardPushListOptions,
  CardPushCreateOptions,
  CardPushUpdateOptions,
  CardPushPushOptions,
  CardPushCancelOptions,
  CardPushDeleteOptions,
  CardPushShareGetOptions,
  CardPushShareUpdateOptions,
};

/**
 * Handler for card-push-related CLI commands
 */
export class CardPushHandler extends BaseHandler {
  private readonly cardPushService: CardPushServiceSdk;

  /**
   * Creates a new CardPushHandler instance
   * @param authConfig Authentication configuration
   * @param serviceConfig Service configuration
   */
  constructor(authConfig: AuthConfig, serviceConfig: CardPushServiceConfig) {
    super();
    this.cardPushService = new CardPushServiceSdk(authConfig, serviceConfig);
  }

  /**
   * Lists the card-pushes of a channel, newest first as the console does, or one page of them
   * @param options List options from CLI
   * @returns Promise that resolves when list is displayed
   */
  async listCardPushes(options: CardPushListOptions): Promise<void> {
    const format: OutputFormat = options.output || 'table';

    // Validate options
    this.validateListOptions(options);
    const paged = options.page !== undefined || options.pageSize !== undefined;
    if (paged) this.validatePageOptions(options);

    // Call service to get card-pushes
    let cardPushes: any[];
    try {
      cardPushes = await this.cardPushService.listCardPushes(options.channelId);
    } catch (error) {
      // The card-push list endpoint enforces a strict channel-ownership check
      // (backend error 30005 "存在非法频道ID"). For channels that are readable via
      // `channel get` but rejected here, surface an actionable message instead of
      // the bare backend string, which otherwise reads like a malformed ID.
      const msg = error instanceof Error ? error.message : String(error);
      if (/存在非法频道ID|illegal channelId/i.test(msg)) {
        throw new Error(
          `频道 ${options.channelId} 在卡片推送接口中被判定为不可访问（后端：${msg}）。\n` +
            `可能原因：该频道/账号不在卡片推送的归属校验范围内（与 \`channel get\` 的可见范围不同）。\n` +
            `建议：确认当前账号（appId/userId）拥有该频道的卡片推送权限，或换用支持该频道的账号。`
        );
      }
      throw error;
    }

    // The console lists the newest card first. It stable-sorts the API's list, which
    // comes by ascending id, on descending createdTime, so cards created in the same
    // second keep the lower id first.
    const sorted: CardPush[] = [...cardPushes].sort((a, b) => {
      const byTime = Number(b.createdTime ?? 0) - Number(a.createdTime ?? 0);
      return byTime !== 0 ? byTime : Number(a.id) - Number(b.id);
    });

    // Display results
    if (paged) {
      const page = this.slicePage(sorted, options);
      if (format === 'json') {
        this.displayData(page, 'json');
      } else {
        this.displayCardPushesTable(page.contents, 'No card-pushes on this page (这一页没有卡片)');
        console.log(
          `\nPage ${page.pageNumber}/${page.totalPages} | Total: ${page.totalItems} cards (第 ${page.pageNumber}/${page.totalPages} 页 | 共 ${page.totalItems} 张)`
        );
      }
      return;
    }
    if (format === 'json') {
      this.displayData(sorted, 'json');
    } else {
      this.displayCardPushesTable(sorted);
    }
  }

  /**
   * Creates a new card-push
   * @param options Create options from CLI
   * @returns Promise that resolves when creation is displayed
   */
  async createCardPush(options: CardPushCreateOptions): Promise<void> {
    const format: OutputFormat = options.output || 'table';

    // Validate options
    this.validateCreateOptions(options);

    // Call service to create card-push
    const createdCardPush = await this.cardPushService.createCardPush({
      channelId: options.channelId,
      cardType: options.cardType,
      imageType: options.imageType,
      title: options.title,
      link: options.link,
      duration: options.duration,
      durationPosition: options.durationPosition,
      showCondition: options.showCondition,
      conditionValue: options.conditionValue,
      conditionUnit: options.conditionUnit,
      countdownMsg: options.countdownMsg,
      enterEnabled: options.enterEnabled,
      linkEnabled: options.linkEnabled,
      redirectType: options.redirectType,
      qrCodeImage: options.qrCodeImage?.trim(),
      weixinWordQrCodeId: options.weixinWordQrCodeId?.trim(),
    });

    // Display results
    if (format === 'json') {
      this.displayData(createdCardPush, 'json');
    } else {
      this.displayCreatedCardPushTable(createdCardPush);
    }
  }

  /**
   * Updates an existing card-push
   * @param options Update options from CLI
   * @returns Promise that resolves when update is complete
   */
  async updateCardPush(options: CardPushUpdateOptions): Promise<void> {
    const format: OutputFormat = options.output || 'table';

    // Validate options
    this.validateUpdateOptions(options);

    // Call service to update card-push
    await this.cardPushService.updateCardPush({
      channelId: options.channelId,
      cardPushId: options.cardPushId,
      cardType: options.cardType,
      imageType: options.imageType,
      title: options.title,
      link: options.link,
      duration: options.duration,
      durationPosition: options.durationPosition,
      showCondition: options.showCondition,
      conditionValue: options.conditionValue,
      conditionUnit: options.conditionUnit,
      countdownMsg: options.countdownMsg,
      enterEnabled: options.enterEnabled,
      linkEnabled: options.linkEnabled,
      redirectType: options.redirectType,
      qrCodeImage: options.qrCodeImage?.trim(),
      weixinWordQrCodeId: options.weixinWordQrCodeId?.trim(),
    });

    // Display success message
    const successMsg = 'Card-push updated successfully (卡片推送更新成功)';
    if (format === 'json') {
      this.displayData({ success: true, message: successMsg }, 'json');
    } else {
      console.log(successMsg);
    }
  }

  /**
   * Pushes a card to viewers
   * @param options Push options from CLI
   * @returns Promise that resolves when push is complete
   */
  async pushCard(options: CardPushPushOptions): Promise<void> {
    const format: OutputFormat = options.output || 'table';

    // Validate options
    this.validatePushOptions(options);

    // Call service to push card
    await this.cardPushService.pushCard({
      channelId: options.channelId,
      cardPushId: options.cardPushId,
    });

    // Display success message
    const successMsg = 'Card pushed successfully (卡片推送成功)';
    if (format === 'json') {
      this.displayData({ success: true, message: successMsg }, 'json');
    } else {
      console.log(successMsg);
    }
  }

  /**
   * Cancels a pushing card
   * @param options Cancel options from CLI
   * @returns Promise that resolves when cancel is complete
   */
  async cancelPush(options: CardPushCancelOptions): Promise<void> {
    const format: OutputFormat = options.output || 'table';

    // Validate options
    this.validateCancelOptions(options);

    // Call service to cancel push
    await this.cardPushService.cancelPush({
      channelId: options.channelId,
      cardPushId: options.cardPushId,
    });

    // Display success message
    const successMsg = 'Card push cancelled successfully (卡片推送已取消)';
    if (format === 'json') {
      this.displayData({ success: true, message: successMsg }, 'json');
    } else {
      console.log(successMsg);
    }
  }

  /**
   * Deletes a card-push
   * @param options Delete options from CLI
   * @returns Promise that resolves when delete is complete
   */
  async deleteCardPush(options: CardPushDeleteOptions): Promise<void> {
    const format: OutputFormat = options.output || 'table';

    // Validate options
    this.validateDeleteOptions(options);

    // Call service to delete card-push
    await this.cardPushService.deleteCardPush({
      channelId: options.channelId,
      cardPushId: options.cardPushId,
    });

    // Display success message
    const successMsg = 'Card-push deleted successfully (卡片推送已删除)';
    if (format === 'json') {
      this.displayData({ success: true, message: successMsg }, 'json');
    } else {
      console.log(successMsg);
    }
  }

  async getShare(options: CardPushShareGetOptions): Promise<void> {
    const format: OutputFormat = options.output || 'table';
    this.validateListOptions(options);

    const result = await this.cardPushService.getShare(options.channelId);
    this.displayData(result, format);
  }

  async updateShare(options: CardPushShareUpdateOptions): Promise<void> {
    const format: OutputFormat = options.output || 'table';
    this.validateShareUpdateOptions(options);

    await confirmWrite(options.force, `Update share settings for channel ${options.channelId}?`);
    const result = await this.cardPushService.updateShare(options);

    if (format === 'json') {
      this.displayData({ success: true, data: result }, 'json');
    } else {
      this.displaySuccess('Share settings updated successfully', result, 'table');
    }
  }

  // ========================================
  // Private validation methods
  // ========================================

  private validateListOptions(options: CardPushListOptions): void {
    if (!options.channelId || options.channelId.trim() === '') {
      throw new PolyVValidationError(
        'channelId is required (频道ID是必需的)',
        'channelId',
        options.channelId,
        'required'
      );
    }

    if (options.output && options.output !== 'table' && options.output !== 'json') {
      throw new PolyVValidationError(
        'output format must be table or json (输出格式必须是 table 或 json)',
        'output',
        options.output,
        'invalid_format'
      );
    }
  }

  private validatePageOptions(options: CardPushListOptions): void {
    if (options.page !== undefined && (!Number.isInteger(options.page) || options.page < 1)) {
      throw new PolyVValidationError(
        'page must be an integer of at least 1 (页码必须是 1 或更大的整数)',
        'page',
        options.page,
        'invalid_value'
      );
    }
    if (
      options.pageSize !== undefined &&
      (!Number.isInteger(options.pageSize) || options.pageSize < 1 || options.pageSize > CARD_PUSH_MAX_PAGE_SIZE)
    ) {
      throw new PolyVValidationError(
        `pageSize must be an integer from 1 to ${CARD_PUSH_MAX_PAGE_SIZE} (每页条数必须是 1 到 ${CARD_PUSH_MAX_PAGE_SIZE} 的整数)`,
        'pageSize',
        options.pageSize,
        'invalid_value'
      );
    }
  }

  /**
   * Cuts one page out of the sorted cards
   * @param sorted Cards in the console's order
   * @param options List options carrying the page and the page size
   * @returns The page with its place in the whole list
   */
  private slicePage(sorted: CardPush[], options: CardPushListOptions): CardPushPage {
    const pageNumber = options.page ?? 1;
    const pageSize = options.pageSize ?? CARD_PUSH_DEFAULT_PAGE_SIZE;
    const totalItems = sorted.length;
    return {
      pageNumber,
      pageSize,
      totalPages: Math.ceil(totalItems / pageSize),
      totalItems,
      contents: sorted.slice((pageNumber - 1) * pageSize, pageNumber * pageSize),
    };
  }

  private validateCreateOptions(options: CardPushCreateOptions): void {
    if (!options.channelId || options.channelId.trim() === '') {
      throw new PolyVValidationError(
        'channelId is required (频道ID是必需的)',
        'channelId',
        options.channelId,
        'required'
      );
    }

    if (!options.imageType) {
      throw new PolyVValidationError(
        'imageType is required (卡片样式类型是必需的)',
        'imageType',
        options.imageType,
        'required'
      );
    }

    const validImageTypes = ['giftbox', 'redpack', 'custom', 'weixinWork'];
    if (!validImageTypes.includes(options.imageType)) {
      throw new PolyVValidationError(
        `imageType must be one of: ${validImageTypes.join(', ')} (卡片样式类型必须是: ${validImageTypes.join(', ')})`,
        'imageType',
        options.imageType,
        'invalid_value'
      );
    }

    if (!options.title || options.title.trim() === '') {
      throw new PolyVValidationError(
        'title is required (卡片标题是必需的)',
        'title',
        options.title,
        'required'
      );
    }

    if (options.title.length > 16) {
      throw new PolyVValidationError(
        'title cannot exceed 16 characters (卡片标题不能超过16个字符)',
        'title',
        options.title,
        'invalid_length'
      );
    }

    // The console's QR code card has no 跳转外链 field. Every other card still needs the
    // link, so a call without one is refused before the request instead of by the API.
    if (options.cardType !== 'qrCode' && (!options.link || options.link.trim() === '')) {
      throw new PolyVValidationError(
        '--link is required unless --cardType is qrCode (二维码卡片以外的卡片必须带 --link)',
        'link',
        options.link,
        'required'
      );
    }

    if (options.link && !options.link.startsWith('http://') && !options.link.startsWith('https://')) {
      throw new PolyVValidationError(
        'link must start with http:// or https:// (卡片链接必须以 http:// 或 https:// 开头)',
        'link',
        options.link,
        'invalid_format'
      );
    }

    this.validateQrCodeFields(options, 'create');

    if (options.duration === undefined || options.duration === null) {
      throw new PolyVValidationError(
        'duration is required (卡片倒计时时长是必需的)',
        'duration',
        options.duration,
        'required'
      );
    }

    const validDurations = [0, 5, 10, 20, 30];
    if (!validDurations.includes(options.duration)) {
      throw new PolyVValidationError(
        `duration must be one of: ${validDurations.join(', ')} (卡片倒计时时长必须是: ${validDurations.join(', ')})`,
        'duration',
        options.duration,
        'invalid_value'
      );
    }

    if (!options.showCondition) {
      throw new PolyVValidationError(
        'showCondition is required (弹出方式是必需的)',
        'showCondition',
        options.showCondition,
        'required'
      );
    }

    const validShowConditions = ['PUSH', 'WATCH'];
    if (!validShowConditions.includes(options.showCondition)) {
      throw new PolyVValidationError(
        `showCondition must be one of: ${validShowConditions.join(', ')} (弹出方式必须是: ${validShowConditions.join(', ')})`,
        'showCondition',
        options.showCondition,
        'invalid_value'
      );
    }

    if (options.showCondition === 'WATCH') {
      if (!options.conditionUnit) {
        throw new PolyVValidationError(
          'conditionUnit is required when showCondition is WATCH (弹出方式为WATCH时观看时长单位是必需的)',
          'conditionUnit',
          options.conditionUnit,
          'required'
        );
      }

      const validConditionUnits = ['SECONDS', 'MINUTES'];
      if (!validConditionUnits.includes(options.conditionUnit)) {
        throw new PolyVValidationError(
          `conditionUnit must be one of: ${validConditionUnits.join(', ')} (观看时长单位必须是: ${validConditionUnits.join(', ')})`,
          'conditionUnit',
          options.conditionUnit,
          'invalid_value'
        );
      }
    }

    if (options.countdownMsg && options.countdownMsg.length > 8) {
      throw new PolyVValidationError(
        'countdownMsg cannot exceed 8 characters (倒计时文案不能超过8个字符)',
        'countdownMsg',
        options.countdownMsg,
        'invalid_length'
      );
    }
  }

  /**
   * Refuses an empty QR code image or WeCom channel code id, and an image that is not an
   * address, before the request. Both would otherwise be dropped from the request or stored
   * as given while the command reports success.
   * @param options The create or update options that carry the two fields
   * @param command Whether an omitted field keeps the card's stored value (update)
   */
  private validateQrCodeFields(
    options: Pick<CardPushCreateOptions, 'qrCodeImage' | 'weixinWordQrCodeId'>,
    command: 'create' | 'update'
  ): void {
    const labels = { qrCodeImage: '二维码图片', weixinWordQrCodeId: '企微渠道活码ID' } as const;
    for (const field of ['qrCodeImage', 'weixinWordQrCodeId'] as const) {
      const value = options[field];
      if (value !== undefined && value.trim() === '') {
        const keep = command === 'update'
          ? '; leave it out to keep the current one'
          : '; leave it out when it is not set';
        const keepCn = command === 'update' ? '不改这一项时不要带' : '不设这一项时不要带';
        throw new PolyVValidationError(
          `--${field} cannot be empty${keep} (${labels[field]}不能为空，${keepCn} --${field})`,
          field,
          value,
          'invalid_value'
        );
      }
    }
    const image = options.qrCodeImage;
    if (image !== undefined && !/^(?:https?:)?\/\//.test(image.trim())) {
      throw new PolyVValidationError(
        '--qrCodeImage must be an image address starting with http://, https:// or //; upload a local image with web image-upload first (二维码图片必须是图片地址，本地图先用 web image-upload 上传)',
        'qrCodeImage',
        image,
        'invalid_format'
      );
    }
  }

  private validateUpdateOptions(options: CardPushUpdateOptions): void {
    if (!options.channelId || options.channelId.trim() === '') {
      throw new PolyVValidationError(
        'channelId is required (频道ID是必需的)',
        'channelId',
        options.channelId,
        'required'
      );
    }

    if (!options.cardPushId || options.cardPushId.trim() === '') {
      throw new PolyVValidationError(
        'cardPushId is required (卡片推送ID是必需的)',
        'cardPushId',
        options.cardPushId,
        'required'
      );
    }

    // The console requires a title (请输入卡片标题). An empty one is dropped from the
    // request below, so without this check the API would answer success and change nothing.
    if (options.title !== undefined && options.title.trim() === '') {
      throw new PolyVValidationError(
        'title cannot be empty; leave --title out to keep the current title (卡片标题不能为空，不改标题时不要带 --title)',
        'title',
        options.title,
        'invalid_value'
      );
    }

    if (options.title && options.title.length > 16) {
      throw new PolyVValidationError(
        'title cannot exceed 16 characters (卡片标题不能超过16个字符)',
        'title',
        options.title,
        'invalid_length'
      );
    }

    if (options.link && !options.link.startsWith('http://') && !options.link.startsWith('https://')) {
      throw new PolyVValidationError(
        'link must start with http:// or https:// (卡片链接必须以 http:// 或 https:// 开头)',
        'link',
        options.link,
        'invalid_format'
      );
    }

    if (options.duration !== undefined) {
      const validDurations = [0, 5, 10, 20, 30];
      if (!validDurations.includes(options.duration)) {
        throw new PolyVValidationError(
          `duration must be one of: ${validDurations.join(', ')} (卡片倒计时时长必须是: ${validDurations.join(', ')})`,
          'duration',
          options.duration,
          'invalid_value'
        );
      }
    }

    if (options.showCondition) {
      const validShowConditions = ['PUSH', 'WATCH'];
      if (!validShowConditions.includes(options.showCondition)) {
        throw new PolyVValidationError(
          `showCondition must be one of: ${validShowConditions.join(', ')} (弹出方式必须是: ${validShowConditions.join(', ')})`,
          'showCondition',
          options.showCondition,
          'invalid_value'
        );
      }
    }

    if (options.showCondition === 'WATCH' && options.conditionUnit) {
      const validConditionUnits = ['SECONDS', 'MINUTES'];
      if (!validConditionUnits.includes(options.conditionUnit)) {
        throw new PolyVValidationError(
          `conditionUnit must be one of: ${validConditionUnits.join(', ')} (观看时长单位必须是: ${validConditionUnits.join(', ')})`,
          'conditionUnit',
          options.conditionUnit,
          'invalid_value'
        );
      }
    }

    if (options.countdownMsg && options.countdownMsg.length > 8) {
      throw new PolyVValidationError(
        'countdownMsg cannot exceed 8 characters (倒计时文案不能超过8个字符)',
        'countdownMsg',
        options.countdownMsg,
        'invalid_length'
      );
    }

    this.validateQrCodeFields(options, 'update');
  }

  private validatePushOptions(options: CardPushPushOptions): void {
    if (!options.channelId || options.channelId.trim() === '') {
      throw new PolyVValidationError(
        'channelId is required (频道ID是必需的)',
        'channelId',
        options.channelId,
        'required'
      );
    }

    if (!options.cardPushId || options.cardPushId.trim() === '') {
      throw new PolyVValidationError(
        'cardPushId is required (卡片推送ID是必需的)',
        'cardPushId',
        options.cardPushId,
        'required'
      );
    }
  }

  private validateCancelOptions(options: CardPushCancelOptions): void {
    if (!options.channelId || options.channelId.trim() === '') {
      throw new PolyVValidationError(
        'channelId is required (频道ID是必需的)',
        'channelId',
        options.channelId,
        'required'
      );
    }

    if (!options.cardPushId || options.cardPushId.trim() === '') {
      throw new PolyVValidationError(
        'cardPushId is required (卡片推送ID是必需的)',
        'cardPushId',
        options.cardPushId,
        'required'
      );
    }
  }

  private validateDeleteOptions(options: CardPushDeleteOptions): void {
    if (!options.channelId || options.channelId.trim() === '') {
      throw new PolyVValidationError(
        'channelId is required (频道ID是必需的)',
        'channelId',
        options.channelId,
        'required'
      );
    }

    if (!options.cardPushId || options.cardPushId.trim() === '') {
      throw new PolyVValidationError(
        'cardPushId is required (卡片推送ID是必需的)',
        'cardPushId',
        options.cardPushId,
        'required'
      );
    }
  }

  private validateShareUpdateOptions(options: CardPushShareUpdateOptions): void {
    this.validateListOptions(options);

    if (options.shareBtnEnable !== 'Y' && options.shareBtnEnable !== 'N') {
      throw new PolyVValidationError(
        'shareBtnEnable must be Y or N',
        'shareBtnEnable',
        options.shareBtnEnable,
        'invalid_value'
      );
    }

    if (!options.titleType || options.titleType.trim() === '') {
      throw new PolyVValidationError(
        'titleType is required',
        'titleType',
        options.titleType,
        'required'
      );
    }

    for (const field of ['weixinShareCustomUrlWithParamEnabled', 'webShareCustomUrlWithParamEnabled'] as const) {
      const value = options[field];
      if (value !== undefined && value !== 'Y' && value !== 'N') {
        throw new PolyVValidationError(
          `${field} must be Y or N`,
          field,
          value,
          'invalid_value'
        );
      }
    }

    // An empty weixinShareCoverImg clears the icon, so only its length is checked here.
    if (options.weixinShareCoverImg !== undefined && options.weixinShareCoverImg.length > 256) {
      throw new PolyVValidationError(
        'weixinShareCoverImg cannot exceed 256 characters',
        'weixinShareCoverImg',
        options.weixinShareCoverImg,
        'invalid_length'
      );
    }
  }

  // ========================================
  // Private display methods
  // ========================================

  private displayCardPushesTable(
    cardPushes: CardPush[],
    emptyMessage = 'No card-pushes found (未找到卡片推送)'
  ): void {
    if (cardPushes.length === 0) {
      console.log(emptyMessage);
      return;
    }

    const tableData = cardPushes.map((cardPush) => {
      return {
        '卡片推送ID': cardPush.id,
        '卡片标题': cardPush.title,
        '卡片样式': cardPush.imageType,
        '推送状态': this.getPushStatusText(cardPush.pushStatus),
        '弹出方式': cardPush.showCondition,
        '创建时间': this.formatTimestamp(cardPush.createdTime),
      };
    });

    this.displayAsTable(tableData);
  }

  private displayCreatedCardPushTable(cardPush: CreatedCardPush): void {
    const tableData = [
      {
        '卡片推送ID': cardPush.id,
        '卡片标题': cardPush.title,
        '卡片样式': cardPush.imageType,
        '弹出方式': cardPush.showCondition,
        '创建时间': this.formatTimestamp(cardPush.createdTime),
      },
    ];

    this.displayAsTable(tableData);
  }

  private getPushStatusText(status: 'Y' | 'N' | 'L'): string {
    const statusMap: Record<'Y' | 'N' | 'L', string> = {
      Y: '推送中',
      N: '未推送',
      L: '上次推送',
    };
    return statusMap[status];
  }

  private formatTimestamp(timestamp: number): string {
    const date = new Date(timestamp);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  }
}
