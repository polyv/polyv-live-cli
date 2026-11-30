/**
 * @fileoverview Unit tests for watch-condition set missing-option validation
 */

import { Command } from 'commander';
import { registerWatchConditionCommands } from './watch-condition.commands';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';
import { PolyVValidationError } from '../utils/errors';

jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../handlers/watch-condition.handler', () => ({
  WatchConditionHandler: jest.fn().mockImplementation(() => ({
    getWatchCondition: jest.fn().mockResolvedValue(undefined),
    setWatchCondition: jest.fn().mockResolvedValue(undefined),
  })),
}));
jest.mock('../utils/errors', () => ({
  ...jest.requireActual('../utils/errors'),
  logError: jest.fn(),
}));

const { WatchConditionHandler } = require('../handlers/watch-condition.handler');
const { logError } = require('../utils/errors');

const mockConsoleError = jest.spyOn(console, 'error').mockImplementation();
const mockExit = jest.spyOn(process, 'exit').mockImplementation(((code?: number) => {
  throw new Error(`process.exit:${code ?? 0}`);
}) as never);

async function expectSetError(args: string[]): Promise<PolyVValidationError> {
  const program = new Command();
  registerWatchConditionCommands(program);
  await expect(
    program.parseAsync(['node', 'test', 'watch-condition', 'set', ...args])
  ).rejects.toThrow('process.exit:1');
  expect(logError).toHaveBeenCalled();
  return (logError as jest.Mock).mock.calls.at(-1)![0] as PolyVValidationError;
}

function handlerOfLastRun(): { setWatchCondition: jest.Mock } {
  return (WatchConditionHandler as jest.Mock).mock.results.at(-1)!.value;
}

describe('watch-condition set missing-option validation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (authAdapter.tryGetAuthConfig as jest.Mock).mockReturnValue({
      config: { appId: 'test-app-id', appSecret: 'test-app-secret', userId: 'test-user-id' },
      source: 'test',
      accountName: 'test-account',
    });
    (configManager.load as jest.Mock).mockResolvedValue({
      config: { baseUrl: 'https://api.polyv.net', timeout: 30000, debug: false },
    });
  });

  afterAll(() => {
    mockConsoleError.mockRestore();
    mockExit.mockRestore();
  });

  it('nothing given names rank and enabled together', async () => {
    const error = await expectSetError([]);
    expect(error).toBeInstanceOf(PolyVValidationError);
    expect(error.message).toBe('watch-condition set is missing required options: --rank, --enabled.');
  });

  it('--auth-type code without a code adds the code', async () => {
    const error = await expectSetError(['--rank', '1', '--auth-type', 'code', '--enabled', 'Y']);
    expect(error).toBeInstanceOf(PolyVValidationError);
    expect(error.message).toBe('watch-condition set is missing required options: --auth-code.');
  });

  it('--auth-type pay without a price adds the price', async () => {
    const error = await expectSetError(['--rank', '1', '--auth-type', 'pay', '--enabled', 'Y']);
    expect(error).toBeInstanceOf(PolyVValidationError);
    expect(error.message).toBe('watch-condition set is missing required options: --price.');
  });

  it('a complete call reaches the handler untouched', async () => {
    const program = new Command();
    registerWatchConditionCommands(program);
    await program.parseAsync([
      'node', 'test', 'watch-condition', 'set',
      '--channel-id', '123456',
      '--rank', '1',
      '--auth-type', 'code',
      '--enabled', 'Y',
      '--auth-code', 'abc123',
    ]);

    expect(handlerOfLastRun().setWatchCondition).toHaveBeenCalledTimes(1);
    expect(handlerOfLastRun().setWatchCondition.mock.calls[0][0]).toEqual({
      channelId: '123456',
      rank: 1,
      authType: 'code',
      enabled: 'Y',
      authCode: 'abc123',
      price: undefined,
      configFile: undefined,
      output: 'table',
    });
  });

  it('--config-file skips the check', async () => {
    const program = new Command();
    registerWatchConditionCommands(program);
    await program.parseAsync([
      'node', 'test', 'watch-condition', 'set',
      '--channel-id', '123456',
      '--config-file', './watch-condition.json',
    ]);

    expect(handlerOfLastRun().setWatchCondition).toHaveBeenCalledTimes(1);
    expect(handlerOfLastRun().setWatchCondition.mock.calls[0][0]).toEqual({
      channelId: '123456',
      rank: undefined,
      authType: undefined,
      enabled: undefined,
      authCode: undefined,
      price: undefined,
      configFile: './watch-condition.json',
      output: 'table',
    });
  });
});
