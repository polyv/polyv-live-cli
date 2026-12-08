/**
 * @fileoverview Unit tests for channel follow update
 */

import { Command } from 'commander';
import { registerChannelCommands } from './channel.commands';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';

jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../handlers/viewer.handler');
jest.mock('../handlers/channel.handler', () => ({
  ChannelHandler: jest.fn().mockImplementation(() => ({ updateChannelsFollow: mockUpdateChannelsFollow })),
}));

const mockUpdateChannelsFollow = jest.fn();

// Runs `channel follow update` with the arguments and returns the error commander exits with, or null when the action ran.
async function runFollowUpdate(args: string[]): Promise<{ code: string; message: string } | null> {
  const program = new Command();
  // A subcommand inherits the exit callback when it is registered, so this comes first.
  program.exitOverride();
  registerChannelCommands(program);
  let error: { code: string; message: string } | null = null;
  try {
    await program.parseAsync(['node', 'cli', 'channel', 'follow', 'update', ...args]);
  } catch (err) {
    error = { code: (err as { code?: string }).code ?? '', message: (err as Error).message };
  }
  return error;
}

describe('channel follow update', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpdateChannelsFollow.mockResolvedValue(undefined);
    (authAdapter.tryGetAuthConfig as jest.Mock).mockReturnValue({
      config: { appId: 'test-app-id', appSecret: 'test-app-secret', userId: 'test-user-id' },
      source: 'test',
      accountName: 'test-account',
    });
    (configManager.load as jest.Mock).mockResolvedValue({
      config: { baseUrl: 'https://api.polyv.net', timeout: 30000, maxRetries: 3, debug: false },
    });
  });

  it('hands the entry text and both popup texts to the handler', async () => {
    const args = [
      '--channel-ids', '8961051,8961052',
      '--qr-code-url', 'https://example.test/qr.png',
      '--entrance-text', '关注有礼',
      '--tips', '点一下关注公众号',
      '--pc-follow-tips', '扫码点关注',
      '--force',
      '--output', 'json',
    ];

    expect(await runFollowUpdate(args)).toBeNull();

    expect(mockUpdateChannelsFollow).toHaveBeenCalledTimes(1);
    expect(mockUpdateChannelsFollow).toHaveBeenCalledWith({
      channelIds: ['8961051', '8961052'],
      qrCodeUrl: 'https://example.test/qr.png',
      entranceText: '关注有礼',
      tips: '点一下关注公众号',
      pcFollowTips: '扫码点关注',
      force: true,
      output: 'json',
    });
  });

  it('requires the QR code image and does not reach the handler without it', async () => {
    const error = await runFollowUpdate(['--channel-ids', '8961051', '--entrance-text', '', '--force', '--output', 'json']);

    expect(error?.code).toBe('commander.missingMandatoryOptionValue');
    expect(error?.message).toBe("error: required option '--qr-code-url <url>' not specified");
    expect(mockUpdateChannelsFollow).not.toHaveBeenCalled();
  });

  it('states the length limit and the empty rule of the three texts in --help', async () => {
    const program = new Command();
    registerChannelCommands(program);
    const command = program.commands.find((cmd) => cmd.name() === 'channel')
      ?.commands.find((cmd) => cmd.name() === 'follow')
      ?.commands.find((cmd) => cmd.name() === 'update');
    const help = (command?.helpInformation() ?? '').replace(/\s+/g, ' ');

    expect(help).toContain('--entrance-text <text> entry text, at most 8 characters (cannot be empty; omit to keep the current one)');
    expect(help).toContain('--tips <text> mobile popup tips, at most 30 characters (cannot be empty; omit to keep the current one)');
    expect(help).toContain('--pc-follow-tips <text> PC popup tips, at most 30 characters (cannot be empty; omit to keep the current one)');
    expect(help).toContain('--qr-code-url <url> QR code image URL (required on every call; repeat the stored one to change only other items)');
  });
});
