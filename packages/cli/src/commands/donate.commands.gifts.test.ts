/**
 * @fileoverview Unit tests for the gift list options of donate config update
 */

import { Command } from 'commander';
import { registerDonateCommands, parseGiftList } from './donate.commands';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';

jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../handlers/donate.handler', () => ({
  DonateHandler: jest.fn().mockImplementation(() => ({ updateConfig: mockUpdateConfig })),
}));

const mockUpdateConfig = jest.fn();

const IMG = 'https://liveimages.videocc.net/uploaded/images/2026/12/flower.png';

// Runs `donate config update` with the arguments and returns the error commander exits with, or null when the action ran.
async function runUpdate(args: string[]): Promise<{ code: string; message: string } | null> {
  const program = new Command();
  // A subcommand inherits the exit callback when it is registered, so this comes first.
  program.exitOverride();
  registerDonateCommands(program);
  let error: { code: string; message: string } | null = null;
  try {
    await program.parseAsync(['node', 'cli', 'donate', 'config', 'update', ...args]);
  } catch (err) {
    error = { code: (err as { code?: string }).code ?? '', message: (err as Error).message };
  }
  return error;
}

describe('donate config update --gifts and --point-gifts', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpdateConfig.mockResolvedValue(undefined);
    (authAdapter.tryGetAuthConfig as jest.Mock).mockReturnValue({
      config: { appId: 'test-app-id', appSecret: 'test-app-secret', userId: 'test-user-id' },
      source: 'test',
      accountName: 'test-account',
    });
    (configManager.load as jest.Mock).mockResolvedValue({
      config: { baseUrl: 'https://api.polyv.net', timeout: 30000, maxRetries: 3, debug: false },
    });
  });

  it('parseGiftList takes a JSON array, as typed, and refuses what is not one', () => {
    const gifts = [{ name: '鲜花', price: 1.99, img: IMG, enabled: 'Y' }];
    expect(parseGiftList(JSON.stringify(gifts))).toEqual(gifts);
    expect(parseGiftList('[]')).toEqual([]);

    expect(() => parseGiftList('{"name":"鲜花"}')).toThrow('Value must be a JSON array of gifts');
    expect(() => parseGiftList('鲜花')).toThrow('Value must be a JSON array of gifts');
    expect(() => parseGiftList('')).toThrow('Value must be a JSON array of gifts');
  });

  it('hands both gift lists to the handler as typed', async () => {
    const gifts = [{ name: '鲜花', price: 1.99, img: IMG }];
    const pointGifts = [{ name: '咖啡', price: 5, img: IMG, enabled: 'N' }];

    expect(await runUpdate([
      '--channel-id', '3151318',
      '--gift-enabled', 'Y',
      '--gifts', JSON.stringify(gifts),
      '--point-unit', '积分',
      '--point-gifts', JSON.stringify(pointGifts),
      '--force',
      '--output', 'json',
    ])).toBeNull();

    expect(mockUpdateConfig).toHaveBeenCalledTimes(1);
    expect(mockUpdateConfig).toHaveBeenCalledWith({
      channelId: '3151318',
      cashEnabled: undefined,
      giftEnabled: 'Y',
      amounts: undefined,
      payWay: undefined,
      pointUnit: '积分',
      pointAmounts: undefined,
      gifts,
      pointGifts,
      force: true,
      output: 'json',
    });
  });

  it('refuses a value that is not a JSON array before the handler', async () => {
    const error = await runUpdate(['--channel-id', '3151318', '--gift-enabled', 'Y', '--gifts', '{"name":"鲜花"}', '--force', '--output', 'json']);

    expect(error?.code).toBe('commander.invalidArgument');
    expect(error?.message).toBe("error: option '--gifts <json>' argument '{\"name\":\"鲜花\"}' is invalid. Value must be a JSON array of gifts");
    expect(mockUpdateConfig).not.toHaveBeenCalled();
  });

  it('states the gift list rules in --help', () => {
    const program = new Command();
    program.exitOverride();
    registerDonateCommands(program);
    const command = program.commands.find((cmd) => cmd.name() === 'donate')
      ?.commands.find((cmd) => cmd.name() === 'config')
      ?.commands.find((cmd) => cmd.name() === 'update');
    // --help prints the options and the text added with addHelpText('after'), then exits
    const write = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    try {
      command?.help();
    } catch {
      // exitOverride: the exit after help is a commander error
    }
    const help = write.mock.calls.map((call) => String(call[0])).join('').replace(/\s+/g, ' ');
    write.mockRestore();

    expect(help).toContain('--gifts <json> cash gifts as a JSON array of {name, price, img, enabled}, the whole cash gift list to store; replaces the stored cash gifts and cannot be combined with --amounts');
    expect(help).toContain('--point-gifts <json> point gifts as a JSON array of {name, price, img, enabled}, the whole point gift list to store; replaces the stored point gifts and cannot be combined with --point-amounts');
    expect(help).toContain('(--amounts, --cash-enabled, --pay-way, --point-unit, --point-amounts, --gifts, --point-gifts) replaces the whole gift settings');
    expect(help).toContain('A gift of --gifts or --point-gifts needs name, price and img; enabled is Y when left out.');
    expect(help).toContain(`--gift-enabled Y --gifts '[{"name":"鲜花","price":1.99,"img":"https://.../flower.png"}`);
  });
});
