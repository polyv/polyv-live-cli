/**
 * @fileoverview Unit tests for channel start-url
 */

import { Command } from 'commander';
import { registerChannelCommands } from './channel.commands';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';

jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../handlers/viewer.handler');
jest.mock('../handlers/channel.handler', () => ({
  ChannelHandler: jest.fn().mockImplementation(() => ({ getStartUrl: mockGetStartUrl })),
}));

const mockGetStartUrl = jest.fn();

// Runs `channel start-url` with the arguments and returns the error commander exits with, or null when the action ran.
async function runStartUrl(args: string[]): Promise<{ code: string; message: string } | null> {
  const program = new Command();
  // A subcommand inherits the exit callback when it is registered, so this comes first.
  program.exitOverride();
  registerChannelCommands(program);
  let error: { code: string; message: string } | null = null;
  try {
    await program.parseAsync(['node', 'cli', 'channel', 'start-url', ...args]);
  } catch (err) {
    error = { code: (err as { code?: string }).code ?? '', message: (err as Error).message };
  }
  return error;
}

describe('channel start-url', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetStartUrl.mockResolvedValue(undefined);
    (authAdapter.tryGetAuthConfig as jest.Mock).mockReturnValue({
      config: { appId: 'test-app-id', appSecret: 'test-app-secret', userId: 'test-user-id' },
      source: 'test',
      accountName: 'test-account',
    });
    (configManager.load as jest.Mock).mockResolvedValue({
      config: { baseUrl: 'https://api.polyv.net', timeout: 30000, maxRetries: 3, debug: false },
    });
  });

  it('hands the channel ID to the handler', async () => {
    expect(await runStartUrl(['--channel-id', '8961051', '--output', 'json'])).toBeNull();

    expect(mockGetStartUrl).toHaveBeenCalledTimes(1);
    expect(mockGetStartUrl).toHaveBeenCalledWith({ channelId: '8961051', output: 'json' });
  });

  it('hands the role account and its password to the handler', async () => {
    expect(await runStartUrl(['--channel-id', '8961051', '--account-id', '0028961051', '--password', 'Guest123', '--output', 'json'])).toBeNull();

    expect(mockGetStartUrl).toHaveBeenCalledTimes(1);
    expect(mockGetStartUrl).toHaveBeenCalledWith({ channelId: '8961051', accountId: '0028961051', password: 'Guest123', output: 'json' });
  });

  it('refuses an empty role account or password before the handler', async () => {
    for (const option of ['--account-id', '--password']) {
      const error = await runStartUrl(['--channel-id', '8961051', option, '', '--output', 'json']);

      expect(error?.code).toBe('commander.invalidArgument');
      expect(error?.message).toContain(`${option} cannot be empty`);
    }

    expect(mockGetStartUrl).not.toHaveBeenCalled();
  });

  it('requires --channel-id and does not reach the handler without it', async () => {
    const error = await runStartUrl(['--output', 'json']);

    expect(error?.code).toBe('commander.missingMandatoryOptionValue');
    expect(error?.message).toBe("error: required option '--channel-id <id>' not specified");
    expect(mockGetStartUrl).not.toHaveBeenCalled();
  });
});
