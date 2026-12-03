/**
 * @fileoverview Unit tests for the end-time and low-latency options of channel update-setting
 */

import { Command } from 'commander';
import { registerChannelCommands, validateUpdateSettingOptions } from './channel.commands';
import { ChannelServiceSdk } from '../services/channel.service.sdk';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';

jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../handlers/channel.handler');
jest.mock('../handlers/viewer.handler');
jest.mock('../services/channel.service.sdk', () => ({
  ChannelServiceSdk: jest.fn().mockImplementation(() => ({
    updateV4: jest.fn().mockResolvedValue({ code: 200, status: 'success' }),
  })),
}));

const mockConsoleLog = jest.spyOn(console, 'log').mockImplementation();
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation();

async function runUpdateSetting(args: string[]): Promise<Record<string, unknown>> {
  const program = new Command();
  registerChannelCommands(program);
  await program.parseAsync(['node', 'cli', 'channel', 'update-setting', ...args]);
  const service = (ChannelServiceSdk as unknown as jest.Mock).mock.results[0].value;
  return service.updateV4.mock.calls[0][0] as Record<string, unknown>;
}

describe('channel update-setting', () => {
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
    it('offers --reset-end-time and --h5-low-latency-flv-enabled', () => {
      const program = new Command();
      registerChannelCommands(program);
      const channel = program.commands.find((cmd) => cmd.name() === 'channel');
      const updateSetting = channel?.commands.find((cmd) => cmd.name() === 'update-setting');

      const longs = (updateSetting?.options ?? []).map((opt) => opt.long);
      expect(longs).toEqual(expect.arrayContaining([
        '--end-time',
        '--reset-end-time',
        '--h5-low-latency-flv-enabled',
        '--link-mic-limit',
        '--seminar-host-password',
        '--seminar-attendee-password',
      ]));
    });

    it('rejects a value other than Y or N', async () => {
      await expect(runUpdateSetting(['--channel-id', '1', '--reset-end-time', 'yes', '--force'])).rejects.toThrow(
        'Invalid value. Must be Y or N'
      );
    });
  });

  describe('what is sent', () => {
    it('sends a new end time and leaves the reset out', async () => {
      const params = await runUpdateSetting(['--channel-id', '1', '--end-time', '1761201943000', '--force']);
      expect(params).toEqual({ channelId: '1', endTime: 1761201943000 });
    });

    it('sends the reset without an end time', async () => {
      const params = await runUpdateSetting(['--channel-id', '1', '--reset-end-time', 'Y', '--force']);
      expect(params).toEqual({ channelId: '1', resetEndTime: 'Y' });
    });

    it('sends the low latency switch', async () => {
      const params = await runUpdateSetting(['--channel-id', '1', '--h5-low-latency-flv-enabled', 'Y', '--force']);
      expect(params).toEqual({ channelId: '1', h5LowLatencyFlvEnabled: 'Y' });
    });

    it('sends linkMicLimit including 0 to disable link mic', async () => {
      const params = await runUpdateSetting(['--channel-id', '1', '--link-mic-limit', '0', '--force']);
      expect(params).toEqual({ channelId: '1', linkMicLimit: 0 });
    });

    it('sends seminar host and attendee passwords', async () => {
      const params = await runUpdateSetting([
        '--channel-id', '1',
        '--seminar-host-password', 'Host2026a',
        '--seminar-attendee-password', 'Join2026b',
        '--force',
      ]);
      expect(params).toEqual({
        channelId: '1',
        seminarHostPassword: 'Host2026a',
        seminarAttendeePassword: 'Join2026b',
      });
    });
  });

  describe('validateUpdateSettingOptions', () => {
    it('needs at least one setting', () => {
      expect(() => validateUpdateSettingOptions({ channelId: '1' })).toThrow(
        'At least one update option is required: name, publisher, channelPasswd, seminarHostPassword, seminarAttendeePassword, linkMicLimit, startTime, endTime, resetEndTime, h5LowLatencyFlvEnabled, splashImg'
      );
    });

    it('rejects linkMicLimit outside 0-16', () => {
      expect(() => validateUpdateSettingOptions({ channelId: '1', linkMicLimit: -1 })).toThrow(
        '--link-mic-limit must be an integer between 0 and 16'
      );
      expect(() => validateUpdateSettingOptions({ channelId: '1', linkMicLimit: 17 })).toThrow(
        '--link-mic-limit must be an integer between 0 and 16'
      );
      expect(() => validateUpdateSettingOptions({ channelId: '1', linkMicLimit: 0 })).not.toThrow();
      expect(() => validateUpdateSettingOptions({ channelId: '1', linkMicLimit: 16 })).not.toThrow();
    });

    it('refuses to clear and set the end time at once', () => {
      expect(() => validateUpdateSettingOptions({ channelId: '1', resetEndTime: 'Y', endTime: 1 })).toThrow(
        '--reset-end-time Y clears the end time, so --end-time must be left out'
      );
      expect(() => validateUpdateSettingOptions({ channelId: '1', resetEndTime: 'N', endTime: 1 })).not.toThrow();
    });
  });
});
