/**
 * @fileoverview Unit tests for channel role batch-create
 */

import { Command } from 'commander';
import { registerChannelCommands } from './channel.commands';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';

jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../handlers/viewer.handler');
jest.mock('../handlers/channel.handler', () => ({
  ChannelHandler: jest.fn().mockImplementation(() => ({ batchCreateRoleAccounts: mockBatchCreate })),
}));

const mockBatchCreate = jest.fn();

// Runs `channel role batch-create` with the arguments and returns the error commander exits with, or null when the action ran.
async function runBatchCreate(args: string[]): Promise<{ code: string; message: string } | null> {
  const program = new Command();
  // A subcommand inherits the exit callback when it is registered, so this comes first.
  program.exitOverride();
  registerChannelCommands(program);
  let error: { code: string; message: string } | null = null;
  try {
    await program.parseAsync(['node', 'cli', 'channel', 'role', 'batch-create', ...args]);
  } catch (err) {
    error = { code: (err as { code?: string }).code ?? '', message: (err as Error).message };
  }
  return error;
}

const ACCOUNTS = '[{"role":"Guest","nickname":"甲"},{"role":"Guest","nickname":"乙"}]';
const PARSED_ACCOUNTS = [
  { role: 'Guest', nickname: '甲' },
  { role: 'Guest', nickname: '乙' }
];

describe('channel role batch-create', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockBatchCreate.mockResolvedValue(undefined);
    (authAdapter.tryGetAuthConfig as jest.Mock).mockReturnValue({
      config: { appId: 'test-app-id', appSecret: 'test-app-secret', userId: 'test-user-id' },
      source: 'test',
      accountName: 'test-account',
    });
    (configManager.load as jest.Mock).mockResolvedValue({
      config: { baseUrl: 'https://api.polyv.net', timeout: 30000, maxRetries: 3, debug: false },
    });
  });

  it('hands the channel, the parsed accounts and the switch to the handler', async () => {
    expect(
      await runBatchCreate([
        '--channel-id', '8961047',
        '--accounts-json', ACCOUNTS,
        '--chat-when-banned-enabled', 'N',
        '--force',
        '--output', 'json',
      ])
    ).toBeNull();

    expect(mockBatchCreate).toHaveBeenCalledTimes(1);
    expect(mockBatchCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        channelId: '8961047',
        accounts: PARSED_ACCOUNTS,
        chatWhenBannedEnabled: 'N',
        force: true,
        output: 'json',
      })
    );
  });

  it('leaves the switch unset when the option is not given', async () => {
    expect(await runBatchCreate(['--channel-id', '8961047', '--accounts-json', ACCOUNTS, '--force', '--output', 'json'])).toBeNull();

    const handed = mockBatchCreate.mock.calls[0][0] as Record<string, unknown>;
    expect(handed).toEqual(expect.objectContaining({ channelId: '8961047', accounts: PARSED_ACCOUNTS }));
    expect('chatWhenBannedEnabled' in handed).toBe(false);
  });

  it('refuses a switch value other than Y or N before the handler', async () => {
    const error = await runBatchCreate([
      '--channel-id', '8961047',
      '--accounts-json', ACCOUNTS,
      '--chat-when-banned-enabled', 'X',
      '--force',
      '--output', 'json',
    ]);

    expect(error?.message).toBe('Invalid value. Must be Y or N');
    expect(mockBatchCreate).not.toHaveBeenCalled();
  });

  it('refuses accounts that are not a JSON array before the handler', async () => {
    const error = await runBatchCreate(['--channel-id', '8961047', '--accounts-json', '{"role":"Guest"}', '--force', '--output', 'json']);

    expect(error?.message).toBe('value must be a JSON array');
    expect(mockBatchCreate).not.toHaveBeenCalled();
  });
});
