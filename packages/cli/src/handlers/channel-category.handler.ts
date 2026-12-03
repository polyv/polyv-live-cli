/**
 * @fileoverview Live category (直播分类) command handler for CLI operations
 */

import { BaseHandler } from './base.handler';
import type { AuthConfig } from '../types/auth';
import type { PlatformServiceConfig } from '../types/platform';
import type {
  ChannelCategoryCreateOptions,
  ChannelCategoryDeleteOptions,
  ChannelCategoryListOptions,
} from '../types/channel-category';
import { PolyVValidationError } from '../utils/errors';
import { confirmWrite } from '../utils/api-command';
import { AccountServiceSdk } from '../services/account-service';

/** The server refuses a longer name with "param length is incorrect: categoryName", which does not name the limit */
export const CATEGORY_NAME_MAX_LENGTH = 20;

export class ChannelCategoryHandler extends BaseHandler {
  private readonly accountService: AccountServiceSdk;

  constructor(authConfig: AuthConfig, serviceConfig: PlatformServiceConfig) {
    super();
    this.accountService = new AccountServiceSdk(authConfig, serviceConfig);
  }

  async listCategories(options: ChannelCategoryListOptions): Promise<void> {
    const result = await this.accountService.getCategoryList();
    const categories = Array.isArray(result?.categories) ? result.categories : [];
    this.displayData(options.output === 'json' ? { categories } : categories, options.output || 'table');
  }

  async createCategory(options: ChannelCategoryCreateOptions): Promise<void> {
    this.validateCategoryName(options.name);
    await confirmWrite(options.force, `Create live category "${options.name}"?`);
    this.displayData(await this.accountService.createCategory(options.name), options.output || 'table');
  }

  async deleteCategory(options: ChannelCategoryDeleteOptions): Promise<void> {
    if (!Number.isInteger(options.categoryId) || options.categoryId <= 0) {
      throw new PolyVValidationError(
        'categoryId must be a positive integer',
        'categoryId',
        options.categoryId,
        'validation_failed'
      );
    }
    await confirmWrite(options.force, `Delete live category ${options.categoryId}?`);
    await this.accountService.deleteCategory(options.categoryId);
    this.displayData({ success: true, categoryId: options.categoryId }, options.output || 'table');
  }

  private validateCategoryName(value: string | undefined): void {
    if (value === undefined || value.trim() === '') {
      throw new PolyVValidationError('Category name is required', 'name', value, 'validation_failed');
    }
    if (value.length > CATEGORY_NAME_MAX_LENGTH) {
      throw new PolyVValidationError(
        `Category name cannot exceed ${CATEGORY_NAME_MAX_LENGTH} characters (got ${value.length})`,
        'name',
        value,
        'validation_failed'
      );
    }
  }
}
