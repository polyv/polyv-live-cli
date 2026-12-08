/**
 * @fileoverview Handler for donate CLI commands
 * @author Development Team
 * @since 11.6.0
 */

import { BaseHandler } from './base.handler';
import { DonateServiceSdk } from '../services/donate-service';
import {
  DonateServiceConfig,
  DonateConfigGetOptions,
  DonateConfigUpdateOptions,
  DonateGiftInput,
  DonateGiftSettingsSummary,
  DonateListOptions,
  DonateLikeListOptions,
} from '../types/donate';
import { AuthConfig } from '../types/auth';
import { PolyVValidationError } from '../utils/errors';
import { confirmWrite } from '../utils/api-command';

/**
 * The most gifts one list takes: the console's 添加礼物 stops at 20 and the API answers 1~20
 */
const GIFT_LIST_MAX = 20;

/**
 * The console's gift name input maxlength is 5; existing longer names on the channel (such as the
 * default point gift "积分礼物测试1") are still allowed through when carried back unchanged
 */
const GIFT_NAME_MAX = 5;

/**
 * The field names of web donate good-update, the old command whose gifts are mixed up with these
 */
const LEGACY_GIFT_KEYS = ['goodName', 'goodImg', 'goodPrice', 'goodEnabled'];

/**
 * Parses a comma-separated list of amounts, or passes an array through
 */
function parseAmountList(value: number[] | string): number[] {
  return typeof value === 'string'
    ? value.split(',').map(n => parseFloat(n.trim()))
    : value;
}

/**
 * Parses a JSON array of gifts, or passes an array through
 */
function parseGiftList(value: DonateGiftInput[] | string): DonateGiftInput[] {
  return typeof value === 'string' ? (JSON.parse(value) as DonateGiftInput[]) : value;
}

/**
 * Whether a value is an address a page can load, as the upload commands return them, rather than a local path
 */
function isImageAddress(value: string): boolean {
  return /^(https?:)?\/\/\S+$/i.test(value);
}

/**
 * The switch of a gift as it is sent: Y unless the gift says N
 */
function giftEnabled(gift: DonateGiftInput): 'Y' | 'N' {
  return String(gift.enabled ?? 'Y').trim().toUpperCase() === 'N' ? 'N' : 'Y';
}

/**
 * One gift for the result of donate config update
 */
function describeGift(gift: DonateGiftInput): string {
  return `${String(gift.name).trim()} (${String(gift.price)}) ${giftEnabled(gift) === 'Y' ? 'enabled' : 'disabled'}`;
}

/**
 * Whether a call gives a gift option, which makes it replace the whole gift settings
 */
function givesGiftOption(options: DonateConfigUpdateOptions): boolean {
  return (
    options.amounts !== undefined ||
    options.gifts !== undefined ||
    options.cashEnabled !== undefined ||
    options.payWay !== undefined ||
    options.pointUnit !== undefined ||
    options.pointAmounts !== undefined ||
    options.pointGifts !== undefined
  );
}

/**
 * Handler for donate-related CLI commands
 */
export class DonateHandler extends BaseHandler {
  private readonly donateService: DonateServiceSdk;

  /**
   * Creates a new DonateHandler instance
   * @param authConfig Authentication configuration
   * @param serviceConfig Donate service configuration
   */
  constructor(authConfig: AuthConfig, serviceConfig: DonateServiceConfig) {
    super();
    this.donateService = new DonateServiceSdk(authConfig, serviceConfig);
  }

  // ========================================
  // donate config get (AC #1)
  // ========================================

  /**
   * Get donate configuration
   * @param options Donate config get options from CLI
   * @returns Promise that resolves when config is displayed
   *
   * @throws {PolyVValidationError} When parameters are invalid
   * @throws {PolyVError} When API call fails
   */
  async getConfig(options: DonateConfigGetOptions): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      // Validate input options
      this.validateConfigGetOptions(options);

      // Call SDK service
      const result = await this.donateService.getDonateConfig({
        channelId: options.channelId,
      });

      // Display results
      this.displayConfigGetResult(result, options);

    }, 'donate.config.get');
  }

  // ========================================
  // donate config update (AC #2)
  // ========================================

  /**
   * Update donate configuration
   * @param options Donate config update options from CLI
   * @returns Promise that resolves when config is updated
   *
   * @throws {PolyVValidationError} When parameters are invalid
   * @throws {PolyVError} When API call fails
   */
  async updateConfig(options: DonateConfigUpdateOptions): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      // Validate input options
      this.validateConfigUpdateOptions(options);
      await this.validateNewGiftNameLengths(options);

      await confirmWrite(options.force, `Update donate configuration for channel ${options.channelId}?`);

      // Build params
      const params: any = {
        channelId: options.channelId,
      };

      if (options.cashEnabled !== undefined) {
        params.donateEnabled = options.cashEnabled;
      }
      if (options.giftEnabled !== undefined) {
        params.donateGiftEnabled = options.giftEnabled;
      }
      if (options.amounts !== undefined) {
        params.donateAmounts = parseAmountList(options.amounts);
      }
      if (options.payWay !== undefined) {
        params.donatePayWay = options.payWay;
      }
      if (options.pointUnit !== undefined) {
        params.donatePointUnit = options.pointUnit;
      }
      if (options.pointAmounts !== undefined) {
        params.donatePointAmounts = parseAmountList(options.pointAmounts);
      }
      if (options.gifts !== undefined) {
        params.donateGifts = parseGiftList(options.gifts);
      }
      if (options.pointGifts !== undefined) {
        params.donatePointGifts = parseGiftList(options.pointGifts);
      }

      // Call SDK service
      await this.donateService.updateDonateConfig(params);

      // Display results
      this.displayConfigUpdateResult(options);

    }, 'donate.config.update');
  }

  // ========================================
  // donate list (AC #3)
  // ========================================

  /**
   * List donate records
   * @param options Donate list options from CLI
   * @returns Promise that resolves when records are displayed
   *
   * @throws {PolyVValidationError} When parameters are invalid
   * @throws {PolyVError} When API call fails
   */
  async listRecords(options: DonateListOptions): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      // Validate input options
      this.validateListOptions(options);

      // Build params with defaults
      const params: any = {
        channelId: options.channelId,
        start: options.start,
        end: options.end,
        pageNumber: options.page ?? 1,
        pageSize: options.size ?? 10,
      };

      // Call SDK service
      const result = await this.donateService.listRewardGift(params);

      // Display results
      this.displayListResult(result, options);

    }, 'donate.list');
  }

  /**
   * List like reward records
   * @param options Donate like list options from CLI
   * @returns Promise that resolves when records are displayed
   */
  async listLikes(options: DonateLikeListOptions): Promise<void> {
    return this.executeWithErrorHandling(async () => {
      this.validateLikeListOptions(options);

      const params = {
        channelId: options.channelId,
        pageNumber: options.page ?? 1,
        pageSize: options.size ?? 10,
        ...(options.start !== undefined ? { start: options.start } : {}),
        ...(options.end !== undefined ? { end: options.end } : {}),
      };

      const result = await this.donateService.listRewardLikes(params);

      this.displayGenericResult(result, options.output);
    }, 'donate.likes');
  }

  // ===== Private Validation Methods =====

  private validateConfigGetOptions(options: DonateConfigGetOptions): void {
    const errors: string[] = [];

    if (!options.channelId || options.channelId.trim() === '') {
      errors.push('channelId is required');
    }

    if (options.output && !['table', 'json'].includes(options.output)) {
      errors.push('output must be either "table" or "json"');
    }

    if (errors.length > 0) {
      throw new PolyVValidationError(
        `Donate config get options validation failed: ${errors.join(', ')}`,
        'options',
        options,
        'validation_failed'
      );
    }
  }

  private validateConfigUpdateOptions(options: DonateConfigUpdateOptions): void {
    const errors: string[] = [];

    if (!options.channelId || options.channelId.trim() === '') {
      errors.push('channelId is required');
    }

    // Without the switch the API would be sent a default, and a default of Y turns gift donate on
    // in a call that only meant to change the gifts. The stored switch is not read instead: for a
    // minute or two after a write the read answer can be an older version.
    if (options.giftEnabled === undefined) {
      errors.push('--gift-enabled is required on every call: Y turns gift donate on, N keeps it off');
    }

    if (options.cashEnabled !== undefined && !['Y', 'N'].includes(options.cashEnabled)) {
      errors.push('cashEnabled must be either "Y" or "N"');
    }

    if (options.giftEnabled !== undefined && !['Y', 'N'].includes(options.giftEnabled)) {
      errors.push('giftEnabled must be either "Y" or "N"');
    }

    // The API turns gift donate on whenever gifts are in the request and does not keep N there,
    // so N is only true in a call that gives the switch alone
    if (options.giftEnabled === 'N' && givesGiftOption(options)) {
      errors.push('--gift-enabled N cannot be combined with a gift option: the API turns gift donate on whenever gifts are written. Change the gifts with --gift-enabled Y, then turn gift donate off with a second call that gives --gift-enabled N alone (--gift-enabled N 不能和礼物选项一起用：接口写入礼物时会把礼物打赏打开。要换礼物又保持关闭，先用 --gift-enabled Y 写入礼物，再单独执行一次只带 --gift-enabled N 的调用)');
    }

    if (options.cashEnabled !== undefined && options.amounts === undefined) {
      errors.push('cashEnabled requires amounts');
    }

    if (options.payWay !== undefined && options.payWay !== 'CASH' && options.payWay !== 'POINT') {
      errors.push('payWay must be either "CASH" or "POINT"');
    }

    if (options.pointUnit !== undefined && options.pointUnit.trim() === '') {
      errors.push('pointUnit cannot be empty');
    }

    if (options.pointAmounts !== undefined) {
      const pointAmounts = parseAmountList(options.pointAmounts);
      if (pointAmounts.length === 0 || pointAmounts.some(n => !Number.isFinite(n))) {
        errors.push('pointAmounts must be numbers separated by commas');
      } else if (pointAmounts.length > 20) {
        errors.push('pointAmounts takes at most 20 amounts');
      }
    }

    if (options.gifts !== undefined) {
      if (options.amounts !== undefined) {
        errors.push('--gifts and --amounts both give the cash gifts: give one of them');
      }
      this.validateGiftList(options.gifts, 'gifts', errors);
    }
    if (options.pointGifts !== undefined) {
      if (options.pointAmounts !== undefined) {
        errors.push('--point-gifts and --point-amounts both give the point gifts: give one of them');
      }
      this.validateGiftList(options.pointGifts, 'pointGifts', errors);
    }

    if (options.output && !['table', 'json'].includes(options.output)) {
      errors.push('output must be either "table" or "json"');
    }

    if (errors.length > 0) {
      throw new PolyVValidationError(
        `Donate config update options validation failed: ${errors.join(', ')}`,
        'options',
        options,
        'validation_failed'
      );
    }
  }

  /**
   * Checks a gift list of --gifts or --point-gifts. Each gift needs a name, a price and the
   * image its type needs, all before the request: the API stores a gift as it is given, and the
   * console's gift form refuses the same gift with a message of its own.
   * @param value The list as typed, or a JSON string
   * @param name The field name the errors are reported under
   * @param errors The errors of the call, appended to
   */
  private validateGiftList(
    value: DonateGiftInput[] | string,
    name: 'gifts' | 'pointGifts',
    errors: string[]
  ): void {
    let gifts: unknown;
    try {
      gifts = parseGiftList(value);
    } catch {
      errors.push(`${name} must be a JSON array of gifts`);
      return;
    }
    if (!Array.isArray(gifts)) {
      errors.push(`${name} must be a JSON array of gifts`);
      return;
    }
    if (gifts.length > GIFT_LIST_MAX) {
      errors.push(`${name} takes at most ${GIFT_LIST_MAX} gifts`);
    }

    gifts.forEach((gift: DonateGiftInput, index) => {
      const at = `${name}[${index}]`;
      if (!gift || typeof gift !== 'object' || Array.isArray(gift)) {
        errors.push(`${at} must be an object with name, price, img and enabled`);
        return;
      }

      const legacyKey = LEGACY_GIFT_KEYS.find((key) => key in gift);
      if (legacyKey) {
        errors.push(`${at} has ${legacyKey}: the fields of a gift are name, price, img and enabled (the good* names belong to web donate good-update, which writes the old storage the new console does not show)`);
        return;
      }

      if (typeof gift.name !== 'string' || gift.name.trim() === '') {
        errors.push(`${at}.name is required`);
      }

      const price =
        typeof gift.price === 'number'
          ? gift.price
          : typeof gift.price === 'string' && gift.price.trim() !== ''
            ? Number(gift.price)
            : Number.NaN;
      if (!Number.isFinite(price) || price < 0) {
        errors.push(`${at}.price is required and must be a number from 0 up`);
      }

      if (
        gift.enabled !== undefined &&
        gift.enabled !== null &&
        !['Y', 'N'].includes(String(gift.enabled).trim().toUpperCase())
      ) {
        errors.push(`${at}.enabled must be "Y" or "N"`);
      }

      const imgType =
        typeof gift.imgType === 'string' && gift.imgType.trim() !== ''
          ? gift.imgType.trim().toUpperCase()
          : 'STATIC';
      if (imgType !== 'STATIC' && imgType !== 'DYNAMIC') {
        errors.push(`${at}.imgType must be "STATIC" or "DYNAMIC"`);
        return;
      }

      const upload = 'upload it with web image-upload --type goodImage and give the address it returns';
      if (imgType === 'STATIC') {
        this.validateGiftImage(gift.img, `${at}.img`, '', upload, errors);
        return;
      }
      this.validateGiftImage(
        gift.dynamicImg,
        `${at}.dynamicImg`,
        ' for a dynamic gift (a PNG thumbnail of 500 x 500)',
        upload,
        errors
      );
      this.validateGiftImage(
        gift.dynamicFile,
        `${at}.dynamicFile`,
        ' for a dynamic gift (an SVGA file)',
        'the public API has no upload for SVGA files: add the gift in the console, then give the addresses back as donate config get reads them',
        errors
      );
    });
  }

  /**
   * Refuses new or renamed gifts whose name exceeds the console's 5-character limit while letting
   * longer names already stored on the channel (such as the default point gift) pass unchanged.
   * Only reads the current config when at least one gift name is over 5 characters.
   */
  private async validateNewGiftNameLengths(options: DonateConfigUpdateOptions): Promise<void> {
    const cashGifts = options.gifts !== undefined ? parseGiftList(options.gifts) : [];
    const pointGifts = options.pointGifts !== undefined ? parseGiftList(options.pointGifts) : [];

    const hasOverLimit =
      cashGifts.some((gift) => Array.from((gift.name ?? '').trim()).length > GIFT_NAME_MAX) ||
      pointGifts.some((gift) => Array.from((gift.name ?? '').trim()).length > GIFT_NAME_MAX);
    if (!hasOverLimit) {
      return;
    }

    const current = await this.donateService.getDonateConfig({ channelId: options.channelId });
    const data = (current as any)?.data ?? current ?? {};
    const giftDonate = data.giftDonate;
    const existingCashNames = new Set(
      (giftDonate?.cashPays ?? []).map((item: { name?: string }) => (item?.name ?? '').trim()).filter(Boolean)
    );
    const existingPointNames = new Set(
      (giftDonate?.pointPays ?? []).map((item: { name?: string }) => (item?.name ?? '').trim()).filter(Boolean)
    );

    const errors: string[] = [];
    cashGifts.forEach((gift, index) => {
      const trimmed = (gift.name ?? '').trim();
      if (Array.from(trimmed).length > GIFT_NAME_MAX && !existingCashNames.has(trimmed)) {
        errors.push(`gifts[${index}].name must be at most ${GIFT_NAME_MAX} characters`);
      }
    });
    pointGifts.forEach((gift, index) => {
      const trimmed = (gift.name ?? '').trim();
      if (Array.from(trimmed).length > GIFT_NAME_MAX && !existingPointNames.has(trimmed)) {
        errors.push(`pointGifts[${index}].name must be at most ${GIFT_NAME_MAX} characters`);
      }
    });

    if (errors.length > 0) {
      throw new PolyVValidationError(
        `Donate config update options validation failed: ${errors.join(', ')}`,
        'options',
        options,
        'validation_failed'
      );
    }
  }

  /**
   * Checks that a gift image is an address a page can load, rather than empty or a local path
   */
  private validateGiftImage(
    value: unknown,
    field: string,
    what: string,
    how: string,
    errors: string[]
  ): void {
    if (typeof value !== 'string' || value.trim() === '') {
      errors.push(`${field} is required${what}: ${how}`);
      return;
    }
    if (!isImageAddress(value.trim())) {
      errors.push(`${field} must be an address that starts with https://, http:// or //, not a local path: ${how}`);
    }
  }

  private validateListOptions(options: DonateListOptions): void {
    const errors: string[] = [];

    if (!options.channelId || options.channelId.trim() === '') {
      errors.push('channelId is required');
    }

    if (options.start === undefined || options.start === null) {
      errors.push('start is required');
    }

    if (options.end === undefined || options.end === null) {
      errors.push('end is required');
    }

    if (options.start !== undefined && options.end !== undefined && options.start > options.end) {
      errors.push('start must be before end');
    }

    if (options.page !== undefined) {
      if (typeof options.page !== 'number' || !Number.isInteger(options.page) || options.page < 1) {
        errors.push('page must be a positive integer');
      }
    }

    if (options.size !== undefined) {
      if (typeof options.size !== 'number' || !Number.isInteger(options.size) || options.size < 1) {
        errors.push('size must be a positive integer');
      }
    }

    if (options.output && !['table', 'json'].includes(options.output)) {
      errors.push('output must be either "table" or "json"');
    }

    if (errors.length > 0) {
      throw new PolyVValidationError(
        `Donate list options validation failed: ${errors.join(', ')}`,
        'options',
        options,
        'validation_failed'
      );
    }
  }

  private validateLikeListOptions(options: DonateLikeListOptions): void {
    const errors: string[] = [];

    if (!options.channelId || options.channelId.trim() === '') {
      errors.push('channelId is required');
    }

    if (options.start !== undefined && options.end !== undefined && options.start > options.end) {
      errors.push('start must be before end');
    }

    if (options.page !== undefined) {
      if (typeof options.page !== 'number' || !Number.isInteger(options.page) || options.page < 1) {
        errors.push('page must be a positive integer');
      }
    }

    if (options.size !== undefined) {
      if (typeof options.size !== 'number' || !Number.isInteger(options.size) || options.size < 1) {
        errors.push('size must be a positive integer');
      }
    }

    if (options.output && !['table', 'json'].includes(options.output)) {
      errors.push('output must be either "table" or "json"');
    }

    if (errors.length > 0) {
      throw new PolyVValidationError(
        `Donate likes options validation failed: ${errors.join(', ')}`,
        'options',
        options,
        'validation_failed'
      );
    }
  }

  // ===== Private Display Methods =====

  private displayConfigGetResult(result: any, options: DonateConfigGetOptions): void {
    const data = result?.data ?? result;

    if (!data || (typeof data === 'object' && Object.keys(data).length === 0)) {
      this.displayInfo(`No donate configuration found for channel ${options.channelId}`);
      return;
    }

    if (options.output === 'json') {
      this.displayData({
        channelId: options.channelId,
        ...data
      }, 'json');
    } else {
      const cashDonate = data.cashDonate ?? {};
      const giftDonate = data.giftDonate ?? {};
      const cashAmounts = cashDonate.cashs ?? data.cashes;
      const cashMin = cashDonate.cashMin ?? data.cashMin;
      const giftEnabled = data.donateGiftEnabled ?? data.donateGoodEnabled;
      const cashPayGifts = giftDonate.cashPays ?? data.goods ?? [];
      const pointPayGifts = giftDonate.pointPays ?? [];

      console.log(`Donate Configuration for Channel: ${options.channelId}`);
      console.log('');
      console.log(`Global Setting Enabled: ${data.globalSettingEnabled || 'N'}`);
      console.log(`Cash Donate Enabled: ${data.donateCashEnabled || 'N'}`);
      console.log(`Gift Donate Enabled: ${giftEnabled || 'N'}`);
      if (giftDonate.payWay) {
        console.log(`Pay Way: ${giftDonate.payWay}`);
      }
      if (giftDonate.pointUnit) {
        console.log(`Point Unit: ${giftDonate.pointUnit}`);
      }
      console.log(`Point Donate Enabled: ${data.donatePointEnabled || 'N'}`);
      console.log(`Donate Tips: ${data.donateTips || '-'}`);
      console.log(`Cash Min: ${cashMin ?? '-'}`);
      console.log(`Cash Amounts: ${cashAmounts?.join(', ') || '-'}`);
      if (cashPayGifts.length > 0) {
        console.log(`Cash Pay Gifts:`);
        cashPayGifts.forEach((gift: any) => {
          const name = gift.name ?? gift.goodName ?? '-';
          const price = gift.price ?? gift.goodPrice ?? '-';
          const enabled = gift.enabled ?? gift.goodEnabled;
          console.log(`  - ${name} (${price}) - ${enabled === 'Y' ? 'Enabled' : 'Disabled'}`);
        });
      }
      if (pointPayGifts.length > 0) {
        console.log(`Point Pay Gifts:`);
        pointPayGifts.forEach((gift: any) => {
          const name = gift.name ?? '-';
          const price = gift.price ?? '-';
          console.log(`  - ${name} (${price}) - ${gift.enabled === 'Y' ? 'Enabled' : 'Disabled'}`);
        });
      }
    }
  }

  private displayConfigUpdateResult(options: DonateConfigUpdateOptions): void {
    const giftSettings = this.describeGiftSettings(options);
    if (options.output === 'json') {
      this.displayData({
        channelId: options.channelId,
        cashEnabled: options.cashEnabled,
        giftEnabled: options.giftEnabled,
        amounts: options.amounts,
        payWay: options.payWay,
        pointUnit: options.pointUnit,
        pointAmounts: options.pointAmounts,
        ...(options.gifts !== undefined ? { gifts: parseGiftList(options.gifts) } : {}),
        ...(options.pointGifts !== undefined ? { pointGifts: parseGiftList(options.pointGifts) } : {}),
        ...(giftSettings ? { giftSettings } : {}),
      }, 'json');
    } else {
      console.log(`Donate config updated successfully`);
      console.log(`Channel ID: ${options.channelId}`);
      if (options.cashEnabled !== undefined) {
        console.log(`Cash Enabled: ${options.cashEnabled}`);
      }
      if (options.giftEnabled !== undefined) {
        console.log(`Gift Enabled: ${options.giftEnabled}`);
      }
      if (options.amounts !== undefined) {
        const amountsStr = typeof options.amounts === 'string' ? options.amounts : options.amounts.join(', ');
        console.log(`Amounts: ${amountsStr}`);
      }
      if (options.payWay !== undefined) {
        console.log(`Pay Way: ${options.payWay}`);
      }
      if (options.pointUnit !== undefined) {
        console.log(`Point Unit: ${options.pointUnit}`);
      }
      if (options.pointAmounts !== undefined) {
        const pointAmountsStr = typeof options.pointAmounts === 'string' ? options.pointAmounts : options.pointAmounts.join(', ');
        console.log(`Point Amounts: ${pointAmountsStr}`);
      }
      if (options.gifts !== undefined) {
        console.log(`Cash Gifts: ${parseGiftList(options.gifts).map(describeGift).join(', ') || '-'}`);
      }
      if (options.pointGifts !== undefined) {
        console.log(`Point Gifts: ${parseGiftList(options.pointGifts).map(describeGift).join(', ') || '-'}`);
      }
      if (giftSettings) {
        console.log(`Gift settings replaced as a whole: pay way ${giftSettings.payWay}, cash gifts ${giftSettings.cashGifts}, point gifts ${giftSettings.pointGifts}, point unit ${giftSettings.pointUnit ?? 'none'}`);
        console.log(`(a gift list or the point unit this call did not give is now empty)`);
      }
    }
  }

  /**
   * What a call that gives a gift option stores, for the result. The API replaces the whole gift
   * settings, so the call is reported with what it sends rather than with the options alone.
   * @returns The stored shape, or undefined when the call changes no gift settings
   */
  private describeGiftSettings(options: DonateConfigUpdateOptions): DonateGiftSettingsSummary | undefined {
    if (!givesGiftOption(options)) {
      return undefined;
    }

    return {
      payWay: options.payWay ?? 'CASH',
      cashGifts:
        options.gifts !== undefined
          ? parseGiftList(options.gifts).length
          : options.amounts !== undefined
            ? parseAmountList(options.amounts).length
            : 0,
      pointGifts:
        options.pointGifts !== undefined
          ? parseGiftList(options.pointGifts).length
          : options.pointAmounts !== undefined
            ? parseAmountList(options.pointAmounts).length
            : 0,
      pointUnit: options.pointUnit ?? null,
    };
  }

  private displayListResult(result: any, options: DonateListOptions): void {
    const data = result?.data;
    const contents = data?.contents || [];
    const totalItems = data?.totalItems || 0;

    if (totalItems === 0) {
      this.displayInfo(`No donate records found for channel ${options.channelId}`);
      return;
    }

    if (options.output === 'json') {
      this.displayData({
        channelId: options.channelId,
        pageNumber: data.pageNumber,
        pageSize: data.pageSize,
        totalPages: data.totalPages,
        totalItems: data.totalItems,
        contents: contents
      }, 'json');
    } else {
      const tableData = contents.map((item: any) => ({
        'User ID': this.truncate(item.userId || '-', 15),
        'Nickname': this.truncate(item.nickName || '-', 20),
        'Type': item.type === '1' ? 'Props/Points' : 'Cash',
        'Amount': item.amount || '-',
        'Name': this.truncate(item.name || '-', 20),
        'Session ID': this.truncate(item.sessionId || '-', 12),
        'Time': item.timestamp ? new Date(item.timestamp).toLocaleString() : '-',
      }));

      console.log(`Found ${totalItems} donate records`);
      console.log(`Page: ${data.pageNumber}, Size: ${data.pageSize}`);
      console.log(`Total pages: ${data.totalPages}`);
      if (tableData.length > 0) {
        this.displayAsTable(tableData);
      }
    }
  }

  private displayGenericResult(result: any, output?: string): void {
    this.displayData(result ?? { success: true }, output === 'json' ? 'json' : 'table');
  }

  // ===== Private Helper Methods =====

  private truncate(str: string, maxLength: number): string {
    if (!str) return '-';
    return str.length > maxLength ? str.substring(0, maxLength) + '...' : str;
  }
}
