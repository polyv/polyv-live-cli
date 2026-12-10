/**
 * @fileoverview Lottery command definitions for CLI
 * @author Development Team
 * @since 11.5.0
 */

import { Command } from 'commander';
import { LotteryHandler } from '../handlers/lottery.handler';
import { LotteryServiceConfig, LotteryRange, CustomGroupLotteryType, CustomGroupLotterySpecified, LotteryAcceptType, LotteryCondition } from '../types/lottery';
import { configManager } from '../config/manager';
import { authAdapter } from '../config/auth-adapter';
import { logError } from '../utils/errors';
import { AuthConfig } from '../types/auth';
import { OutputFormat } from '../handlers/base.handler';
import { parseJsonArray, parseNumberList, validateYn } from '../utils/api-command';
import { parseLotteryPrizeInfo, validateLotteryAnswerType } from '../utils/lottery-question';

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

export function parsePositiveInteger(value: string): number {
  const parsed = parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error('Value must be a positive integer');
  }
  return parsed;
}

export function parsePositiveNumber(value: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error('Value must be a positive number');
  }
  return parsed;
}

/**
 * Parses a count or a number of minutes: digits only, so `1.5` is refused
 * instead of being cut down to 1 on the way to the API
 * @param value The text typed on the command line
 * @returns The number
 */
export function parseWholeNumber(value: string): number {
  if (!/^\d+$/.test(value)) {
    throw new Error('Value must be a whole number');
  }
  return Number(value);
}

export function parseStringList(value: string): string[] {
  const list = value.split(',').map((item) => item.trim()).filter(Boolean);
  if (list.length === 0) {
    throw new Error('Value must contain at least one item');
  }
  return list;
}

const LOTTERY_RANGES = ['all', 'notWinning', 'customGroup', 'userLabel'];
const CUSTOM_GROUP_LOTTERY_TYPES = ['average', 'random', 'specified'];

export function validateLotteryRange(value: string): LotteryRange {
  if (!LOTTERY_RANGES.includes(value)) {
    throw new Error(`Lottery range must be one of: ${LOTTERY_RANGES.join(', ')}`);
  }
  return value as LotteryRange;
}

export function validateCustomGroupLotteryType(value: string): CustomGroupLotteryType {
  if (!CUSTOM_GROUP_LOTTERY_TYPES.includes(value)) {
    throw new Error(`Custom group lottery type must be one of: ${CUSTOM_GROUP_LOTTERY_TYPES.join(', ')}`);
  }
  return value as CustomGroupLotteryType;
}

const LOTTERY_ACCEPT_TYPES = ['none', 'form', 'link', 'qrCode'];

export function validateLotteryAcceptType(value: string): LotteryAcceptType {
  if (!LOTTERY_ACCEPT_TYPES.includes(value)) {
    throw new Error(`Accept type must be one of: ${LOTTERY_ACCEPT_TYPES.join(', ')}`);
  }
  return value as LotteryAcceptType;
}

const LOTTERY_CONDITIONS = ['none', 'invite', 'duration', 'comment', 'question'];

export function validateLotteryCondition(value: string): LotteryCondition {
  if (!LOTTERY_CONDITIONS.includes(value)) {
    throw new Error(`Lottery condition must be one of: ${LOTTERY_CONDITIONS.join(', ')}`);
  }
  return value as LotteryCondition;
}

/**
 * Parses --custom-group-lottery-specified: a JSON array of { customGroupId, amount }
 * @param value The JSON text
 * @returns The parsed entries
 */
export function parseCustomGroupSpecified(value: string): CustomGroupLotterySpecified[] {
  const parsed = parseJsonArray(value);
  return parsed.map((item, index) => {
    const entry = item as Partial<Record<string, unknown>> | null;
    const customGroupId = Number(entry?.customGroupId);
    const amount = Number(entry?.amount);
    if (!entry || typeof entry !== 'object' || !Number.isInteger(customGroupId) || !Number.isInteger(amount)) {
      throw new Error(`entry ${index + 1} must be an object with integer customGroupId and amount`);
    }
    return { customGroupId, amount };
  });
}

/**
 * Adds the settings that `lottery create` and `lottery update` share: who may
 * enter (lotteryRange) and how winners claim the prize (acceptType). They are
 * checked against each other by the handler, not here.
 * @param command The command to define them on
 * @returns The same command, for chaining
 */
export function withLotteryRangeOptions<T extends Command>(command: T): T {
  return command
    .option('--lottery-range <range>', 'who may enter: all | notWinning | customGroup | userLabel', validateLotteryRange)
    .option('--user-labels <ids>', 'user label IDs as listed by platform label list, comma-separated, up to 10 (requires --lottery-range userLabel)', parseNumberList)
    .option('--custom-group-ids <ids>', 'custom group IDs, comma-separated, up to 10 (requires --lottery-range customGroup)', parseNumberList)
    .option('--custom-group-lottery-type <type>', 'how winners are spread over the groups: average | random | specified', validateCustomGroupLotteryType)
    .option('--custom-group-lottery-amount <number>', 'winners per group (requires --custom-group-lottery-type average)', parsePositiveInteger)
    .option('--custom-group-lottery-specified <json>', 'winners per group as JSON, e.g. [{"customGroupId":10001,"amount":10}] (requires --custom-group-lottery-type specified)', parseCustomGroupSpecified)
    .option('--accept-type <type>', 'how winners claim the prize: none (no claim step) | form | link | qrCode; form for every --type but none when omitted', validateLotteryAcceptType)
    .option('--prize-url <url>', 'claim link (requires --accept-type link)')
    .option('--qr-code <url>', 'claim QR code image URL (requires --accept-type qrCode)')
    .option('--qr-code-tips <text>', 'text shown next to the QR code (requires --accept-type qrCode)') as T;
}

/**
 * Registers lottery-related commands with the CLI program
 * @param program Commander.js program instance
 */
export function registerLotteryCommands(program: Command): void {
  const lotteryCmd = program.command('lottery');
  lotteryCmd.description('Manage live streaming lottery interactions');

  async function withLotteryHandler(action: (handler: LotteryHandler) => Promise<void>): Promise<void> {
    try {
      const parentOptions = program.opts();
      const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);
      await action(new LotteryHandler(authConfig, serviceConfig));
    } catch (error) {
      logError(error instanceof Error ? error : new Error(String(error)));
      process.exit(1);
    }
  }

  // ========================================
  // lottery create (AC #1)
  // ========================================
  const createCmd = withLotteryRangeOptions(
    lotteryCmd
      .command('create')
        .description('Create a lottery activity')
      .requiredOption('-c, --channel-id <id>', 'channel ID')
      .requiredOption('--name <name>', 'lottery activity name')
      .requiredOption('--type <type>', 'lottery condition type (none|invite|duration|comment|question)')
      .requiredOption('--amount <number>', 'number of winners', parseInt)
      .requiredOption('--prize-name <name>', 'prize name')
      .option('--receive-info <json>', 'receive info JSON string')
      .option('--activity-duration <minutes>', 'activity length in minutes, 1-999 (required for invite, duration and comment)', parseWholeNumber)
      .option('--duration <minutes>', 'watch time in minutes, 2-999 (requires --type duration)', parseWholeNumber)
      .option('--invite-num <number>', 'number of invites required (for invite type)', parseWholeNumber)
      .option('--comment <text>', 'comment content, at most 20 characters (requires --type comment)')
      .option('--answer-type <type>', 'how questions reach viewers: pushQuestion (one by one) | autonomyAnswer (the whole set); requires --type question', validateLotteryAnswerType)
      .option('--per-answer-duration <seconds>', 'seconds to answer each question, 1-9999 (required for question type)', parseWholeNumber)
      .option('--prize-info <json>', 'prizes by grade as JSON, e.g. [{"prizeItem":"一等奖","correctAnswerCount":1,"prizeName":"笔记本","acceptType":"form","amount":2}] (required for question type)', parseLotteryPrizeInfo)
      .option('--repeat-win-enabled <Y|N>', 'whether a viewer may win more than once', validateYn)
      .option('--show-winner-code <Y|N>', 'whether winners get a redemption code', validateYn)
      .option('--show-winners <Y|N>', 'whether the winner list is shown', validateYn),
  )
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const lotteryHandler = new LotteryHandler(authConfig, serviceConfig);

        await lotteryHandler.createLottery({
          channelId: options.channelId,
          name: options.name,
          type: options.type,
          amount: options.amount,
          prizeName: options.prizeName,
          receiveInfo: options.receiveInfo,
          activityDuration: options.activityDuration,
          duration: options.duration,
          inviteNum: options.inviteNum,
          comment: options.comment,
          answerType: options.answerType,
          perAnswerDuration: options.perAnswerDuration,
          prizeInfo: options.prizeInfo,
          repeatWinEnabled: options.repeatWinEnabled,
          showWinnerCode: options.showWinnerCode,
          showWinners: options.showWinners,
          lotteryRange: options.lotteryRange,
          userLabels: options.userLabels,
          customGroupIds: options.customGroupIds,
          customGroupLotteryType: options.customGroupLotteryType,
          customGroupLotteryAmount: options.customGroupLotteryAmount,
          customGroupLotterySpecified: options.customGroupLotterySpecified,
          acceptType: options.acceptType,
          prizeUrl: options.prizeUrl,
          qrCode: options.qrCode,
          qrCodeTips: options.qrCodeTips,
          force: options.force,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  createCmd.addHelpText('after', `
Examples:
  # Create unconditional lottery
  $ polyv-live-cli lottery create -c "3151318" --name "New Year Lottery" --type none --amount 3 --prize-name "Gift Pack"

  # Create invite lottery (activity length in minutes)
  $ polyv-live-cli lottery create -c "3151318" --name "Invite Lottery" --type invite --amount 5 --prize-name "Coupon" --activity-duration 30 --invite-num 3

  # Create duration lottery (watch time and activity length in minutes)
  $ polyv-live-cli lottery create -c "3151318" --name "Watch Duration Lottery" --type duration --amount 2 --prize-name "Member Card" --duration 10 --activity-duration 30

  # Create comment lottery (activity length in minutes)
  $ polyv-live-cli lottery create -c "3151318" --name "Comment Lottery" --type comment --amount 3 --prize-name "Gift Pack" --activity-duration 20 --comment "参与抽奖"

  # Only viewers carrying certain labels may enter
  $ polyv-live-cli lottery create -c "3151318" --name "Label Lottery" --type none --amount 3 --prize-name "Gift Pack" --lottery-range userLabel --user-labels 1049,1408

  # Winners claim the prize through a link instead of a form
  $ polyv-live-cli lottery create -c "3151318" --name "Comment Lottery" --type comment --amount 3 --prize-name "Gift Pack" --activity-duration 20 --comment "参与抽奖" --accept-type link --prize-url https://example.com/prize

  # Draw a set number of winners from each custom group
  $ polyv-live-cli lottery create -c "3151318" --name "Group Lottery" --type none --amount 30 --prize-name "Gift Pack" --lottery-range customGroup --custom-group-ids 10001,10002 --custom-group-lottery-type specified --custom-group-lottery-specified '[{"customGroupId":10001,"amount":10},{"customGroupId":10002,"amount":20}]'

  # Set the switches: repeat wins on, redemption codes and the winner list off
  $ polyv-live-cli lottery create -c "3151318" --name "Watch Duration Lottery" --type duration --duration 10 --activity-duration 30 --amount 5 --prize-name "Gift Pack" --repeat-win-enabled Y --show-winner-code N --show-winners N

  # Give the answer settings of a question lottery (refused until the channel has a question template: no public API creates one, and there is no option for its ID)
  $ polyv-live-cli lottery create -c "3151318" --name "Question Lottery" --type question --amount 2 --prize-name "Notebook" --per-answer-duration 5 --prize-info '[{"prizeItem":"一等奖","correctAnswerCount":1,"prizeName":"Notebook","acceptType":"form","amount":2}]'

Output Formats:
  table       - Formatted table output (default)
  json        - JSON format for programmatic use
`);

  // ========================================
  // lottery list (AC #2)
  // ========================================
  const listCmd = lotteryCmd
    .command('list')
    .description('List lottery activities')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .option('--page <number>', 'page number', parseInt)
    .option('--size <number>', 'page size', parseInt)
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const lotteryHandler = new LotteryHandler(authConfig, serviceConfig);

        await lotteryHandler.listLottery({
          channelId: options.channelId,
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
  # List all lottery activities
  $ polyv-live-cli lottery list -c "3151318"

  # List with pagination
  $ polyv-live-cli lottery list -c "3151318" --page 1 --size 20

  # JSON output
  $ polyv-live-cli lottery list -c "3151318" -o json

Output Formats:
  table       - Formatted table output (default)
  json        - JSON format for programmatic use
`);

  // ========================================
  // lottery get (AC #3)
  // ========================================
  const getCmd = lotteryCmd
    .command('get')
    .description('Get lottery activity details')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--id <id>', 'lottery activity ID')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const lotteryHandler = new LotteryHandler(authConfig, serviceConfig);

        await lotteryHandler.getLottery({
          channelId: options.channelId,
          id: options.id,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  getCmd.addHelpText('after', `
Examples:
  # Get lottery activity details
  $ polyv-live-cli lottery get -c "3151318" --id 20521

  # JSON output
  $ polyv-live-cli lottery get -c "3151318" --id 20521 -o json

Output Formats:
  table       - Formatted table output (default)
  json        - JSON format for programmatic use
`);

  // ========================================
  // lottery update (AC #4)
  // ========================================
  const updateCmd = withLotteryRangeOptions(
    lotteryCmd
      .command('update')
      .description('Update lottery activity')
      .requiredOption('-c, --channel-id <id>', 'channel ID')
      .requiredOption('--id <id>', 'lottery activity ID')
      .option('--name <name>', 'new lottery activity name')
      .option('--amount <number>', 'new number of winners', parseInt)
      .option('--prize-name <name>', 'new prize name')
      .option('--type <type>', 'new participation condition: none | invite | duration | comment | question', validateLotteryCondition)
      .option('--comment <text>', 'comment that enters the lottery, at most 20 characters (requires --type comment)')
      .option('--activity-duration <minutes>', 'activity length in minutes, 1-999; a lottery with a condition other than none needs one', parseWholeNumber)
      .option('--invite-num <number>', 'number of friends a viewer must invite (requires --type invite)', parseWholeNumber)
      .option('--duration <minutes>', 'watch time in minutes, 2-999 (requires --type duration)', parseWholeNumber)
      .option('--repeat-win-enabled <Y|N>', 'whether a viewer may win more than once', validateYn)
      .option('--show-winner-code <Y|N>', 'whether winners get a redemption code', validateYn)
      .option('--show-winners <Y|N>', 'whether the winner list is shown', validateYn),
  )
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const lotteryHandler = new LotteryHandler(authConfig, serviceConfig);

        await lotteryHandler.updateLottery({
          channelId: options.channelId,
          id: options.id,
          name: options.name,
          amount: options.amount,
          prizeName: options.prizeName,
          type: options.type,
          comment: options.comment,
          activityDuration: options.activityDuration,
          inviteNum: options.inviteNum,
          duration: options.duration,
          repeatWinEnabled: options.repeatWinEnabled,
          showWinnerCode: options.showWinnerCode,
          showWinners: options.showWinners,
          lotteryRange: options.lotteryRange,
          userLabels: options.userLabels,
          customGroupIds: options.customGroupIds,
          customGroupLotteryType: options.customGroupLotteryType,
          customGroupLotteryAmount: options.customGroupLotteryAmount,
          customGroupLotterySpecified: options.customGroupLotterySpecified,
          acceptType: options.acceptType,
          prizeUrl: options.prizeUrl,
          qrCode: options.qrCode,
          qrCodeTips: options.qrCodeTips,
          force: options.force,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  updateCmd.addHelpText('after', `
Examples:
  # Update lottery activity
  $ polyv-live-cli lottery update -c "3151318" --id 20521 --amount 5

  # Update with new name and prize
  $ polyv-live-cli lottery update -c "3151318" --id 20521 --name "Updated Lottery" --prize-name "New Prize"

  # Let everybody enter; the range options replace the range as a whole
  $ polyv-live-cli lottery update -c "3151318" --id 20521 --lottery-range all

  # Drop the claim step; the accept options replace the claim settings as a whole
  $ polyv-live-cli lottery update -c "3151318" --id 20521 --accept-type none

  # Change the participation condition to a comment; the activity length is in minutes
  $ polyv-live-cli lottery update -c "3151318" --id 20521 --type comment --comment "参与抽奖" --activity-duration 20

  # Change only the comment, or only the activity length
  $ polyv-live-cli lottery update -c "3151318" --id 20521 --comment "666"
  $ polyv-live-cli lottery update -c "3151318" --id 20521 --activity-duration 30

  # Change the condition to inviting friends, or to a watch time given in minutes
  $ polyv-live-cli lottery update -c "3151318" --id 20521 --type invite --invite-num 2
  $ polyv-live-cli lottery update -c "3151318" --id 20521 --type duration --duration 5 --activity-duration 15

  # Turn the switches: repeat wins on, redemption codes and the winner list off
  $ polyv-live-cli lottery update -c "3151318" --id 20521 --repeat-win-enabled Y --show-winner-code N --show-winners N

Output Formats:
  table       - Formatted table output (default)
  json        - JSON format for programmatic use
`);

  // ========================================
  // lottery delete (AC #5)
  // ========================================
  const deleteCmd = lotteryCmd
    .command('delete')
    .description('Delete lottery activity')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--id <id>', 'lottery activity ID')
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const lotteryHandler = new LotteryHandler(authConfig, serviceConfig);

        await lotteryHandler.deleteLottery({
          channelId: options.channelId,
          id: options.id,
          force: options.force,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  deleteCmd.addHelpText('after', `
Examples:
  # Delete lottery activity
  $ polyv-live-cli lottery delete -c "3151318" --id 20521

Output Formats:
  table       - Formatted table output (default)
  json        - JSON format for programmatic use
`);

  // ========================================
  // lottery winners (AC #6)
  // ========================================
  const winnersCmd = lotteryCmd
    .command('winners')
    .description('Get winner list for a lottery')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--lottery-id <id>', 'lottery ID')
    .option('--viewer-id <id>', 'viewer ID for viewer-specific winner lookup')
    .option('--page <number>', 'page number', parseInt)
    .option('--limit <number>', 'items per page', parseInt)
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const lotteryHandler = new LotteryHandler(authConfig, serviceConfig);

        await lotteryHandler.getWinners({
          channelId: options.channelId,
          lotteryId: options.lotteryId,
          viewerId: options.viewerId,
          page: options.page,
          limit: options.limit,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  winnersCmd.addHelpText('after', `
Examples:
  # Get winner list
  $ polyv-live-cli lottery winners -c "3151318" --lottery-id "fv3mao43u6"

  # Get with pagination
  $ polyv-live-cli lottery winners -c "3151318" --lottery-id "fv3mao43u6" --page 1 --limit 20

  # Query a specific viewer winner record
  $ polyv-live-cli lottery winners -c "3151318" --lottery-id "fv3mao43u6" --viewer-id "viewer-1"

Output Formats:
  table       - Formatted table output (default)
  json        - JSON format for programmatic use
`);

  // ========================================
  // lottery records (AC #7)
  // ========================================
  const recordsCmd = lotteryCmd
    .command('records')
    .description('Get lottery activity records')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--start-time <timestamp>', 'start time (timestamp in milliseconds)', parseInt)
    .requiredOption('--end-time <timestamp>', 'end time (timestamp in milliseconds)', parseInt)
    .option('--session-id <id>', 'session ID filter')
    .option('--page <number>', 'page number', parseInt)
    .option('--limit <number>', 'items per page', parseInt)
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const lotteryHandler = new LotteryHandler(authConfig, serviceConfig);

        await lotteryHandler.getRecords({
          channelId: options.channelId,
          startTime: options.startTime,
          endTime: options.endTime,
          sessionId: options.sessionId,
          page: options.page,
          limit: options.limit,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  recordsCmd.addHelpText('after', `
Examples:
  # Get lottery records
  $ polyv-live-cli lottery records -c "3151318" --start-time 1615772426000 --end-time 1615773566000

  # Get records with time range
  $ polyv-live-cli lottery records -c "3151318" --start-time 1615772426000 --end-time 1615773566000

  # Get records by session ID
  $ polyv-live-cli lottery records -c "3151318" --start-time 1615772426000 --end-time 1615773566000 --session-id "fwly13xczv"

Output Formats:
  table       - Formatted table output (default)
  json        - JSON format for programmatic use
`);

  // ========================================
  // lottery legacy-records
  // ========================================
  const legacyRecordsCmd = lotteryCmd
    .command('legacy-records')
    .description('Get legacy V3 lottery records for a single channel')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--start-time <timestamp>', 'start time (timestamp in milliseconds)', parsePositiveNumber)
    .requiredOption('--end-time <timestamp>', 'end time (timestamp in milliseconds)', parsePositiveNumber)
    .option('--session-id <id>', 'session ID filter')
    .option('--page <number>', 'page number', parsePositiveInteger)
    .option('--limit <number>', 'items per page', parsePositiveInteger)
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const lotteryHandler = new LotteryHandler(authConfig, serviceConfig);

        await lotteryHandler.getLegacyRecords({
          channelId: options.channelId,
          startTime: options.startTime,
          endTime: options.endTime,
          sessionId: options.sessionId,
          page: options.page,
          limit: options.limit,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  legacyRecordsCmd.addHelpText('after', `
Examples:
  # Get legacy V3 lottery records for a single channel
  $ polyv-live-cli lottery legacy-records -c "3151318" --start-time 1704067200000 --end-time 1706745599000
`);

  // ========================================
  // lottery channel-records
  // ========================================
  const channelRecordsCmd = lotteryCmd
    .command('channel-records')
    .description('Get lottery records across channels')
    .requiredOption('--channel-ids <ids>', 'comma-separated channel IDs', parseStringList)
    .requiredOption('--start-time <timestamp>', 'start time (timestamp in milliseconds)', parsePositiveNumber)
    .requiredOption('--end-time <timestamp>', 'end time (timestamp in milliseconds)', parsePositiveNumber)
    .option('--session-id <id>', 'session ID filter')
    .option('--page <number>', 'page number', parsePositiveInteger)
    .option('--limit <number>', 'items per page', parsePositiveInteger)
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const lotteryHandler = new LotteryHandler(authConfig, serviceConfig);

        await lotteryHandler.getChannelRecords({
          channelIds: options.channelIds,
          startTime: options.startTime,
          endTime: options.endTime,
          sessionId: options.sessionId,
          page: options.page,
          limit: options.limit,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  channelRecordsCmd.addHelpText('after', `
Examples:
  # Get lottery records across channels
  $ polyv-live-cli lottery channel-records --channel-ids "3151318,3151319" --start-time 1704067200000 --end-time 1706745599000
`);

  // ========================================
  // lottery download-winners
  // ========================================
  const downloadWinnersCmd = lotteryCmd
    .command('download-winners')
    .description('Download lottery winner details')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--lottery-id <id>', 'lottery ID')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const lotteryHandler = new LotteryHandler(authConfig, serviceConfig);

        await lotteryHandler.downloadWinners({
          channelId: options.channelId,
          lotteryId: options.lotteryId,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  downloadWinnersCmd.addHelpText('after', `
Examples:
  # Download winner details
  $ polyv-live-cli lottery download-winners -c "3151318" --lottery-id "fv3mao43u6" -o json
`);

  // ========================================
  // lottery receive-info
  // ========================================
  const receiveInfoCmd = lotteryCmd
    .command('receive-info')
    .description('Add winner receive information')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--lottery-id <id>', 'lottery ID')
    .requiredOption('--winner-code <code>', 'winner code')
    .requiredOption('--viewer-id <id>', 'viewer ID')
    .option('--receive-info <json>', 'receive information JSON object or array')
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(async (options) => {
      try {
        const parentOptions = program.opts();
        const { authConfig, serviceConfig } = await loadAuthAndServiceConfig(parentOptions);

        const lotteryHandler = new LotteryHandler(authConfig, serviceConfig);

        await lotteryHandler.addReceiveInfo({
          channelId: options.channelId,
          lotteryId: options.lotteryId,
          winnerCode: options.winnerCode,
          viewerId: options.viewerId,
          receiveInfo: options.receiveInfo,
          force: options.force,
          output: options.output,
        });
      } catch (error) {
        logError(error instanceof Error ? error : new Error(String(error)));
        process.exit(1);
      }
    });

  receiveInfoCmd.addHelpText('after', `
Examples:
  # Add winner receive information
  $ polyv-live-cli lottery receive-info -c "3151318" --lottery-id "fv3mao43u6" --viewer-id "viewer-1" --winner-code "ABC123" --receive-info '{"name":"Nick","phone":"13800000000"}' --force
`);

  const waitCmd = lotteryCmd
    .command('wait')
    .description('Manage condition lottery wait schedules');

  waitCmd
    .command('create')
    .description('Create a waiting draw schedule for a condition lottery')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--id <id>', 'lottery activity ID')
    .requiredOption('--lottery-time <timestamp>', 'lottery time (timestamp in milliseconds)', parsePositiveNumber)
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withLotteryHandler((handler) => handler.createWaitLottery({
      channelId: options.channelId,
      id: options.id,
      lotteryTime: options.lotteryTime,
      force: options.force,
      output: options.output,
    })));

  const groupCmd = lotteryCmd
    .command('group')
    .description('Manage lottery viewer whitelist groups');

  groupCmd
    .command('list')
    .description('List lottery viewer whitelist groups')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .option('--page <number>', 'page number', parsePositiveInteger)
    .option('--size <number>', 'page size', parsePositiveInteger)
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withLotteryHandler((handler) => handler.listViewerGroups({
      channelId: options.channelId,
      page: options.page,
      size: options.size,
      output: options.output,
    })));

  groupCmd
    .command('create')
    .description('Create a lottery viewer whitelist group')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--title <title>', 'group title, at most 15 characters')
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withLotteryHandler((handler) => handler.createViewerGroup({
      channelId: options.channelId,
      title: options.title,
      force: options.force,
      output: options.output,
    })));

  groupCmd
    .command('update')
    .description('Update a lottery viewer whitelist group')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--id <id>', 'group ID')
    .requiredOption('--title <title>', 'new group title, at most 15 characters')
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withLotteryHandler((handler) => handler.updateViewerGroup({
      channelId: options.channelId,
      id: options.id,
      title: options.title,
      force: options.force,
      output: options.output,
    })));

  groupCmd
    .command('delete')
    .description('Delete a lottery viewer whitelist group')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--id <id>', 'group ID')
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withLotteryHandler((handler) => handler.deleteViewerGroup({
      channelId: options.channelId,
      id: options.id,
      force: options.force,
      output: options.output,
    })));

  const groupViewerCmd = lotteryCmd
    .command('group-viewer')
    .description('Manage lottery viewer whitelist group members');

  groupViewerCmd
    .command('list')
    .description('List viewers in a lottery viewer group')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--group-id <id>', 'group ID')
    .option('--page <number>', 'page number', parsePositiveInteger)
    .option('--size <number>', 'page size', parsePositiveInteger)
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withLotteryHandler((handler) => handler.listGroupViewers({
      channelId: options.channelId,
      groupId: options.groupId,
      page: options.page,
      size: options.size,
      output: options.output,
    })));

  groupViewerCmd
    .command('add')
    .description('Add viewers to a lottery viewer group')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--group-id <id>', 'group ID')
    .requiredOption('--viewer-ids <ids>', 'comma-separated viewer IDs', parseStringList)
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withLotteryHandler((handler) => handler.createGroupViewers({
      channelId: options.channelId,
      groupId: options.groupId,
      viewerIds: options.viewerIds,
      force: options.force,
      output: options.output,
    })));

  groupViewerCmd
    .command('add-names')
    .description('Add viewers with names to a lottery viewer group')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--group-id <id>', 'group ID')
    .requiredOption('--viewer-names <json>', 'JSON array of {viewerId,viewerName}', parseJsonArray)
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withLotteryHandler((handler) => handler.createGroupViewerNames({
      channelId: options.channelId,
      groupId: options.groupId,
      viewerNames: options.viewerNames,
      force: options.force,
      output: options.output,
    })));

  groupViewerCmd
    .command('delete')
    .description('Delete viewers from a lottery viewer group')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--group-id <id>', 'group ID')
    .requiredOption('--ids <ids>', 'comma-separated group viewer record IDs', parseNumberList)
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withLotteryHandler((handler) => handler.deleteGroupViewers({
      channelId: options.channelId,
      groupId: options.groupId,
      ids: options.ids,
      force: options.force,
      output: options.output,
    })));

  const blacklistCmd = lotteryCmd
    .command('blacklist')
    .description('Manage lottery viewer blacklist');

  blacklistCmd
    .command('list')
    .description('List lottery viewer blacklist')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .option('--page <number>', 'page number', parsePositiveInteger)
    .option('--size <number>', 'page size', parsePositiveInteger)
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withLotteryHandler((handler) => handler.listBlacklistViewers({
      channelId: options.channelId,
      page: options.page,
      size: options.size,
      output: options.output,
    })));

  blacklistCmd
    .command('add')
    .description('Add viewers to lottery blacklist')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--viewer-ids <ids>', 'comma-separated viewer IDs', parseStringList)
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withLotteryHandler((handler) => handler.createBlacklistViewers({
      channelId: options.channelId,
      viewerIds: options.viewerIds,
      force: options.force,
      output: options.output,
    })));

  blacklistCmd
    .command('delete')
    .description('Delete viewers from lottery blacklist')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--ids <ids>', 'comma-separated blacklist record IDs', parseNumberList)
    .option('-f, --force', 'skip confirmation prompt')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withLotteryHandler((handler) => handler.deleteBlacklistViewers({
      channelId: options.channelId,
      ids: options.ids,
      force: options.force,
      output: options.output,
    })));

  const luckyBagCmd = lotteryCmd
    .command('lucky-bag')
    .description('Manage lucky bag lottery data');

  luckyBagCmd
    .command('winners')
    .description('List lucky bag winners')
    .requiredOption('--activity-id <id>', 'lucky bag activity ID')
    .option('--session-id <id>', 'live session ID')
    .option('--page <number>', 'page number', parsePositiveInteger)
    .option('--size <number>', 'page size', parsePositiveInteger)
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withLotteryHandler((handler) => handler.listLuckyBagWinners({
      activityId: options.activityId,
      sessionId: options.sessionId,
      page: options.page,
      size: options.size,
      output: options.output,
    })));
}

// ========================================
// Common helper
// ========================================
async function loadAuthAndServiceConfig(parentOptions: any): Promise<{
  authConfig: AuthConfig;
  serviceConfig: LotteryServiceConfig;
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

  const serviceConfig: LotteryServiceConfig = {
    baseUrl: configResult.config.baseUrl,
    timeout: configResult.config.timeout,
    debug: configResult.config.debug,
  };

  return {
    authConfig: authResult.config,
    serviceConfig,
  };
}
