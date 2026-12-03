/**
 * @fileoverview Unit tests for channel category commands
 */

import { Command } from 'commander';
import { registerChannelCategoryCommands } from './channel-category.commands';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';
import { ChannelCategoryHandler } from '../handlers/channel-category.handler';
import { suppressConsole, mockProcessExit, mockAuthSuccess } from '../utils/test-helpers';

jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../handlers/channel-category.handler');
jest.mock('../utils/errors', () => ({
  logError: jest.fn(),
}));

function createProgram(): Command {
  const program = new Command();
  program.exitOverride();
  program.command('channel').description('Channel management');
  registerChannelCategoryCommands(program);
  return program;
}

describe('channel category commands', () => {
  describe('command registration', () => {
    it('registers the category group under channel with list, create, update-name, update-rank and delete', () => {
      const program = createProgram();
      const categoryCmd = program.commands.find(cmd => cmd.name() === 'channel')?.commands.find(cmd => cmd.name() === 'category');

      expect(categoryCmd).toBeDefined();
      expect(categoryCmd?.commands.map(cmd => cmd.name())).toEqual(['list', 'create', 'update-name', 'update-rank', 'delete']);
    });

    it('makes --name the only required option of create', () => {
      const createCmd = createProgram().commands.find(cmd => cmd.name() === 'channel')
        ?.commands.find(cmd => cmd.name() === 'category')
        ?.commands.find(cmd => cmd.name() === 'create');
      const options = createCmd?.options || [];
      const required = options.filter(opt => opt.mandatory).map(opt => opt.long);

      expect(required).toEqual(['--name']);
      expect(options.some(opt => opt.long === '--force')).toBe(true);
    });

    it('makes --category-id the only required option of delete', () => {
      const deleteCmd = createProgram().commands.find(cmd => cmd.name() === 'channel')
        ?.commands.find(cmd => cmd.name() === 'category')
        ?.commands.find(cmd => cmd.name() === 'delete');
      const options = deleteCmd?.options || [];
      const required = options.filter(opt => opt.mandatory).map(opt => opt.long);

      expect(required).toEqual(['--category-id']);
      expect(options.some(opt => opt.long === '--force')).toBe(true);
    });

    it('makes --category-id and --name the required options of update-name', () => {
      const updateNameCmd = createProgram().commands.find(cmd => cmd.name() === 'channel')
        ?.commands.find(cmd => cmd.name() === 'category')
        ?.commands.find(cmd => cmd.name() === 'update-name');
      const options = updateNameCmd?.options || [];
      const required = options.filter(opt => opt.mandatory).map(opt => opt.long);

      expect(required).toEqual(['--category-id', '--name']);
      expect(options.some(opt => opt.long === '--force')).toBe(true);
    });

    it('makes --category-id and --after-category-id the required options of update-rank', () => {
      const updateRankCmd = createProgram().commands.find(cmd => cmd.name() === 'channel')
        ?.commands.find(cmd => cmd.name() === 'category')
        ?.commands.find(cmd => cmd.name() === 'update-rank');
      const options = updateRankCmd?.options || [];
      const required = options.filter(opt => opt.mandatory).map(opt => opt.long);

      expect(required).toEqual(['--category-id', '--after-category-id']);
      expect(options.some(opt => opt.long === '--force')).toBe(true);
    });

    it('refuses to register when the channel command is missing', () => {
      expect(() => registerChannelCategoryCommands(new Command())).toThrow('Channel command not found');
    });
  });

  describe('actions', () => {
    let MockHandler: jest.Mock;
    let restoreConsole: () => void;
    let restoreExit: () => void;

    beforeEach(() => {
      restoreConsole = suppressConsole();
      restoreExit = mockProcessExit();
      MockHandler = ChannelCategoryHandler as unknown as jest.Mock;
      MockHandler.mockClear();
      mockAuthSuccess(authAdapter as jest.Mocked<typeof authAdapter>, configManager as jest.Mocked<typeof configManager>);
    });

    afterEach(() => {
      restoreConsole();
      restoreExit();
    });

    it('calls listCategories with the table output by default', async () => {
      const handler = { listCategories: jest.fn().mockResolvedValue(undefined) };
      MockHandler.mockImplementation(() => handler);

      await createProgram().parseAsync(['node', 'test', 'channel', 'category', 'list']);

      expect(handler.listCategories).toHaveBeenCalledWith({ output: 'table' });
    });

    it('passes name, force and output to createCategory', async () => {
      const handler = { createCategory: jest.fn().mockResolvedValue(undefined) };
      MockHandler.mockImplementation(() => handler);

      await createProgram().parseAsync(['node', 'test', 'channel', 'category', 'create', '--name', '新课', '--force', '-o', 'json']);

      expect(handler.createCategory).toHaveBeenCalledWith({ name: '新课', force: true, output: 'json' });
    });

    it('passes the category ID as a number to deleteCategory', async () => {
      const handler = { deleteCategory: jest.fn().mockResolvedValue(undefined) };
      MockHandler.mockImplementation(() => handler);

      await createProgram().parseAsync(['node', 'test', 'channel', 'category', 'delete', '--category-id', '617855', '--force']);

      expect(handler.deleteCategory).toHaveBeenCalledWith({ categoryId: 617855, force: true, output: 'table' });
    });

    it('passes the category ID as a number, the name, force and output to updateCategoryName', async () => {
      const handler = { updateCategoryName: jest.fn().mockResolvedValue(undefined) };
      MockHandler.mockImplementation(() => handler);

      await createProgram().parseAsync(['node', 'test', 'channel', 'category', 'update-name', '--category-id', '617855', '--name', '新课', '--force', '-o', 'json']);

      expect(handler.updateCategoryName).toHaveBeenCalledWith({ categoryId: 617855, name: '新课', force: true, output: 'json' });
    });

    it('passes both category IDs as numbers to updateCategoryRank', async () => {
      const handler = { updateCategoryRank: jest.fn().mockResolvedValue(undefined) };
      MockHandler.mockImplementation(() => handler);

      await createProgram().parseAsync(['node', 'test', 'channel', 'category', 'update-rank', '--category-id', '617855', '--after-category-id', '544021', '--force']);

      expect(handler.updateCategoryRank).toHaveBeenCalledWith({ categoryId: 617855, afterCategoryId: 544021, force: true, output: 'table' });
    });

    it('exits with 1 when update-rank has no after-category-id', async () => {
      await expect(
        createProgram().parseAsync(['node', 'test', 'channel', 'category', 'update-rank', '--category-id', '617855', '--force'])
      ).rejects.toThrow("required option '--after-category-id <id>' not specified");
    });

    it('exits with 1 when create has no name', async () => {
      await expect(
        createProgram().parseAsync(['node', 'test', 'channel', 'category', 'create', '--force'])
      ).rejects.toThrow("required option '--name <name>' not specified");
    });

    it('exits with 1 when the category ID is not a positive integer', async () => {
      await expect(
        createProgram().parseAsync(['node', 'test', 'channel', 'category', 'delete', '--category-id', 'abc', '--force'])
      ).rejects.toThrow('value must be a positive integer');
    });

    it('exits with 1 when the handler fails', async () => {
      MockHandler.mockImplementation(() => ({
        deleteCategory: jest.fn().mockRejectedValue(new Error('illegal category id: categoryId')),
      }));

      await expect(
        createProgram().parseAsync(['node', 'test', 'channel', 'category', 'delete', '--category-id', '617855', '--force'])
      ).rejects.toThrow('process.exit:1');
    });
  });
});
