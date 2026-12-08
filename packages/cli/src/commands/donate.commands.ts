/**
 * @fileoverview Donate command definitions for CLI
 * @author Development Team
 * @since 11.6.0
 */

import { Command, InvalidArgumentError } from 'commander';
import { DonateHandler } from '../handlers/donate.handler';
import { DonateServiceConfig, DonateGiftInput, DonatePayWay } from '../types/donate';
import { configManager } from '../config/manager';
import { authAdapter } from '../config/auth-adapter';
import { logError } from '../utils/errors';
import { AuthConfig } from '../types/auth';
import { OutputFormat } from '../handlers/base.handler';

/**
 * Validate output format
 * @param value Output format string
 * @returns Validated output format
 */
export function validateOutputFormat(value: string): OutputFormat {
  if (!['table', 'json'].includes(value)) {
    throw new Error('Output format must be either "table" or "json"');
  }
  return value as OutputFormat;
}

/**
 * Parser for --pay-way on `donate config update`. The API takes CASH or POINT and answers a long
 * deserialisation error for anything else, so the value is checked here.
 * @param value Pay way as typed
 * @returns CASH or POINT in upper case
 */
export function parsePayWay(value: string): DonatePayWay {
  const payWay = value.trim().toUpperCase();
  if (payWay !== 'CASH' && payWay !== 'POINT') {
    throw new InvalidArgumentError('Value must be "CASH" or "POINT"');
  }
  return payWay;
}

/**
 * Parser for --gifts and --point-gifts on `donate config update`. The value is a JSON array; the
 * fields of each gift are checked by the handler, so that one message lists everything wrong.
 * @param value The JSON array as typed
 * @returns The gifts as typed
 */
export function parseGiftList(value: string): DonateGiftInput[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new InvalidArgumentError('Value must be a JSON array of gifts');
  }
  if (!Array.isArray(parsed)) {
    throw new InvalidArgumentError('Value must be a JSON array of gifts');
  }
  return parsed as DonateGiftInput[];
}

/**
 * Registers donate-related commands with the CLI program
 * @param program Commander.js program instance
 */
export function registerDonateCommands(program: Command): void {
  const donateCmd = program.command('donate');
  donateCmd.description('Manage live streaming donate interactions');

  // ========================================
  // donate config (subcommand group)
  // ========================================
  const configCmd = donateCmd.command('config');
  configCmd.description('Manage donate configuration');

  // ========================================
  // donate config get (AC #1)
  // ========================================
  const getCmd = configCmd
    .command('get')
    .description('Get donate configuration')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const donateHandler = new DonateHandler(authConfig, serviceConfig);

        await donateHandler.getConfig({
          channelId: options.channelId,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  getCmd.addHelpText('after', `
Examples:
  # Get donate configuration
  $ polyv-live-cli donate config get -c "3151318"

  # JSON output
  $ polyv-live-cli donate config get -c "3151318" -o json

Output Formats:
  table       - Formatted table output (default)
  json        - JSON format for programmatic use
`);

  // ========================================
  // donate config update (AC #2)
  // ========================================
  const updateCmd = configCmd
    .command('update')
    .description('Update gift donate configuration')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .option('--cash-enabled <Y|N>', 'enabled flag of the cash gift entries generated from --amounts (Y/N, requires --amounts)')
    .option('--gift-enabled <Y|N>', 'gift donate switch (Y/N); required on every call: Y turns it on, N keeps it off; N cannot be combined with a gift option')
    .option('--amounts <values>', 'cash gift amounts, comma-separated (e.g., "0.88,6.66,8.88"); one cash gift per amount, replaces the stored cash gifts')
    .option('--pay-way <CASH|POINT>', 'pay way of gift donate (CASH or POINT); it needs at least one gift of that kind', parsePayWay)
    .option('--point-unit <name>', 'name of the point unit shown with point gifts (e.g., "积分")')
    .option('--point-amounts <values>', 'point gift amounts, comma-separated (e.g., "100,500"); one point gift per amount, replaces the stored point gifts')
    .option('--gifts <json>', 'cash gifts as a JSON array of {name, price, img, enabled}, the whole cash gift list to store; replaces the stored cash gifts and cannot be combined with --amounts', parseGiftList)
    .option('--point-gifts <json>', 'point gifts as a JSON array of {name, price, img, enabled}, the whole point gift list to store; replaces the stored point gifts and cannot be combined with --point-amounts', parseGiftList)
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const donateHandler = new DonateHandler(authConfig, serviceConfig);

        await donateHandler.updateConfig({
          channelId: options.channelId,
          cashEnabled: options.cashEnabled,
          giftEnabled: options.giftEnabled,
          amounts: options.amounts,
          payWay: options.payWay,
          pointUnit: options.pointUnit,
          pointAmounts: options.pointAmounts,
          gifts: options.gifts,
          pointGifts: options.pointGifts,
          force: options.force,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  updateCmd.addHelpText('after', `
A call that gives a gift option (--amounts, --cash-enabled, --pay-way, --point-unit,
--point-amounts, --gifts, --point-gifts) replaces the whole gift settings: a list or the
point unit it does not give comes back empty, so give the lists to keep as well.
--gift-enabled alone keeps them, and --gift-enabled is required on every call.
The API turns gift donate on whenever gifts are written and does not keep N in such a
call, so --gift-enabled N is refused together with a gift option: change the gifts with
--gift-enabled Y, then turn gift donate off with a second call that gives --gift-enabled
N alone.
A gift of --gifts or --point-gifts needs name, price and img; enabled is Y when left out.

Examples:
  # Enable gift donate
  $ polyv-live-cli donate config update -c "3151318" --gift-enabled Y

  # Replace the cash gift amounts (the stored point gifts and point unit are emptied)
  $ polyv-live-cli donate config update -c "3151318" --gift-enabled Y --amounts "0.88,6.66,8.88,18.88"

  # Change the gifts and keep gift donate off (two calls)
  $ polyv-live-cli donate config update -c "3151318" --gift-enabled Y --amounts "1,5,10"
  $ polyv-live-cli donate config update -c "3151318" --gift-enabled N

  # Switch gift donate to point payment with its point gifts and unit
  $ polyv-live-cli donate config update -c "3151318" --gift-enabled Y --pay-way POINT --point-unit "积分" --point-amounts "100,500,1000"

  # Switch back to cash payment and keep the point gifts by giving them again
  $ polyv-live-cli donate config update -c "3151318" --gift-enabled Y --pay-way CASH --amounts "1.66,8.88" --point-amounts "100,500,1000"

  # Store cash gifts with their own name, image and price (the point gifts and point unit are emptied)
  $ polyv-live-cli donate config update -c "3151318" --gift-enabled Y --gifts '[{"name":"鲜花","price":1.99,"img":"https://.../flower.png"},{"name":"火箭","price":66,"img":"//s1.videocc.net/default-img/donate/rocket.png","enabled":"N"}]' --force

  # Update all gift donate settings
  $ polyv-live-cli donate config update -c "3151318" --gift-enabled Y --cash-enabled Y --amounts "1,5,10"

Output Formats:
  table       - Formatted table output (default)
  json        - JSON format for programmatic use
`);

  // ========================================
  // donate list (AC #3)
  // ========================================
  const listCmd = donateCmd
    .command('list')
    .description('List donate records')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--start <timestamp>', 'start time (timestamp in milliseconds)', parseInt)
    .requiredOption('--end <timestamp>', 'end time (timestamp in milliseconds)', parseInt)
    .option('--page <number>', 'page number', parseInt)
    .option('--size <number>', 'page size', parseInt)
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const donateHandler = new DonateHandler(authConfig, serviceConfig);

        await donateHandler.listRecords({
          channelId: options.channelId,
          start: options.start,
          end: options.end,
          page: options.page,
          size: options.size,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  listCmd.addHelpText('after', `
Examples:
  # List donate records with time range
  $ polyv-live-cli donate list -c "3151318" --start 1615772426000 --end 1615858826000

  # List with pagination
  $ polyv-live-cli donate list -c "3151318" --start 1615772426000 --end 1615858826000 --page 2 --size 20

  # JSON output
  $ polyv-live-cli donate list -c "3151318" --start 1615772426000 --end 1615858826000 -o json

Note:
  --start and --end require 13-digit millisecond timestamps (e.g., 1615772426000)

Output Formats:
  table       - Formatted table output (default)
  json        - JSON format for programmatic use
`);

  // ========================================
  // donate likes
  // ========================================
  const likesCmd = donateCmd
    .command('likes')
    .description('List like reward records')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .option('--start <timestamp>', 'start time (timestamp in milliseconds)', parseInt)
    .option('--end <timestamp>', 'end time (timestamp in milliseconds)', parseInt)
    .option('--page <number>', 'page number', parseInt)
    .option('--size <number>', 'page size', parseInt)
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const donateHandler = new DonateHandler(authConfig, serviceConfig);

        await donateHandler.listLikes({
          channelId: options.channelId,
          start: options.start,
          end: options.end,
          page: options.page,
          size: options.size,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  likesCmd.addHelpText('after', `
Examples:
  # List like reward records
  $ polyv-live-cli donate likes -c "3151318"

  # List with a time range
  $ polyv-live-cli donate likes -c "3151318" --start 1615772426000 --end 1615858826000

Output Formats:
  table       - Formatted table output (default)
  json        - JSON format for programmatic use
`);
}

// ========================================
// Common helper
// ========================================
async function loadAuthAndServiceConfig(parentOptions: any): Promise<{
  authConfig: AuthConfig;
  serviceConfig: DonateServiceConfig;
}> {
  const authResult = authAdapter.tryGetAuthConfig(parentOptions);
  if (!authResult) {
    throw new Error(authAdapter.getStatusMessage(parentOptions));
  }

  // Load app configuration for service settings (try-catch to handle missing auth in old config)
  let configResult;
  try {
    configResult = await configManager.load({
      cliOptions: parentOptions,
    });
  } catch (error) {
    // If config loading fails due to auth, use defaults for service config
    if (error instanceof Error && error.message.includes('Auth configuration is incomplete')) {
      configResult = {
        config: {
          baseUrl: 'https://api.polyv.net',
          timeout: 30000,
          debug: false
        }
      };
    } else {
      throw error;
    }
  }

  const serviceConfig: DonateServiceConfig = {
    baseUrl: configResult.config.baseUrl,
    timeout: configResult.config.timeout,
    debug: configResult.config.debug,
  };

  return {
    authConfig: authResult.config,
    serviceConfig,
  };
}
