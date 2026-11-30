/**
 * @fileoverview Unit tests for channel create-init flat options and merged validation
 */

import { Command } from 'commander';
import { registerChannelCommands } from './channel.commands';
import { ChannelServiceSdk } from '../services/channel.service.sdk';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';
import { confirmDeletion } from '../utils/confirmation';
import { PolyVValidationError } from '../utils/errors';

jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../handlers/channel.handler');
jest.mock('../handlers/viewer.handler');
jest.mock('../services/channel.service.sdk', () => ({
  ChannelServiceSdk: jest.fn().mockImplementation(() => ({
    createInit: jest.fn().mockResolvedValue({ channelId: 123 }),
  })),
}));
jest.mock('../utils/confirmation', () => ({
  confirmDeletion: jest.fn().mockResolvedValue(true),
}));

const mockConsoleLog = jest.spyOn(console, 'log').mockImplementation();
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation();

async function runCreateInit(args: string[]): Promise<Record<string, unknown>> {
  const program = new Command();
  registerChannelCommands(program);
  await program.parseAsync(['node', 'cli', 'channel', 'create-init', ...args]);
  const service = (ChannelServiceSdk as unknown as jest.Mock).mock.results[0].value;
  return service.createInit.mock.calls[0][0] as Record<string, unknown>;
}

async function runCreateInitExpectingError(args: string[]): Promise<PolyVValidationError> {
  const program = new Command();
  registerChannelCommands(program);
  return program.parseAsync(['node', 'cli', 'channel', 'create-init', ...args]).then(
    () => {
      throw new Error('expected channel create-init to fail');
    },
    (error) => error
  );
}

describe('channel create-init', () => {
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

  describe('option registration', () => {
    it('registers the flat options and keeps --basic-setting-json optional', () => {
      const program = new Command();
      registerChannelCommands(program);
      const channel = program.commands.find((cmd) => cmd.name() === 'channel');
      const createInit = channel?.commands.find((cmd) => cmd.name() === 'create-init');

      expect(createInit).toBeDefined();
      const longs = (createInit?.options ?? []).map((opt) => opt.long);
      expect(longs).toEqual(expect.arrayContaining([
        '--basic-setting-json',
        '--name',
        '--description',
        '--scene',
        '--template',
        '--password',
      ]));
      // The API's basicSetting has no field for these, so the command must not offer them.
      expect(longs).not.toContain('--max-viewers');
      expect(longs).not.toContain('--auto-record');
      const shorts = (createInit?.options ?? []).map((opt) => opt.short);
      expect(shorts).toEqual(expect.arrayContaining(['-n', '-d', '-p']));

      const basicSettingOption = createInit?.options.find((opt) => opt.long === '--basic-setting-json');
      expect(basicSettingOption?.mandatory).toBe(false);
    });
  });

  describe('missing-setting validation', () => {
    it('nothing given names all three settings in one error', async () => {
      const error = await runCreateInitExpectingError([]);
      expect(error).toBeInstanceOf(PolyVValidationError);
      expect(error.message).toBe(
        'channel create-init is missing required settings: --name, --scene, --template. Give them as options or inside --basic-setting-json.'
      );
    });

    it('only a name given names the other two', async () => {
      const error = await runCreateInitExpectingError(['--name', 'Solo']);
      expect(error).toBeInstanceOf(PolyVValidationError);
      expect(error.message).toBe(
        'channel create-init is missing required settings: --scene, --template. Give them as options or inside --basic-setting-json.'
      );
    });

    it('a JSON object that carries the scene leaves --scene out of the message', async () => {
      const error = await runCreateInitExpectingError([
        '--basic-setting-json', JSON.stringify({ name: 'From JSON', newScene: 'alone' }),
      ]);
      expect(error).toBeInstanceOf(PolyVValidationError);
      expect(error.message).toBe(
        'channel create-init is missing required settings: --template. Give them as options or inside --basic-setting-json.'
      );
    });

    it('a missing setting makes no API call', async () => {
      await runCreateInitExpectingError([]);
      expect(ChannelServiceSdk).not.toHaveBeenCalled();
    });
  });

  describe('merged request', () => {
    it('a flat option overrides the JSON and the confirmation uses the merged name', async () => {
      const params = await runCreateInit([
        '--basic-setting-json', JSON.stringify({ name: 'JsonName', newScene: 'alone', template: 'ppt' }),
        '--name', '  FlatName  ',
      ]);
      expect(params['basicSetting']).toEqual({ name: 'FlatName', newScene: 'alone', template: 'ppt' });
      expect(confirmDeletion).toHaveBeenCalledWith('Create initialized channel "FlatName"?');
    });

    it('sends the merged basic setting and none of the CLI-only keys', async () => {
      const params = await runCreateInit([
        '--name', 'Demo',
        '--description', 'Demo channel',
        '--scene', 'alone',
        '--template', 'ppt',
        '--password', 'secret123',
        '--master-auth-setting-json', JSON.stringify({ enabled: 'Y' }),
        '--playback-setting-json', JSON.stringify({ type: 'single' }),
        '--roles-json', '[]',
      ]);
      expect(params).toEqual({
        basicSetting: {
          name: 'Demo',
          description: 'Demo channel',
          newScene: 'alone',
          template: 'ppt',
          channelPasswd: 'secret123',
        },
        masterAuthSetting: { enabled: 'Y' },
        playbackSetting: { type: 'single' },
        roles: [],
      });
    });
  });
});
