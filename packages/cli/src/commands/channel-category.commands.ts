/**
 * @fileoverview Live category (直播分类) command definitions for CLI
 */

import { Command } from 'commander';
import { ChannelCategoryHandler } from '../handlers/channel-category.handler';
import { logError } from '../utils/errors';
import {
  commandParentOptions,
  loadApiCommandConfig,
  parsePositiveInteger,
  validateOutputFormat,
} from '../utils/api-command';

function withChannelCategoryHandler(program: Command, run: (handler: ChannelCategoryHandler) => Promise<void>): Promise<void> {
  return (async () => {
    try {
      const { authConfig, serviceConfig } = await loadApiCommandConfig(commandParentOptions(program));
      await run(new ChannelCategoryHandler(authConfig, serviceConfig));
    } catch (error) {
      logError(error instanceof Error ? error : new Error(String(error)));
      process.exit(1);
    }
  })();
}

export function registerChannelCategoryCommands(program: Command): void {
  const channelCmd = program.commands.find((cmd) => cmd.name() === 'channel');
  if (!channelCmd) {
    throw new Error('Channel command not found. Channel category commands must be registered after channel commands.');
  }

  const categoryCmd = channelCmd.command('category').description('Live categories (直播分类)');

  categoryCmd.command('list')
    .description('List live categories')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withChannelCategoryHandler(program, handler => handler.listCategories(options)));

  categoryCmd.command('create')
    .description('Create a live category')
    .requiredOption('--name <name>', 'category name (1 to 20 characters)')
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withChannelCategoryHandler(program, handler => handler.createCategory(options)));

  categoryCmd.command('update-name')
    .description('Rename a live category')
    .requiredOption('--category-id <id>', 'category ID', parsePositiveInteger)
    .requiredOption('--name <name>', 'new category name (1 to 20 characters)')
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withChannelCategoryHandler(program, handler => handler.updateCategoryName(options)));

  categoryCmd.command('update-rank')
    .description('Move a live category to after another category (更新分类排序；移到清单第一条之后即置顶)')
    .requiredOption('--category-id <id>', 'category ID to move', parsePositiveInteger)
    .requiredOption('--after-category-id <id>', 'category ID to move after', parsePositiveInteger)
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withChannelCategoryHandler(program, handler => handler.updateCategoryRank(options)));

  categoryCmd.command('delete')
    .description('Delete a live category')
    .requiredOption('--category-id <id>', 'category ID', parsePositiveInteger)
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withChannelCategoryHandler(program, handler => handler.deleteCategory(options)));
}
