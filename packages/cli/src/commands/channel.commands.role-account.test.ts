/**
 * @fileoverview Unit tests for the actor, nickname and password options of channel role account-create and account-update
 */

import { Command } from 'commander';
import { registerChannelCommands } from './channel.commands';
import { ChannelServiceSdk } from '../services/channel.service.sdk';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';

jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../handlers/channel.handler');
jest.mock('../handlers/viewer.handler');
jest.mock('../services/channel.service.sdk', () => ({
  ChannelServiceSdk: jest.fn().mockImplementation(() => ({
    createAccount: jest.fn().mockResolvedValue('0028961037'),
    updateAccountInfo: jest.fn().mockResolvedValue(true),
  })),
}));

const mockConsoleLog = jest.spyOn(console, 'log').mockImplementation();
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation();

interface ServiceMock {
  createAccount: jest.Mock;
  updateAccountInfo: jest.Mock;
}

interface RunResult {
  // The error commander exits with, or null when the action ran.
  error: { code: string; message: string } | null;
  // The service the action sent the request through, or null when it never got that far.
  service: ServiceMock | null;
}

async function runRoleAccount(args: string[]): Promise<RunResult> {
  const program = new Command();
  // A subcommand inherits the exit callback when it is registered, so this comes first.
  program.exitOverride();
  registerChannelCommands(program);
  let error: RunResult['error'] = null;
  try {
    await program.parseAsync(['node', 'cli', 'channel', 'role', ...args]);
  } catch (err) {
    error = { code: (err as { code?: string }).code ?? '', message: (err as Error).message };
  }
  const service = (ChannelServiceSdk as unknown as jest.Mock).mock.results[0]?.value as ServiceMock | undefined;
  return { error, service: service ?? null };
}

function sent(result: RunResult, method: 'createAccount' | 'updateAccountInfo'): Record<string, unknown> {
  expect(result.error).toBeNull();
  const service = result.service as ServiceMock | null;
  expect(service).not.toBeNull();
  expect(service![method]).toHaveBeenCalledTimes(1);
  return service![method].mock.calls[0][0] as Record<string, unknown>;
}

describe('channel role account-create and account-update', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (authAdapter.tryGetAuthConfig as jest.Mock).mockReturnValue({
      config: { appId: 'test-app-id', appSecret: 'test-app-secret', userId: 'test-user-id' },
      source: 'test',
      accountName: 'test-account',
    });
    (configManager.load as jest.Mock).mockResolvedValue({
      config: { baseUrl: 'https://api.polyv.net', timeout: 30000, maxRetries: 3, debug: false },
    });
  });

  afterAll(() => {
    mockConsoleLog.mockRestore();
    mockConsoleError.mockRestore();
  });

  describe('account-create', () => {
    const base = ['--channel-id', '8961037', '--role', 'Assistant', '--force', '--output', 'json'];

    it('sends the actor and the nickname with the request', async () => {
      const result = await runRoleAccount([
        'account-create', ...base, '--actor', '审计助教', '--nick-name', '助教一',
      ]);

      expect(sent(result, 'createAccount')).toEqual({
        channelId: '8961037',
        role: 'Assistant',
        actor: '审计助教',
        nickName: '助教一',
      });
    });

    it.each([
      ['--actor', '--nick-name', '助教一'],
      ['--nick-name', '--actor', '审计助教'],
    ])('refuses a create without %s before any request', async (missing, givenFlag, givenValue) => {
      const result = await runRoleAccount(['account-create', ...base, givenFlag, givenValue]);

      expect(result.error?.code).toBe('commander.missingMandatoryOptionValue');
      expect(result.error?.message).toMatch(new RegExp(`^error: required option '${missing} [^']+' not specified$`));
      expect(result.service).toBeNull();
    });

    it.each([
      ['--actor', ['--nick-name', '助教一']],
      ['--nick-name', ['--actor', '审计助教']],
    ])('refuses an empty %s before any request', async (option, other) => {
      const result = await runRoleAccount(['account-create', ...base, option, '', ...other]);

      expect(result.error?.code).toBe('commander.invalidArgument');
      expect(result.error?.message).toContain(`${option} cannot be empty`);
      expect(result.service).toBeNull();
    });

    it('refuses a whitespace-only nickname before any request', async () => {
      const result = await runRoleAccount(['account-create', ...base, '--actor', '审计助教', '--nick-name', '   ']);

      expect(result.error?.code).toBe('commander.invalidArgument');
      expect(result.error?.message).toContain('--nick-name cannot be empty');
      expect(result.service).toBeNull();
    });

    it('sends the password that is given', async () => {
      const result = await runRoleAccount([
        'account-create', ...base, '--actor', '审计助教', '--nick-name', '助教一', '--passwd', 'Abc12345',
      ]);

      expect(sent(result, 'createAccount')).toEqual({
        channelId: '8961037',
        role: 'Assistant',
        actor: '审计助教',
        nickName: '助教一',
        passwd: 'Abc12345',
      });
    });

    it.each([[''], ['   ']])(
      'refuses an empty password (%p) before any request instead of a server-generated one',
      async (value) => {
        const result = await runRoleAccount([
          'account-create', ...base, '--actor', '审计助教', '--nick-name', '助教一', '--passwd', value,
        ]);

        expect(result.error?.code).toBe('commander.invalidArgument');
        expect(result.error?.message).toContain('--passwd cannot be empty');
        expect(result.service).toBeNull();
      }
    );
  });

  describe('account-update', () => {
    const base = ['--channel-id', '8961037', '--account-id', '0018961037', '--force', '--output', 'json'];

    it('sends the actor and the nickname that are given', async () => {
      const result = await runRoleAccount([
        'account-update', ...base, '--actor', '审计助教', '--nick-name', '助教二',
      ]);

      expect(sent(result, 'updateAccountInfo')).toEqual({
        channelId: '8961037',
        accountId: '0018961037',
        account: '0018961037',
        actor: '审计助教',
        nickName: '助教二',
      });
    });

    it('leaves an omitted field out of the request, so the account keeps it', async () => {
      const result = await runRoleAccount(['account-update', ...base, '--passwd', 'Abc12345']);

      expect(sent(result, 'updateAccountInfo')).toEqual({
        channelId: '8961037',
        accountId: '0018961037',
        account: '0018961037',
        passwd: 'Abc12345',
      });
    });

    it.each(['--actor', '--nick-name'])(
      'refuses an empty %s instead of a success that changes nothing',
      async (option) => {
        const result = await runRoleAccount(['account-update', ...base, option, '']);

        expect(result.error?.code).toBe('commander.invalidArgument');
        expect(result.error?.message).toContain(`${option} cannot be empty`);
        expect(result.service).toBeNull();
      }
    );

    it.each([[''], [' ']])(
      'refuses an empty password (%p) instead of a success that changes nothing',
      async (value) => {
        const result = await runRoleAccount(['account-update', ...base, '--passwd', value]);

        expect(result.error?.code).toBe('commander.invalidArgument');
        expect(result.error?.message).toContain('--passwd cannot be empty');
        expect(result.service).toBeNull();
      }
    );

    it('refuses a whitespace-only nickname before any request', async () => {
      const result = await runRoleAccount(['account-update', ...base, '--nick-name', ' ']);

      expect(result.error?.code).toBe('commander.invalidArgument');
      expect(result.error?.message).toContain('--nick-name cannot be empty');
      expect(result.service).toBeNull();
    });
  });
});
