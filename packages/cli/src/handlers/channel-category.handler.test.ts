/**
 * @fileoverview Unit tests for ChannelCategoryHandler
 */

import { ChannelCategoryHandler, CATEGORY_NAME_MAX_LENGTH } from './channel-category.handler';
import { PolyVValidationError } from '../utils/errors';
import { confirmDeletion } from '../utils/confirmation';
import { AccountServiceSdk } from '../services/account-service';

const mockAccountService: Record<string, jest.Mock> = {
  getCategoryList: jest.fn(),
  createCategory: jest.fn(),
  deleteCategory: jest.fn(),
};

jest.mock('../services/account-service', () => ({
  AccountServiceSdk: jest.fn(() => mockAccountService),
}));

jest.mock('../utils/confirmation', () => ({
  confirmDeletion: jest.fn(),
}));

const authConfig = { appId: 'app', appSecret: 'secret' } as any;
const serviceConfig = { baseUrl: 'https://api.polyv.net', timeout: 30000, debug: false } as any;

const defaultCategory = { categoryId: 544021, categoryName: '默认分类', userId: 'user1', rank: 0 };

describe('ChannelCategoryHandler', () => {
  let handler: ChannelCategoryHandler;
  let consoleLog: jest.SpyInstance;
  let printed: () => any[];

  beforeEach(() => {
    jest.clearAllMocks();
    consoleLog = jest.spyOn(console, 'log').mockImplementation();
    printed = () => consoleLog.mock.calls.map(call => call[0]);
    handler = new ChannelCategoryHandler(authConfig, serviceConfig);
  });

  afterEach(() => {
    consoleLog.mockRestore();
  });

  describe('listCategories', () => {
    it('prints the list as {categories} in JSON', async () => {
      mockAccountService.getCategoryList.mockResolvedValueOnce({ categories: [defaultCategory] });

      await handler.listCategories({ output: 'json' });

      expect(mockAccountService.getCategoryList).toHaveBeenCalledTimes(1);
      expect(JSON.parse(printed()[0])).toEqual({ categories: [defaultCategory] });
    });

    it('prints an empty list when the response carries no array', async () => {
      mockAccountService.getCategoryList.mockResolvedValueOnce({ categories: null });

      await expect(handler.listCategories({ output: 'json' })).resolves.toBeUndefined();

      expect(JSON.parse(printed()[0])).toEqual({ categories: [] });
    });

    it('prints the rows as a table by default', async () => {
      mockAccountService.getCategoryList.mockResolvedValueOnce({ categories: [defaultCategory] });

      await handler.listCategories({});

      expect(printed()).toHaveLength(1);
      expect(printed()[0]).toContain('默认分类');
    });
  });

  describe('createCategory', () => {
    it('creates a category and shows what the server returned', async () => {
      const created = { ...defaultCategory, categoryId: 617848, categoryName: '新课', rank: 7 };
      mockAccountService.createCategory.mockResolvedValueOnce(created);

      await handler.createCategory({ name: '新课', force: true, output: 'json' });

      expect(mockAccountService.createCategory).toHaveBeenCalledWith('新课');
      expect(JSON.parse(printed()[0])).toEqual(created);
    });

    it('accepts a name of exactly 20 characters', async () => {
      const name = 'x'.repeat(CATEGORY_NAME_MAX_LENGTH);
      mockAccountService.createCategory.mockResolvedValueOnce({ ...defaultCategory, categoryName: name });

      await handler.createCategory({ name, force: true, output: 'json' });

      expect(mockAccountService.createCategory).toHaveBeenCalledWith(name);
    });

    it('refuses a name longer than 20 characters before calling the service', async () => {
      const name = 'x'.repeat(CATEGORY_NAME_MAX_LENGTH + 1);

      await expect(
        handler.createCategory({ name, force: true, output: 'json' })
      ).rejects.toThrow('Category name cannot exceed 20 characters (got 21)');

      expect(mockAccountService.createCategory).not.toHaveBeenCalled();
    });

    it('refuses a blank name before calling the service', async () => {
      for (const name of [undefined, '', '   ']) {
        await expect(
          handler.createCategory({ name: name as string, force: true, output: 'json' })
        ).rejects.toThrow('Category name is required');
      }

      expect(mockAccountService.createCategory).not.toHaveBeenCalled();
    });

    it('does not create the category when the confirmation is declined', async () => {
      (confirmDeletion as jest.Mock).mockResolvedValueOnce(false);

      await expect(
        handler.createCategory({ name: '新课', output: 'json' })
      ).rejects.toThrow('Operation cancelled.');

      expect(confirmDeletion).toHaveBeenCalledWith('Create live category "新课"?');
      expect(mockAccountService.createCategory).not.toHaveBeenCalled();
    });
  });

  describe('deleteCategory', () => {
    it('deletes the category and reports its ID', async () => {
      mockAccountService.deleteCategory.mockResolvedValueOnce({ success: '' });

      await handler.deleteCategory({ categoryId: 617855, force: true, output: 'json' });

      expect(mockAccountService.deleteCategory).toHaveBeenCalledWith(617855);
      expect(JSON.parse(printed()[0])).toEqual({ success: true, categoryId: 617855 });
    });

    it('refuses an ID that is not a positive integer before calling the service', async () => {
      for (const categoryId of [0, -1, 1.5, Number.NaN]) {
        await expect(
          handler.deleteCategory({ categoryId, force: true, output: 'json' })
        ).rejects.toThrow(PolyVValidationError);
      }

      expect(mockAccountService.deleteCategory).not.toHaveBeenCalled();
    });

    it('does not delete when the confirmation is declined', async () => {
      (confirmDeletion as jest.Mock).mockResolvedValueOnce(false);

      await expect(
        handler.deleteCategory({ categoryId: 617855, output: 'json' })
      ).rejects.toThrow('Operation cancelled.');

      expect(confirmDeletion).toHaveBeenCalledWith('Delete live category 617855?');
      expect(mockAccountService.deleteCategory).not.toHaveBeenCalled();
    });
  });
});
