/**
 * @fileoverview Unit tests for the pay way options of donate config update
 */

import { Command } from 'commander';
import { registerDonateCommands, parsePayWay } from './donate.commands';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';

jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../handlers/donate.handler', () => ({
  DonateHandler: jest.fn().mockImplementation(() => ({ updateConfig: mockUpdateConfig })),
}));

const mockUpdateConfig = jest.fn();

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

describe('donate config update --pay-way', () => {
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

  it('parsePayWay takes CASH and POINT in any case and refuses anything else', () => {
    expect(parsePayWay('CASH')).toBe('CASH');
    expect(parsePayWay('point')).toBe('POINT');
    expect(parsePayWay(' Cash ')).toBe('CASH');

    expect(() => parsePayWay('maybe')).toThrow('Value must be "CASH" or "POINT"');
    expect(() => parsePayWay('')).toThrow('Value must be "CASH" or "POINT"');
  });

  it('hands the pay way, the point unit and the point amounts to the handler', async () => {
    const args = ['--channel-id', '3151318', '--gift-enabled', 'Y', '--pay-way', 'point', '--point-unit', '积分', '--point-amounts', '100,500', '--force', '--output', 'json'];

    expect(await runUpdate(args)).toBeNull();

    expect(mockUpdateConfig).toHaveBeenCalledTimes(1);
    expect(mockUpdateConfig).toHaveBeenCalledWith({
      channelId: '3151318',
      cashEnabled: undefined,
      giftEnabled: 'Y',
      amounts: undefined,
      payWay: 'POINT',
      pointUnit: '积分',
      pointAmounts: '100,500',
      force: true,
      output: 'json',
    });
  });

  it('refuses a pay way outside CASH and POINT before the handler', async () => {
    const error = await runUpdate(['--channel-id', '3151318', '--pay-way', 'maybe', '--point-amounts', '100', '--force', '--output', 'json']);

    expect(error?.code).toBe('commander.invalidArgument');
    expect(error?.message).toBe("error: option '--pay-way <CASH|POINT>' argument 'maybe' is invalid. Value must be \"CASH\" or \"POINT\"");
    expect(mockUpdateConfig).not.toHaveBeenCalled();
  });

  it('states the replace rule in --help', () => {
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

    expect(help).toContain('replaces the whole gift settings');
    expect(help).toContain('--pay-way <CASH|POINT> pay way of gift donate (CASH or POINT); it needs at least one gift of that kind');
    expect(help).toContain('one point gift per amount, replaces the stored point gifts');
    expect(help).toContain('--gift-enabled <Y|N> gift donate switch (Y/N); required on every call: Y turns it on, N keeps it off; N cannot be combined with a gift option');
    expect(help).toContain('--gift-enabled is required on every call');
    expect(help).toContain('--gift-enabled N is refused together with a gift option');
    expect(help).toContain('--gift-enabled Y --amounts "1,5,10" $ polyv-live-cli donate config update -c "3151318" --gift-enabled N');
  });
});
