/**
 * @fileoverview Unit tests for the option rules of chat role teacher-update, run through the command
 */

import { Command } from 'commander';
import { registerChatCommands } from './chat.commands';
import { ChatServiceSdk } from '../services/chat.service.sdk';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';

jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../services/chat.service.sdk', () => ({
  ChatServiceSdk: jest.fn().mockImplementation(() => ({
    updateTeacherInfo: jest.fn().mockResolvedValue(true),
  })),
}));

const mockExit = jest.spyOn(process, 'exit').mockImplementation((code) => {
  throw new Error(`process.exit:${code}`);
});
const mockConsoleLog = jest.spyOn(console, 'log').mockImplementation();
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation();

interface ServiceMock {
  updateTeacherInfo: jest.Mock;
}

interface RunResult {
  // What the command printed for a refused request, or null when the request was sent
  error: string | null;
  // The service the handler was created with
  service: ServiceMock;
}

async function runTeacherUpdate(args: string[]): Promise<RunResult> {
  const program = new Command();
  // A subcommand inherits the exit callback when it is registered, so this comes first.
  program.exitOverride();
  registerChatCommands(program);
  let refused = false;
  try {
    await program.parseAsync(['node', 'cli', 'chat', 'role', 'teacher-update', ...args]);
  } catch {
    refused = true;
  }
  const service = (ChatServiceSdk as unknown as jest.Mock).mock.results[0]?.value as ServiceMock | undefined;
  return {
    error: refused ? mockConsoleError.mock.calls.map((call) => String(call[0])).join('\n') : null,
    service: service as ServiceMock,
  };
}

describe('chat role teacher-update', () => {
  const base = ['--channel-id', '3151318', '--force', '--output', 'json'];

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
    mockExit.mockRestore();
    mockConsoleLog.mockRestore();
    mockConsoleError.mockRestore();
  });

  it('sends the fields that are given', async () => {
    const result = await runTeacherUpdate([...base, '--actor', '讲师', '--nickname', '王老师', '--passwd', 'Abc12345']);

    expect(result.error).toBeNull();
    expect(result.service.updateTeacherInfo).toHaveBeenCalledTimes(1);
    expect(result.service.updateTeacherInfo).toHaveBeenCalledWith({
      channelId: '3151318',
      actor: '讲师',
      nickname: '王老师',
      passwd: 'Abc12345',
      force: true,
      output: 'json',
    });
  });

  it.each([
    [[], 'At least one of --nickname, --actor, --passwd or --avatar must be provided'],
    [['--actor', ''], 'Actor must be 1-10 characters long'],
    [['--actor', '一二三四五六七八九十十一'], 'Actor must be 1-10 characters long'],
    [['--nickname', ''], 'Nickname cannot be empty'],
    [['--passwd', 'Ab1'], 'Password must be 6-16 characters long'],
    [['--passwd', 'Abcdefghij1234567890'], 'Password must be 6-16 characters long'],
  ])('refuses %p with "%s", exits 1 and sends nothing', async (args, message) => {
    const result = await runTeacherUpdate([...base, ...args]);

    expect(result.error).toContain(`Error: ${message}`);
    expect(mockExit).toHaveBeenCalledWith(1);
    expect(result.service.updateTeacherInfo).not.toHaveBeenCalled();
  });
});
